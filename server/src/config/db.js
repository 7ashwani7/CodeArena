import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_MAP = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

let devMemoryServer = null;

/**
 * Seeds initial problems and demo/admin accounts when running on an empty dev database.
 */
async function ensureDevDatabaseSeeded() {
  try {
    const [{ Problem }, { User }, { seedProblems, seedUsers }] = await Promise.all([
      import('../models/Problem.js'),
      import('../models/User.js'),
      import('../scripts/seed.js')
    ]);

    const [problemCount, userCount] = await Promise.all([
      Problem.countDocuments(),
      User.countDocuments()
    ]);

    if (problemCount === 0) {
      await seedProblems();
    }
    if (userCount === 0) {
      await seedUsers();
    }
  } catch (seedErr) {
    console.warn(`[Database] Failed to auto-seed development data: ${seedErr.message}`);
  }
}

/**
 * Connect to MongoDB Atlas or local MongoDB instance.
 * In development, if no external MongoDB daemon is running, automatically starts
 * a local mongodb-memory-server fallback and seeds initial catalog/demo accounts.
 */
export async function connectDB() {
  const options = {
    serverSelectionTimeoutMS: 10000, // Accommodate cloud Atlas cold starts cleanly
    maxPoolSize: 10,
    autoIndex: env.isDevelopment
  };

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, options);
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    if (env.isProduction) {
      Promise.all(
        Object.values(mongoose.models).map((model) =>
          model.createIndexes().catch((idxErr) => {
            console.warn(`[Database] Index check warning (${model.modelName}): ${idxErr.message}`);
          })
        )
      ).catch(() => {});
    }
    return conn;
  } catch (error) {
    console.error(`[Database] MongoDB Connection Error: ${error.message}`);
    if (env.isProduction) {
      // In production, database connection failure is critical
      throw error;
    }

    if (env.isDevelopment) {
      try {
        console.warn('[Database] External MongoDB unreachable. Starting in-memory MongoDB fallback for development...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        devMemoryServer = await MongoMemoryServer.create();
        const memUri = devMemoryServer.getUri();
        const conn = await mongoose.connect(memUri, { autoIndex: true });
        await ensureDevDatabaseSeeded();
        console.log(`[Database] Development In-Memory MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
        return conn;
      } catch (fallbackErr) {
        console.warn(`[Database] In-memory MongoDB fallback unavailable (${fallbackErr.message}). Configure MONGODB_URI in .env to connect to MongoDB Atlas.`);
        return null;
      }
    }

    console.warn('[Database] Running without active MongoDB. Configure MONGODB_URI in .env.');
    return null;
  }
}

/**
 * Disconnect from MongoDB gracefully.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[Database] MongoDB connection closed gracefully.');
  }
  if (devMemoryServer) {
    await devMemoryServer.stop();
    devMemoryServer = null;
  }
}

/**
 * Retrieve current connection state for health checks.
 */
export function getDBStatus() {
  const stateCode = mongoose.connection.readyState;
  return {
    readyState: stateCode,
    status: READY_STATE_MAP[stateCode] || 'unknown',
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null
  };
}

// Event listeners for connection lifecycle
mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[Database] MongoDB reconnected.');
});
