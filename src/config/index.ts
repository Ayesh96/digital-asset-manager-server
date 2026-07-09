
import dotenv from 'dotenv';
dotenv.config();

// Validate critical config in production
if (process.env.NODE_ENV === 'production') {
  if (!process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET environment variable must be set in production');
  }
}

export const config = {
  port: process.env.PORT || 3071,
  sessionSecret: process.env.SESSION_SECRET || 'supersecret-dev-only',
  databaseUrl: process.env.DATABASE_URL,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3002',
  websiteUrl: process.env.WEBSITE_URL || 'http://localhost:5174',
  r2: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    endpoint: process.env.R2_ENDPOINT,
    assetBucket: process.env.R2_ASSET_BUCKET_NAME || process.env.R2_BUCKET_NAME,
    publicBucket: process.env.R2_PUBLIC_BUCKET_NAME,
    publicUrl: process.env.R2_PUBLIC_URL,
  }
};
