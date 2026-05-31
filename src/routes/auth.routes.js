const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/auth.controller');

// Validation rules live in the route, controller just reads the result
const registerRules = [
  body('orgName').trim().notEmpty().withMessage('Organization name is required'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

const loginRules = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

router.post('/register', registerRules, authController.register);
router.post('/login',    loginRules,    authController.login);
router.post('/refresh',                authController.refresh);
router.post('/logout',                 authController.logout);

module.exports = router;