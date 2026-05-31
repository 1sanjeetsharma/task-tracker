const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const userController = require('../controllers/user.controller');

// All user routes require login first
router.use(authenticate);

// ADMIN + MANAGER can list users
router.get('/', authorize('ADMIN', 'MANAGER'), userController.getUsers);

// Only ADMIN can create, update role, delete
router.post('/',
  authorize('ADMIN'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password min 6 chars'),
    body('role').optional().isIn(['ADMIN', 'MANAGER', 'MEMBER']).withMessage('Invalid role'),
  ],
  userController.createUser
);

router.patch('/:id/role', authorize('ADMIN'), userController.updateRole);
router.delete('/:id',     authorize('ADMIN'), userController.deleteUser);

module.exports = router;