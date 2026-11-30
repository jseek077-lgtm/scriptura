// Learning material data access
const db = require('../config/db');

const all = ({ topic_id } = {}) => {
  const rows = topic_id
    ? db.prepare('SELECT * FROM learning_content WHERE topic_id = ? ORDER BY sort_order, id').all(topic_id)
    : db.prepare('SELECT * FROM learning_content ORDER BY sort_order, id').all();
  return rows;
};

const byId = (id) =>
  db.prepare('SELECT * FROM learning_content WHERE id = ?').get(id);

const create = ({ topic_id, title, body, sort_order = 0 }) =>
  db.prepare('INSERT INTO learning_content (topic_id, title, body, sort_order) VALUES (?, ?, ?, ?)')
    .run(topic_id, title, body, sort_order);

const update = (id, { topic_id, title, body, sort_order }) => {
  const sets = [];
  const vals = [];
  for (const [col, val] of Object.entries({ topic_id, title, body, sort_order })) {
    if (val !== undefined) { sets.push(`${col} = ?`); vals.push(val); }
  }
  if (!sets.length) return;
  vals.push(id);
  db.prepare(`UPDATE learning_content SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
};

const remove = (id) =>
  db.prepare('DELETE FROM learning_content WHERE id = ?').run(id);

module.exports = { all, byId, create, update, remove };
