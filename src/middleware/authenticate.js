const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  // Token comes in the header as: Authorization: Bearer <token>
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 401,
      code: 'MISSING_TOKEN',
      message: 'Access token required',
    });
  }

  const token = authHeader.split(' ')[1]; // grab the part after "Bearer "

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // attach user info to request for downstream use
    next();             // move to next middleware or controller
  } catch (err) {
    return res.status(401).json({
      status: 401,
      code: 'INVALID_TOKEN',
      message: 'Token expired or invalid',
    });
  }
};

module.exports = authenticate;