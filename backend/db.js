const { Pool, types } = require('pg');

types.setTypeParser(1700, Number); // NUMERIC -> number
types.setTypeParser(20, Number);   // BIGINT (COUNT/SUM) -> number

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});
pool.on('error', (err) => console.error('PostgreSQL pool error:', err.message));

/** Parameterized query. Values are never concatenated into SQL. */
const query = (text, params) => pool.query(text, params);
const many = async (text, params) => (await pool.query(text, params)).rows;
const one = async (text, params) => (await pool.query(text, params)).rows[0] || null;

/** Runs fn inside BEGIN/COMMIT and rolls back on any error. */
async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, many, one, transaction };
