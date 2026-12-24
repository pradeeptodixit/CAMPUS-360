import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer: { getUri: () => string; stop: () => Promise<boolean> } | null = null;

export const connectDatabase = async (overrideUri?: string): Promise<string> => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection.host;
  }

  let uri = overrideUri || env.MONGODB_URI;

  if (!uri || env.USE_IN_MEMORY_DB) {
    if (env.NODE_ENV === 'production' && !overrideUri) {
      throw new Error('MONGODB_URI is required in production environment.');
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'campus360' },
    });
    uri = memoryServer.getUri();
    console.log('[DB] Using MongoMemoryServer for isolated MongoDB persistence');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  return uri;
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
