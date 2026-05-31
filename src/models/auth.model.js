const { query } = require('../config/db');

// Find a user by email (used during login)
const findUserByEmail = async (email) => {
  const result = await query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0]; // returns undefined if not found
};

// Find a user by ID (used to verify JWT)
const findUserById = async (id) => {
  const result = await query(
    'SELECT id, name, email, role, organization_id FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0];
};

// Create a new org + user together (registration)
const createOrgAndUser = async ({ orgName, name, email, passwordHash, role }) => {
  // We use a TRANSACTION here — both inserts must succeed or both fail
  // You don't want an org created without a user, or vice versa
  await query('BEGIN');
  try {
    const orgResult = await query(
      'INSERT INTO organizations (name) VALUES ($1) RETURNING *',
      [orgName]
    );
    const org = orgResult.rows[0];

    const userResult = await query(
      `INSERT INTO users (organization_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, organization_id`,
      [org.id, name, email, passwordHash, role || 'ADMIN']
      // First user of an org is always ADMIN
    );
    await query('COMMIT');
    return { org, user: userResult.rows[0] };
  } catch (err) {
    await query('ROLLBACK'); // undo everything if anything fails
    throw err;
  }
};

// Save refresh token to DB
const saveRefreshToken = async (userId, token, expiresAt) => {
  await query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
    [userId, token, expiresAt]
  );
};

// Find refresh token record
const findRefreshToken = async (token) => {
  const result = await query(
    'SELECT * FROM refresh_tokens WHERE token = $1',
    [token]
  );
  return result.rows[0];
};

// Delete a refresh token (logout / rotation)
const deleteRefreshToken = async (token) => {
  await query('DELETE FROM refresh_tokens WHERE token = $1', [token]);
};

module.exports = {
  findUserByEmail,
  findUserById,
  createOrgAndUser,
  saveRefreshToken,
  findRefreshToken,
  deleteRefreshToken,
};