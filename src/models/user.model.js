const { query } = require('../config/db');

// Get all users in the same organization
const getUsersByOrg = async (organizationId) => {
  const result = await query(
    `SELECT id, name, email, role, created_at 
     FROM users 
     WHERE organization_id = $1 
     ORDER BY created_at DESC`,
    [organizationId]
  );
  return result.rows;
};

// Add a new member to an existing org (ADMIN only)
const createUser = async ({ organizationId, name, email, passwordHash, role }) => {
  const result = await query(
    `INSERT INTO users (organization_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, email, role, organization_id`,
    [organizationId, name, email, passwordHash, role]
  );
  return result.rows[0];
};

// Update a user's role (ADMIN only)
const updateUserRole = async (userId, organizationId, role) => {
  const result = await query(
    `UPDATE users SET role = $1 
     WHERE id = $2 AND organization_id = $3
     RETURNING id, name, email, role`,
    [role, userId, organizationId]
  );
  return result.rows[0];
};

// Delete a user (ADMIN only)
const deleteUser = async (userId, organizationId) => {
  const result = await query(
    `DELETE FROM users 
     WHERE id = $1 AND organization_id = $2
     RETURNING id`,
    [userId, organizationId]
  );
  return result.rows[0];
};

module.exports = { getUsersByOrg, createUser, updateUserRole, deleteUser };