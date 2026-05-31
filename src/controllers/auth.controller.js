const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const authModel = require('../models/auth.model');

// Helper to generate tokens
const generateTokens = (user) => {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    organization_id: user.organization_id,
  };

  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN, // 15m
  });

  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN, // 7d
  });

  return { accessToken, refreshToken };
};

// POST /api/auth/register
const register = async (req, res) => {
  // Check validation errors from express-validator
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: errors.array()[0].msg,
    });
  }

  try {
    const { orgName, name, email, password } = req.body;
    console.error('Registering user:', { orgName, name, email });

    // Check if email already exists
    const existing = await authModel.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({
        status: 409,
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists',
      });
    }

    // Hash the password — never store plain text passwords!
    // 10 = salt rounds (higher = more secure but slower)
    const passwordHash = await bcrypt.hash(password, 10);
    console.log('Password hashed');
    const { user } = await authModel.createOrgAndUser({
      orgName,
      name,
      email,
      passwordHash,
    });
 
    const { accessToken, refreshToken } = generateTokens(user);

    // Save refresh token to DB with expiry date
    const refreshExpiry = new Date();
    refreshExpiry.setDate(refreshExpiry.getDate() + 7); // 7 days from now
    await authModel.saveRefreshToken(user.id, refreshToken, refreshExpiry);

    res.status(201).json({
      message: 'Registration successful',
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: errors.array()[0].msg,
    });
  }

  try {
    const { email, password } = req.body;

    const user = await authModel.findUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    // Compare entered password with stored hash
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    const { accessToken, refreshToken } = generateTokens(user);

    const refreshExpiry = new Date();
    refreshExpiry.setDate(refreshExpiry.getDate() + 7);
    await authModel.saveRefreshToken(user.id, refreshToken, refreshExpiry);

    res.json({
      message: 'Login successful',
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ status: 500, code: 'SERVER_ERROR', message: 'Something went wrong' });
  }
};

// POST /api/auth/refresh
const refresh = async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) {
    return res.status(400).json({ status: 400, code: 'MISSING_TOKEN', message: 'Refresh token required' });
  }

  try {
    // Verify the token is valid and not expired
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    // Check it exists in DB (not already logged out)
    const stored = await authModel.findRefreshToken(refreshToken);
    if (!stored) {
      return res.status(401).json({ status: 401, code: 'INVALID_TOKEN', message: 'Token not recognised' });
    }

    // Rotation: delete old token, issue new pair
    await authModel.deleteRefreshToken(refreshToken);

    const user = await authModel.findUserById(decoded.id);
    const tokens = generateTokens(user);

    const refreshExpiry = new Date();
    refreshExpiry.setDate(refreshExpiry.getDate() + 7);
    await authModel.saveRefreshToken(user.id, tokens.refreshToken, refreshExpiry);

    res.json(tokens);
  } catch (err) {
    return res.status(401).json({ status: 401, code: 'INVALID_TOKEN', message: 'Token expired or invalid' });
  }
};

// POST /api/auth/logout
const logout = async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await authModel.deleteRefreshToken(refreshToken);
  }
  res.json({ message: 'Logged out successfully' });
};

module.exports = { register, login, refresh, logout };