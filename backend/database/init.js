// Creates the database (if needed) and loads schema.sql. Same result as running it in pgAdmin.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

(async () => {
  const base = {
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD,
  };
  const name = process.env.DB_NAME;
  const admin = new Client({ ...base, database: 'postgres' });
  await admin.connect();
  const found = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
  if (!found.rowCount) await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(name)}`);
  await admin.end();

  const db = new Client({ ...base, database: name });
  await db.connect();
  await db.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  await db.end();
  console.log(`Database "${name}" is ready.`);
})().catch((err) => { console.error('Database setup failed:', err.message); process.exit(1); });
