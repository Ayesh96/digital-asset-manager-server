const { Client } = require('pg');

async function deleteData() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();

    await client.query('DELETE FROM comments');
    await client.query('DELETE FROM asset_versions');
    await client.query('DELETE FROM assets');

  } catch (error) {
    console.error('Error deleting data:', error);
  } finally {
    await client.end();
    console.log('Disconnected from the database');
  }
}

deleteData();
