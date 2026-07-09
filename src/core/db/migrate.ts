
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './index';

async function runMigrations() {
  try {
    await migrate(db, { migrationsFolder: './migrations' });
    console.log('Migrations complete!');
  } catch (error) {
    console.error('Migrations failed!', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigrations();
