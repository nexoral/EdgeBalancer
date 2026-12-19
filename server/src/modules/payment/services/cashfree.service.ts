import { Cashfree, CFEnvironment } from 'cashfree-pg';
import { randomUUID } from 'crypto';

// Lazy-initialized — env vars aren't available at import time (dotenv loads after imports)
let _cashfree: Cashfree | null = null;

export function getCashfreeEnv(): CFEnvironment {
  return process.env.CASHFREE_ENV === 'sandbox' ? CFEnvironment.SANDBOX : CFEnvironment.PRODUCTION;
}

function getCashfree(): Cashfree {
  if (!_cashfree) {
    const appId = process.env.CASHFREE_APP_ID || '';
    const secretKey = process.env.CASHFREE_SECRET_KEY || '';
    const env = getCashfreeEnv();
    _cashfree = new Cashfree(env, appId, secretKey);
    _cashfree.XApiVersion = '2023-08-01';
  }
  return _cashfree;
}

export interface CreateOrderResult {
  orderId: string;
  cfOrderId: string | null;
  paymentSessionId: string | null;
}

export function generateOrderId(prefix: string, totalLength: number): string {
  const hexLen = totalLength - prefix.length;
  if (hexLen < 1 || hexLen > 32) {
    throw new RangeError(`generateOrderId: random length must be 1..32 (got ${hexLen})`);
  }
  return `${prefix}${randomUUID().replace(/-/g, '').slice(0, hexLen)}`;
}

/** Create a Cashfree order for the Pro subscription */
export async function createOrder(
  userId: string,
  email: string | null | undefined,
  phone: string,
  amount: number,
  orderNote: string,
): Promise<CreateOrderResult> {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const orderId = generateOrderId('ebp_', 24);

  const request = {
    order_amount: amount,
    order_currency: 'INR',
    order_id: orderId,
    customer_details: {
      customer_id: userId,
      customer_email: email || 'user@edgebalancer.com',
      customer_phone: phone,
    },
    order_meta: {
      return_url: `${clientUrl}/pro?order_id={order_id}`,
      notify_url: `${process.env.BACKEND_URL || process.env.CLIENT_URL || 'http://localhost:8000'}/api/payments/webhook`,
    },
    // The actual order text — plan name and duration — not a hardcoded default.
    order_note: orderNote,
  };

  const response = await getCashfree().PGCreateOrder(request);

  return {
    orderId,
    cfOrderId: response.data.cf_order_id || null,
    paymentSessionId: response.data.payment_session_id || null,
  };
}

/** Verify Cashfree webhook signature using HMAC-SHA256 */
export function verifyWebhookSignature(
  timestamp: string,
  rawBody: string,
  signature: string
): boolean {
  try {
    getCashfree().PGVerifyWebhookSignature(signature, rawBody, timestamp);
    return true;
  } catch {
    return false;
  }
}

/** Fetch order status from Cashfree to verify payment server-side */
export async function fetchOrderPayments(orderId: string) {
  const response = await getCashfree().PGOrderFetchPayments(orderId);
  return response.data;
}
