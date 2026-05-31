const { query } = require('../config/db');

const createProject = async ({ organizationId, name, description, createdBy }) => {
  const result = await query(
    `INSERT INTO projects (organization_id, name, description, created_by)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [organizationId, name, description, createdBy]
  );
  return result.rows[0];
};

const getProjects = async (organizationId) => {
  const result = await query(
    `SELECT p.*, u.name AS created_by_name 
     FROM projects p
     LEFT JOIN users u ON p.created_by = u.id
     WHERE p.organization_id = $1
     ORDER BY p.created_at DESC`,
    [organizationId]
  );
  return result.rows;
};

const getProjectById = async (projectId, organizationId) => {
  const result = await query(
    `SELECT * FROM projects WHERE id = $1 AND organization_id = $2`,
    [projectId, organizationId]
  );
  return result.rows[0];
};

module.exports = { createProject, getProjects, getProjectById };