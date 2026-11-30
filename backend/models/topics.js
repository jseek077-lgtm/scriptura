// Topic data access
const db = require('../config/db');

const all = () =>
  db.prepare('SELECT * FROM topics ORDER BY sort_order, id').all();

const byId = (id) =>
  db.prepare('SELECT * FROM topics WHERE id = ?').get(id);

const create = ({ name, description = '', sort_order = 0 }) =>
  db.prepare('INSERT INTO topics (name, description, sort_order) VALUES (?, ?, ?)')
    .run(name, description, sort_order);

const update = (id, { name, description, sort_order }) => {
  const fields = [];
  const values = [];
  for (const [col, val] of Object.entries({ name, description, sort_order })) {
    if (val !== undefined) { fields.push(`${col} = ?`); values.push(val); }
  }
  if (!fields.length) return;
  values.push(id);
  db.prepare(`UPDATE topics SET ${fields.join(', ')} WHERE id = ?`).run(...values);
};

const remove = (id) =>
  db.prepare('DELETE FROM topics WHERE id = ?').run(id);

module.exports = { all, byId, create, update, remove };
