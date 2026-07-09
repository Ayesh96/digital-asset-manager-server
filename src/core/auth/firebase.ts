import * as admin from 'firebase-admin';
import * as dotenv from 'dotenv';
dotenv.config();

// Default initialization using application default credentials or environment variable
// We will initialize it only if it's not already initialized.
if (!admin.apps.length) {
  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT_PATH) {
      // Direct file path
      const path = require('path');
      const serviceAccountPath = path.resolve(process.cwd(), process.env.FIREBASE_SERVICE_ACCOUNT_PATH);
      admin.initializeApp({
        credential: admin.credential.cert(require(serviceAccountPath))
      });
      console.log("Firebase Admin initialized using FIREBASE_SERVICE_ACCOUNT_PATH");
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64) {
      // Base64 encoded string
      const buff = Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64');
      const serviceAccount = JSON.parse(buff.toString('utf-8'));
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log("Firebase Admin initialized using FIREBASE_SERVICE_ACCOUNT_BASE64");
    } else {
      // Fallback to Application Default Credentials (requires GOOGLE_APPLICATION_CREDENTIALS or Firebase/GCP execution environment)
      admin.initializeApp({
        credential: admin.credential.applicationDefault()
      });
      console.log("Firebase Admin initialized using Application Default Credentials");
    }
  } catch (error) {
    console.error("Firebase Admin Initialization failed:", error);
  }
}

export const firebaseAdmin = admin;
