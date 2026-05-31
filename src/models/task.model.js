const { query } = require('../config/db');

// Create a task
const createTask = async ({ projectId, organizationId, title, description, priority, assigneeId, createdBy, dueDate }) => {
  const result = await query(
    `INSERT INTO tasks 
      (project_id, organization_id, title, description, priority, assignee_id, created_by, due_date)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [projectId, organizationId, title, description, priority || 'MEDIUM', assigneeId, createdBy, dueDate]
  );
  return result.rows[0];
};

// Get tasks with filters + pagination
const getTasks = async ({ organizationId, status, priority, assigneeId, page, limit }) => {
  // We build the WHERE clause dynamically based on what filters were passed
  const conditions = ['t.organization_id = $1'];
  const values = [organizationId];
  let idx = 2; // $1 is already used above

  if (status) {
    conditions.push(`t.status = $${idx}`);
    values.push(status);
    idx++;
  }
  if (priority) {
    conditions.push(`t.priority = $${idx}`);
    values.push(priority);
    idx++;
  }
  if (assigneeId) {
    conditions.push(`t.assignee_id = $${idx}`);
    values.push(assigneeId);
    idx++;
  }

  const offset = (page - 1) * limit;

  const result = await query(
    `SELECT 
       t.*,
       u.name  AS assignee_name,
       u.email AS assignee_email,
       c.name  AS created_by_name
     FROM tasks t
     LEFT JOIN users u ON t.assignee_id = u.id
     LEFT JOIN users c ON t.created_by  = c.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY t.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...values, limit, offset]
  );

  // Also get total count for pagination meta
  const countResult = await query(
    `SELECT COUNT(*) FROM tasks t WHERE ${conditions.join(' AND ')}`,
    values
  );

  return {
    tasks: result.rows,
    total: parseInt(countResult.rows[0].count),
    page,
    limit,
    totalPages: Math.ceil(countResult.rows[0].count / limit),
  };
};

// Get single task by ID
const getTaskById = async (taskId, organizationId) => {
  const result = await query(
    `SELECT 
       t.*,
       u.name  AS assignee_name,
       u.email AS assignee_email,
       c.name  AS created_by_name
     FROM tasks t
     LEFT JOIN users u ON t.assignee_id = u.id
     LEFT JOIN users c ON t.created_by  = c.id
     WHERE t.id = $1 AND t.organization_id = $2`,
    [taskId, organizationId]
  );
  return result.rows[0];
};

// Update task fields (not status — that has its own function)
const updateTask = async (taskId, organizationId, fields) => {
  // Build SET clause dynamically from whatever fields were passed
  const allowed = ['title', 'description', 'priority', 'assignee_id', 'due_date'];
  const updates = [];
  const values = [];
  let idx = 1;

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      updates.push(`${key} = $${idx}`);
      values.push(fields[key]);
      idx++;
    }
  }

  if (updates.length === 0) return null;

  values.push(taskId, organizationId);

  const result = await query(
    `UPDATE tasks SET ${updates.join(', ')}
     WHERE id = $${idx} AND organization_id = $${idx + 1}
     RETURNING *`,
    values
  );
  return result.rows[0];
};

// Update ONLY the status (separate from general update)
const updateTaskStatus = async (taskId, organizationId, status) => {
  const result = await query(
    `UPDATE tasks SET status = $1
     WHERE id = $2 AND organization_id = $3
     RETURNING *`,
    [status, taskId, organizationId]
  );
  return result.rows[0];
};

// Delete a task
const deleteTask = async (taskId, organizationId) => {
  const result = await query(
    `DELETE FROM tasks WHERE id = $1 AND organization_id = $2 RETURNING id`,
    [taskId, organizationId]
  );
  return result.rows[0];
};

module.exports = { createTask, getTasks, getTaskById, updateTask, updateTaskStatus, deleteTask };