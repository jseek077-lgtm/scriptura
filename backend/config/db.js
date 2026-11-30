// Database connection + automatic schema initialization
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Apply schema on every boot (CREATE TABLE IF NOT EXISTS — idempotent)
const schema = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');
db.exec(schema);

// Seed the default admin if none exists
const adminCount = db.prepare('SELECT COUNT(*) AS c FROM admins').get().c;
if (adminCount === 0) {
  const hash = bcrypt.hashSync(config.adminPass, 10);
  db.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)')
    .run(config.adminUser, hash);
  console.log(`[db] Default admin created: "${config.adminUser}"`);
}

module.exports = db;
