/**
 * EdgeBalancer Server Entry Point
 * Fastify-based API server with MongoDB, JWT auth, and Firebase integration
 */
import dotenv from 'dotenv';
import './utils/mongooseTiming';
import { connectDatabase, disconnectDatabase } from './utils/database';
import { getRedisClient, closeRedisClient } from './utils/redisClient';
import {
  startHealthCheckWorker,
  resyncHealthCheckJobs,
  sweepOrphanedSchedulers,
  closeHealthCheckQueue,
} from './modules/healthcheck/services/queue.service';
import { startPendingPaymentCleanup, closePendingPaymentCleanup } from './modules/payment/services/pending-cleanup.service';
import { buildServer } from './app';
import type { FastifyInstance } from 'fastify';

dotenv.config();

// Validate required environment variables
const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET',
  'ENCRYPTION_KEY',
  'CLIENT_URL',
];

const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);


if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingEnvVars.forEach((varName) => {
    console.error(`   - ${varName}`);
  });
  console.error('\nPlease check your .env file and ensure all required variables are set.');
  process.exit(1);
}

// Validate ENCRYPTION_KEY format (must be 64 hex characters for 32-byte key)
const trimmedEncryptionKey = process.env.ENCRYPTION_KEY?.trim() ?? '';
if (!/^[0-9a-fA-F]{64}$/.test(trimmedEncryptionKey)) {
  console.error('❌ ENCRYPTION_KEY must be a 64-character hex string (32-byte key)');
  process.exit(1);
}

const PORT = process.env.PORT || 8000;

// Store app instance for graceful shutdown
let app: FastifyInstance | null = null;

// Graceful shutdown handler
async function gracefulShutdown(signal: string) {
  console.log(`\n📡 Received ${signal}, starting graceful shutdown...`);

  try {
    // Close Fastify server (stops accepting new connections)
    if (app) {
      await app.close();
      console.log('✅ Fastify server closed');
    }

    // Disconnect from MongoDB and Redis
    await closeHealthCheckQueue();
    await closePendingPaymentCleanup();
    await disconnectDatabase();
    await closeRedisClient();

    console.log('✅ Graceful shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during shutdown:', error);
    process.exit(1);
  }
}

// Register signal handlers
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Bootstrap server with proper async initialization
async function bootstrap() {
  try {
    // Connect to database and Redis first
    await connectDatabase();
    await getRedisClient();
    await startHealthCheckWorker();
    await resyncHealthCheckJobs();
    await sweepOrphanedSchedulers();
    await startPendingPaymentCleanup();

    // Then build and start server
    app = await buildServer();

    await app.listen({ port: Number(PORT), host: '0.0.0.0' });

    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📚 API Docs: http://localhost:${PORT}/api-docs`);
    console.log(`🔄 Idempotency: Enabled (Redis)`);
  } catch (error) {
    console.error('❌ Failed to start server');
    console.error(error);
    process.exit(1);
  }
}

bootstrap();