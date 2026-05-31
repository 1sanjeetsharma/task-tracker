const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const userModel = require('../models/user.model');
const authModel = require('../models/auth.model');

// GET /api/users  — ADMIN + MANAGER can view
const getUsers = async (req, res) => {
  try {
    const users = await userModel.getUsersByOrg(req.user.organization_id);
    res.json({ users });
  } catch (err) {
    console.error('getUsers error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// POST /api/users  — ADMIN only
const createUser = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400, code: 'VALIDATION_ERROR', message: errors.array()[0].msg,
    });
  }

  try {
    const { name, email, password, role } = req.body;

    const existing = await authModel.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({
        status: 409, code: 'EMAIL_EXISTS', message: 'Email already in use',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await userModel.createUser({
      organizationId: req.user.organization_id,
      name, email, passwordHash, role: role || 'MEMBER',
    });

    res.status(201).json({ message: 'User created', user });
  } catch (err) {
    console.error('createUser error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// PATCH /api/users/:id/role  — ADMIN only
const updateRole = async (req, res) => {
  try {
    const { role } = req.body;
    const validRoles = ['ADMIN', 'MANAGER', 'MEMBER'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        status: 400, code: 'VALIDATION_ERROR', message: 'Role must be ADMIN, MANAGER, or MEMBER',
      });
    }

    const user = await userModel.updateUserRole(
      req.params.id,
      req.user.organization_id,
      role
    );

    if (!user) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'User not found' });
    }

    res.json({ message: 'Role updated', user });
  } catch (err) {
    console.error('updateRole error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// DELETE /api/users/:id  — ADMIN only
const deleteUser = async (req, res) => {
  try {
    // Prevent admin from deleting themselves
    if (req.params.id === req.user.id) {
      return res.status(400).json({
        status: 400, code: 'BAD_REQUEST', message: 'You cannot delete your own account',
      });
    }

    const user = await userModel.deleteUser(req.params.id, req.user.organization_id);
    if (!user) {
      return res.status(404).json({ status: 404, code: 'NOT_FOUND', message: 'User not found' });
    }

    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error('deleteUser error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

module.exports = { getUsers, createUser, updateRole, deleteUser };