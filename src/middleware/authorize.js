// authorize is a function that RETURNS a middleware
// This pattern lets us call it like: authorize('ADMIN', 'MANAGER')
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    // authenticate middleware must run first — it sets req.user
    if (!req.user) {
      return res.status(401).json({
        status: 401,
        code: 'UNAUTHENTICATED',
        message: 'You must be logged in',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 403,
        code: 'FORBIDDEN',
        message: `This action requires one of these roles: ${allowedRoles.join(', ')}`,
      });
    }

    next();
  };
};

module.exports = authorize;