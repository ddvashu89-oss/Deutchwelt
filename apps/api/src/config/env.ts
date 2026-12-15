import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const appEnv = (process.env.APP_ENV || (nodeEnv === 'production' || process.env.VERCEL ? 'production' : 'sandbox')).toLowerCase();

const isProd = nodeEnv === 'production' || process.env.VERCEL === '1';

export const env = {
  NODE_ENV: nodeEnv,
  APP_ENV: appEnv,
  PORT: parseInt(process.env.PORT || '5000', 10),
  DATABASE_URL: process.env.DATABASE_URL || '',
  SESSION_SECRET: process.env.SESSION_SECRET || 'deutschwelt-insecure-dev-session-key-32chars',
  COOKIE_SECRET: process.env.COOKIE_SECRET || 'deutschwelt-insecure-dev-cookie-key-32chars',
  SESSION_MAX_AGE_DAYS: parseInt(process.env.SESSION_MAX_AGE_DAYS || '14', 10),
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  UPLOAD_DIR: process.env.UPLOAD_DIR || (process.env.VERCEL ? path.join('/tmp', 'uploads') : path.resolve(process.cwd(), 'uploads')),
  MAX_FILE_SIZE_MB: parseInt(process.env.MAX_FILE_SIZE_MB || '10', 10),
  GOOGLE_DRIVE_CLIENT_ID: process.env.GOOGLE_DRIVE_CLIENT_ID || '',
  GOOGLE_DRIVE_CLIENT_SECRET: process.env.GOOGLE_DRIVE_CLIENT_SECRET || '',
  GOOGLE_DRIVE_PICKER_API_KEY: process.env.GOOGLE_DRIVE_PICKER_API_KEY || '',
  GOOGLE_DRIVE_PROJECT_NUMBER: process.env.GOOGLE_DRIVE_PROJECT_NUMBER || '',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RESEND_API_KEY: process.env.RESEND_API_KEY || '',
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || '',
  WHATSAPP_CLOUD_API_TOKEN: process.env.WHATSAPP_CLOUD_API_TOKEN || '',
  WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  WHATSAPP_API_VERSION: process.env.WHATSAPP_API_VERSION || 'v23.0',
  WHATSAPP_TEMPLATE_NAME: process.env.WHATSAPP_TEMPLATE_NAME || '',
  WHATSAPP_TEMPLATE_LANGUAGE: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en',
  isDev: nodeEnv === 'development' && !process.env.VERCEL,
  isTest: nodeEnv === 'test',
  isProd,
  isSandbox: !isProd && appEnv === 'sandbox'
};

export const productionConfigProblems: string[] = [];

if (isProd) {
  if (!env.DATABASE_URL || !/^mysql:\/\//.test(env.DATABASE_URL)) {
    productionConfigProblems.push('DATABASE_URL must be a MySQL connection URL used by the API.');
  } else {
    try {
      const databaseHost = new URL(env.DATABASE_URL).hostname;
      if (!databaseHost) {
        productionConfigProblems.push('DATABASE_URL must specify a MySQL host.');
      } else if (process.env.VERCEL && ['localhost', '127.0.0.1', '[::1]'].includes(databaseHost)) {
        productionConfigProblems.push('DATABASE_URL must use a remote MySQL host on Vercel.');
      }
    } catch {
      productionConfigProblems.push('DATABASE_URL must be a valid MySQL connection URL.');
    }
  }
  if (env.SESSION_SECRET.length < 32 || env.SESSION_SECRET.startsWith('deutschwelt-insecure-') || env.SESSION_SECRET.startsWith('super-secret-')) {
    productionConfigProblems.push('SESSION_SECRET must be a unique secret of at least 32 characters.');
  }
  if (env.COOKIE_SECRET.length < 32 || env.COOKIE_SECRET.startsWith('deutschwelt-insecure-') || env.COOKIE_SECRET.startsWith('super-secret-')) {
    productionConfigProblems.push('COOKIE_SECRET must be a unique secret of at least 32 characters.');
  }
  if (!env.FRONTEND_URL.startsWith('https://')) {
    productionConfigProblems.push('FRONTEND_URL must use HTTPS in production.');
  }
  if (productionConfigProblems.length) {
    console.error(`[Production configuration] ${productionConfigProblems.join(' ')}`);
  }
}
