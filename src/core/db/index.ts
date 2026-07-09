// server/db/drizzle.ts
import { Pool } from 'pg';
import * as schema from './schema'; // your schema folder
import dotenv from 'dotenv';
import { drizzle } from 'drizzle-orm/node-postgres';

dotenv.config();

// Make sure DATABASE_URL points to local Postgres
if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be set in your .env file');
}

console.log("Initializing database connection pool...");

// Create a Postgres connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') || process.env.DATABASE_URL?.includes('127.0.0.1')
    ? false
    : { rejectUnauthorized: false },
});

// Create Drizzle client
export const db = drizzle(pool, { schema });

// Optional: export pool if you need raw queries
export { pool };

// Test the database connection
pool.connect()
  .then(client => {
    console.log("Database connected successfully!");
    client.release();
  })
  .catch(err => {
    console.error("Error connecting to the database:", err);
  });

