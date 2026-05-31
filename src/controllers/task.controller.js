const { validationResult } = require('express-validator');
const taskModel = require('../models/task.model');
const projectModel = require('../models/project.model');
const redisClient = require('../config/redis');

// Status transition map — defines what's allowed from each state
const VALID_TRANSITIONS = {
  TODO:        ['IN_PROGRESS', 'BLOCKED'],
  IN_PROGRESS: ['IN_REVIEW', 'BLOCKED'],
  IN_REVIEW:   ['DONE', 'BLOCKED'],
  DONE:        [],           // terminal state
  BLOCKED:     ['IN_PROGRESS'], // can resume from blocked
};

// Cache key helper — consistent naming
const cacheKey = (assigneeId) => `tasks:assignee:${assigneeId}`;

// Invalidate cache for an assignee
const invalidateCache = async (assigneeId) => {
  if (assigneeId) {
    await redisClient.del(cacheKey(assigneeId));
  }
};

// POST /api/tasks
const createTask = async (req, res) => {
    console.log('createTask called with body:', req.body);
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400, code: 'VALIDATION_ERROR', message: errors.array()[0].msg,
    });
  }

  try {
    const { projectId, title, description, priority, assigneeId, dueDate } = req.body;

    // Verify project belongs to same org
    const project = await projectModel.getProjectById(projectId, req.user.organization_id);
    if (!project) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Project not found' });
    }

    const task = await taskModel.createTask({
      projectId,
      organizationId: req.user.organization_id,
      title,
      description,
      priority,
      assigneeId,
      createdBy: req.user.id,
      dueDate,
    });

    // Invalidate cache for this assignee so their list refreshes
    await invalidateCache(assigneeId);

    res.status(201).json({ message: 'Task created', task });
  } catch (err) {
    console.error('createTask error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// GET /api/tasks
const getTasks = async (req, res) => {
  try {
    const { status, priority, assignee_id, page = 1, limit = 10 } = req.query;

    // MEMBER can only see their own tasks
    let assigneeFilter = assignee_id;
    if (req.user.role === 'MEMBER') {
      assigneeFilter = req.user.id;
    }

    // Check Redis cache first (only when filtering by assignee)
    if (assigneeFilter) {
      const cached = await redisClient.get(cacheKey(assigneeFilter));
      if (cached) {
        console.log('Cache HIT for assignee:', assigneeFilter);
        return res.json({ ...JSON.parse(cached), cached: true });
      }
      console.log('Cache MISS for assignee:', assigneeFilter);
    }

    const result = await taskModel.getTasks({
      organizationId: req.user.organization_id,
      status,
      priority,
      assigneeId: assigneeFilter,
      page: parseInt(page),
      limit: parseInt(limit),
    });

    // Store in Redis for 5 minutes (300 seconds)
    if (assigneeFilter) {
      await redisClient.setEx(cacheKey(assigneeFilter), 300, JSON.stringify(result));
    }

    res.json(result);
  } catch (err) {
    console.error('getTasks error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// GET /api/tasks/:id
const getTask = async (req, res) => {
  try {
    const task = await taskModel.getTaskById(req.params.id, req.user.organization_id);
    if (!task) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Task not found' });
    }

    // MEMBER can only view their own tasks
    if (req.user.role === 'MEMBER' && task.assignee_id !== req.user.id) {
      return res.status(403).json({ status: 403, code: 'FORBIDDEN', message: 'Access denied' });
    }

    res.json({ task });
  } catch (err) {
    console.error('getTask error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// PATCH /api/tasks/:id
const updateTask = async (req, res) => {
  try {
    const task = await taskModel.getTaskById(req.params.id, req.user.organization_id);
    if (!task) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Task not found' });
    }

    // MEMBER can only update their own tasks
    if (req.user.role === 'MEMBER' && task.assignee_id !== req.user.id) {
      return res.status(403).json({ status: 403, code: 'FORBIDDEN', message: 'Access denied' });
    }

    const { title, description, priority, assignee_id, due_date } = req.body;

    const updated = await taskModel.updateTask(req.params.id, req.user.organization_id, {
      title, description, priority,
      assignee_id,
      due_date,
    });

    // Invalidate cache for old and new assignee
    await invalidateCache(task.assignee_id);
    if (assignee_id && assignee_id !== task.assignee_id) {
      await invalidateCache(assignee_id);
    }

    res.json({ message: 'Task updated', task: updated });
  } catch (err) {
    console.error('updateTask error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// PATCH /api/tasks/:id/status  ← separate endpoint for status transitions
const updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!status) {
      return res.status(400).json({ status: 400, code: 'VALIDATION_ERROR', message: 'Status is required' });
    }

    const task = await taskModel.getTaskById(req.params.id, req.user.organization_id);
    if (!task) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Task not found' });
    }

    // Only assignee or MANAGER/ADMIN can advance status
    const canUpdate =
      req.user.role === 'ADMIN' ||
      req.user.role === 'MANAGER' ||
      task.assignee_id === req.user.id;

    if (!canUpdate) {
      return res.status(403).json({ status: 403, code: 'FORBIDDEN', message: 'Only the assignee or a manager can update task status' });
    }

    // Enforce transition rules
    const allowed = VALID_TRANSITIONS[task.status];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        status: 400,
        code: 'INVALID_TRANSITION',
        message: `Cannot transition from ${task.status} to ${status}. Allowed: ${allowed.join(', ') || 'none'}`,
      });
    }

    const updated = await taskModel.updateTaskStatus(req.params.id, req.user.organization_id, status);

    // Invalidate cache since task changed
    await invalidateCache(task.assignee_id);

    res.json({ message: 'Status updated', task: updated });
  } catch (err) {
    console.error('updateStatus error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// DELETE /api/tasks/:id
const deleteTask = async (req, res) => {
  try {
    const task = await taskModel.getTaskById(req.params.id, req.user.organization_id);
    if (!task) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'Task not found' });
    }

    await taskModel.deleteTask(req.params.id, req.user.organization_id);
    await invalidateCache(task.assignee_id);

    res.json({ message: 'Task deleted' });
  } catch (err) {
    console.error('deleteTask error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

module.exports = { createTask, getTasks, getTask, updateTask, updateStatus, deleteTask };