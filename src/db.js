// db.js - the PostgreSQL connection pool and small query helpers.
//
// Every query uses parameters ($1, $2, ...). The values are sent separately
// from the SQL text, so user input can never become part of the SQL.

const { Pool, types } = require('pg');

// Keep DATE and TIMESTAMP values as text ("2026-09-07"). As JavaScript Date
// objects they could move to another day because of the time zone.
types.setTypeParser(types.builtins.DATE, (text) => text);
types.setTypeParser(types.builtins.TIMESTAMP, (text) => text);
// COUNT(*) is BIGINT, which pg returns as text. Our counts are small numbers.
types.setTypeParser(types.builtins.INT8, (text) => Number(text));

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  connectionTimeoutMillis: 5000,
});

// Without this, a lost connection would stop the whole server.
pool.on('error', (error) => console.error('Database connection lost:', error.message));

/** All rows of a query. */
async function many(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rows;
}

/** The first row, or null when nothing was found. */
async function one(sql, params = []) {
  const rows = await many(sql, params);
  return rows[0] || null;
}

/** Run INSERT, UPDATE or DELETE. Returns the number of changed rows. */
async function run(sql, params = []) {
  const result = await pool.query(sql, params);
  return result.rowCount;
}

/**
 * Run several queries as one transaction: all of them are saved, or none.
 * The work function must use the client it receives.
 */
async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, many, one, run, transaction };
