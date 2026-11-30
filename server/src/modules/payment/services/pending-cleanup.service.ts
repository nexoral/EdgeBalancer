import { Queue, Worker } from 'bullmq';
import { PaymentHistory } from '../../../models/PaymentHistory';
import { redisConnectionForBullMQ } from '../../../utils/redisClient';

const QUEUE_NAME = 'payment-cleanup';
const EVERY_30M = 30 * 60 * 1000;
export const PENDING_TTL_MS = 15 * 60 * 1000;

let queue: Queue | null = null;
let worker: Worker | null = null;

export async function startPendingPaymentCleanup(): Promise<void> {
  const connection = redisConnectionForBullMQ();

  queue = new Queue(QUEUE_NAME, {
    connection,
    defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
  });

  worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      if (job.name === 'delete-pending-order' && job.data?.orderId) {
        const res = await PaymentHistory.deleteOne({
          orderId: job.data.orderId,
          status: 'PENDING',
        });
        if (res.deletedCount > 0) {
          console.log(`🧹 Deleted expired PENDING payment: ${job.data.orderId}`);
        }
        return;
      }

      const cutoff = new Date(Date.now() - PENDING_TTL_MS);
      const result = await PaymentHistory.deleteMany({
        status: 'PENDING',
        createdAt: { $lt: cutoff },
      });
      if (result.deletedCount > 0) {
        console.log(`🧹 Deleted ${result.deletedCount} stale PENDING payment(s) older than 15 minutes`);
      }
    },
    { connection }
  );

  worker.on('failed', (_job, err) => {
    console.error(`payment-cleanup job failed: ${err.message}`);
  });

  await queue.upsertJobScheduler(
    'daily-pending-cleanup',
    { every: EVERY_30M },
    { name: 'daily-pending-cleanup' }
  );
}

/** Schedules a one-shot BullMQ delayed job to delete an unpaid PENDING order after `delayMs`. */
export async function schedulePendingOrderCleanup(orderId: string, delayMs = PENDING_TTL_MS): Promise<void> {
  if (!queue) return;
  await queue.add(
    'delete-pending-order',
    { orderId },
    { delay: delayMs, jobId: `pending-cleanup-${orderId}` }
  );
}

export async function closePendingPaymentCleanup(): Promise<void> {
  await worker?.close();
  await queue?.close();
}
