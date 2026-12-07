import mongoose from 'mongoose';
import { APP_NAME } from '../constants/index.js';
import { env } from './env.js';

const READY_STATES = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

export const connectDB = async (uri = env.mongodbUri) => {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  if (env.nodeEnv !== 'test') {
    console.log(`[${APP_NAME}] MongoDB connected (${mongoose.connection.name})`);
  }

  return mongoose.connection;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export const getDbHealth = () => {
  const readyState = mongoose.connection.readyState;
  return {
    status: READY_STATES[readyState] || 'unknown',
    readyState,
    database: mongoose.connection.name || null,
  };
};
