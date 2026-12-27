const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function protect(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';
    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Please log in to continue.' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      console.error('JWT_SECRET is missing from the environment.');
      return res.status(500).json({ message: 'Server authentication is not configured.' });
    }

    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.userId)
      .select('_id name email role createdAt tokenVersion');

    if (!user) {
      return res.status(401).json({ message: 'The account for this token was not found.' });
    }

    const tokenVersion = decoded.tokenVersion === undefined ? 0 : decoded.tokenVersion;
    const currentTokenVersion = Number.isSafeInteger(user.tokenVersion) ? user.tokenVersion : 0;
    if (
      !Number.isSafeInteger(tokenVersion) ||
      tokenVersion < 0 ||
      tokenVersion !== currentTokenVersion
    ) {
      return res.status(401).json({ message: 'Your login token is invalid or expired.' });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Your login token is invalid or expired.' });
    }

    console.error('Authentication error:', error.message);
    return res.status(500).json({ message: 'Unable to verify your login right now.' });
  }
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access is required.' });
  }

  return next();
}

module.exports = { protect, adminOnly };
