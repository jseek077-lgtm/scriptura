// Central configuration for the SCRIPTURA backend
require('dotenv').config();

const path = require('path');

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,

  // SQLite database file location
  dbPath: process.env.DB_PATH || path.join(__dirname, '../../database/scriptura.db'),

  // JWT settings for admin authentication
  jwtSecret: process.env.JWT_SECRET || 'change-this-secret-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',

  // Default admin account (created automatically on first run if DB is empty)
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass: process.env.ADMIN_PASS || 'admin123',

  // CORS: comma-separated list of allowed origins
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map((o) => o.trim()),
};
