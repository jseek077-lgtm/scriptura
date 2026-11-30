// Player data access
const db = require('../config/db');

const byId = (id) =>
  db.prepare('SELECT * FROM players WHERE id = ?').get(id);

const byName = (name) =>
  db.prepare('SELECT * FROM players WHERE LOWER(name) = LOWER(?)').get(name);

const create = (name) =>
  db.prepare('INSERT INTO players (name) VALUES (?)').run(name);

const all = () =>
  db.prepare('SELECT * FROM players ORDER BY created_at DESC').all();

const remove = (id) =>
  db.prepare('DELETE FROM players WHERE id = ?').run(id);

module.exports = { byId, byName, create, all, remove };
