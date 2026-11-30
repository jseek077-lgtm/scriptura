// Admin login — returns a JWT
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/config');
const db = require('../config/db');
const { httpError } = require('../middleware/errorHandler');

function login(req, res, next) {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      throw httpError(400, 'Username and password are required');
    }

    const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(username);
    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      throw httpError(401, 'Invalid credentials');
    }

    const token = jwt.sign({ adminId: admin.id }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn,
    });

    res.json({
      token,
      admin: { id: admin.id, username: admin.username },
    });
  } catch (err) {
    next(err);
  }
}

function me(req, res) {
  res.json({ admin: req.admin });
}

module.exports = { login, me };
