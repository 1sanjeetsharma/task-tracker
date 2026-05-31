const { Pool } = require('pg');

// Pool = a group of reusable DB connections
// Much better than opening a new connection for every request
const pool = new Pool({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT,
  database: process.env.DB_NAME,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Test the connection when server starts
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Database connection failed:', err.message);
  } else {
    console.log('✅ Database connected');
    release(); // return connection back to pool
  }
});

// We export a query helper so every file can do:
// const { query } = require('./config/db')
// query('SELECT * FROM users WHERE id = $1', [userId])
const query = (text, params) => pool.query(text, params);

module.exports = { query, pool };