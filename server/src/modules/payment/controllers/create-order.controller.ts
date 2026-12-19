import mongoose from 'mongoose';
import { PaymentHistory } from '../../../models/PaymentHistory';
import { User } from '../../../models/User';
import { PLANS, type PlanType } from '../../../config/plans';
import { createOrder, generateOrderId } from '../services/cashfree.service';
import { getUserPlan, resolveAndSaveUserPhone } from '../services/subscription.service';
import { setPlanCache } from '../../../utils/proCache';
import { PENDING_TTL_MS, schedulePendingOrderCleanup } from '../services/pending-cleanup.service';
import type { AppHandler } from '../../../types/http';

const VALID_PLANS: PlanType[] = ['trial', 'student', 'pro', 'student-annual', 'pro-annual'];
const TRIAL_ORDER_ID_LENGTH = 38; // 'trial-' (6) + full 32-char UUIDv4 hex
const MAX_TRIAL_INSERT_ATTEMPTS = 3;

const isDuplicateOrderIdError = (err: any): boolean =>
  err?.code === 11000 && (err?.keyPattern ? 'orderId' in err.keyPattern : String(err?.message).includes('orderId'));

/** POST /api/payments — Create a Cashfree order for a subscription plan */
export const createPaymentOrder: AppHandler = async (req, res) => {
  const userId = req.user?.userId;
  if (!userId) {
    res.status(401);
    throw new Error('Authentication required');
  }

  const planType = req.body?.planType as string;
  if (!planType || !VALID_PLANS.includes(planType as PlanType)) {
    res.status(400);
    throw new Error('Invalid plan type. Must be: trial, student, student-annual, pro, pro-annual');
  }

  const plan = planType as PlanType;
  const config = PLANS[plan];

  const user = await User.findById(userId).select('hasEverSubscribed').lean();
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const { plan: currentPlan } = await getUserPlan(userId);
  if (currentPlan !== 'free') {
    res.status(400);
    throw new Error('You already have an active subscription');
  }

  // Trial: only for users who never subscribed
  if (plan === 'trial' && user.hasEverSubscribed) {
    res.status(400);
    throw new Error('Trial is only available for first-time subscribers');
  }

  const durationDays = config.durationDays;
  const amount = config.price;

  const recentPending = await PaymentHistory.findOne({
    userId,
    status: 'PENDING',
    createdAt: { $gte: new Date(Date.now() - PENDING_TTL_MS) },
  }).lean();
  if (recentPending) {
    const expiresAt = new Date(recentPending.createdAt.getTime() + PENDING_TTL_MS).toISOString();
    res.status(409).json({
      success: false,
      message: 'A pending order already exists. Please complete or wait for it to expire.',
      data: { expiresAt },
    });
    return;
  }

  // Free trial: skip Cashfree, run claim + order + activation in one transaction
  if (amount === 0) {
    const session = await mongoose.startSession();
    let expiresAt: Date | null = null;

    try {
      await session.withTransaction(async () => {
        const updated = await User.findOneAndUpdate(
          { _id: userId, hasEverSubscribed: { $ne: true } },
          { $set: { hasEverSubscribed: true } },
          { new: true, session },
        );
        if (!updated) {
          res.status(409);
          throw new Error('Trial is only available for first-time subscribers');
        }

        expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
        let trialPayment;
        let attempt = 0;

        do {
          attempt += 1;
          try {
            [trialPayment] = await PaymentHistory.create(
              [
                {
                  userId,
                  orderId: generateOrderId('trial-', TRIAL_ORDER_ID_LENGTH),
                  amount: 0,
                  currency: 'INR',
                  status: 'SUCCESS',
                  plan,
                  expiresAt,
                },
              ],
              { session },
            );
          } catch (err) {
            if (!isDuplicateOrderIdError(err) || attempt >= MAX_TRIAL_INSERT_ATTEMPTS) {
              throw err;
            }
          }
        } while (!trialPayment);

        await User.updateOne(
          { _id: userId },
          { $set: { paymentId: trialPayment._id } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    await setPlanCache(userId, plan, expiresAt);

    res.json({
      success: true,
      message: 'Trial activated',
      data: { orderId: null, paymentSessionId: null, plan, amount: 0, trialActivated: true },
    });
    return;
  }

  const phone = await resolveAndSaveUserPhone(userId, req.body?.phone, res);

  let order;
  try {
    // The note shown on the gateway checkout carries the real plan and duration.
    const planLabel = config.name;
    const orderNote = `EdgeBalancer ${planLabel} - ${durationDays} days pass`;
    order = await createOrder(userId, req.user?.email, phone, amount, orderNote);
  } catch (err: any) {
    const cfMessage = err?.response?.data?.message || err?.message || 'Unknown error';
    console.error('Cashfree createOrder failed:', cfMessage);
    res.status(502);
    throw new Error(`Payment gateway error: ${cfMessage}`);
  }

  await PaymentHistory.create({
    userId,
    orderId: order.orderId,
    cfOrderId: order.cfOrderId ?? undefined,
    paymentSessionId: order.paymentSessionId ?? undefined,
    amount,
    currency: 'INR',
    status: 'PENDING',
    plan,
    expiresAt: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000),
  });

  void schedulePendingOrderCleanup(order.orderId).catch((err) => {
    console.error('Failed to schedule pending order cleanup:', err?.message || err);
  });

  res.json({
    success: true,
    message: 'Order created',
    data: { orderId: order.orderId, paymentSessionId: order.paymentSessionId, plan, amount },
  });
};
