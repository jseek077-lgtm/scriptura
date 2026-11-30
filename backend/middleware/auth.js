// JWT authentication for admin routes
const jwt = require('jsonwebtoken');
const config = require('../config/config');
const db = require('../config/db');

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const admin = db.prepare('SELECT id, username FROM admins WHERE id = ?').get(payload.adminId);
    if (!admin) {
      return res.status(401).json({ error: 'Invalid token' });
    }
    req.admin = admin;
    next();
  } catch (_err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { requireAdmin };
