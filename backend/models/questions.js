// Quiz question data access.
// options is stored as a JSON array string; correct_index points into it.
const db = require('../config/db');

const parse = (row) => (row ? { ...row, options: JSON.parse(row.options) } : row);

const all = ({ topic_id } = {}) => {
  const rows = topic_id
    ? db.prepare('SELECT * FROM questions WHERE topic_id = ? ORDER BY id').all(topic_id)
    : db.prepare('SELECT * FROM questions ORDER BY id').all();
  return rows.map(parse);
};

const byId = (id) => parse(db.prepare('SELECT * FROM questions WHERE id = ?').get(id));

const randomForTopic = (topic_id, limit) =>
  db.prepare('SELECT * FROM questions WHERE topic_id = ? ORDER BY RANDOM() LIMIT ?')
    .all(topic_id, limit)
    .map(parse);

const create = ({ topic_id, question, options, correct_index, difficulty = 1, reference = '' }) =>
  db.prepare(`INSERT INTO questions (topic_id, question, options, correct_index, difficulty, reference)
              VALUES (?, ?, ?, ?, ?, ?)`)
    .run(topic_id, question, JSON.stringify(options), correct_index, difficulty, reference);

const update = (id, fields) => {
  const { topic_id, question, options, correct_index, difficulty, reference } = fields;
  const sets = [];
  const vals = [];
  if (topic_id !== undefined)     { sets.push('topic_id = ?');     vals.push(topic_id); }
  if (question !== undefined)     { sets.push('question = ?');     vals.push(question); }
  if (options !== undefined)      { sets.push('options = ?');      vals.push(JSON.stringify(options)); }
  if (correct_index !== undefined){ sets.push('correct_index = ?');vals.push(correct_index); }
  if (difficulty !== undefined)   { sets.push('difficulty = ?');   vals.push(difficulty); }
  if (reference !== undefined)    { sets.push('reference = ?');    vals.push(reference); }
  if (!sets.length) return;
  vals.push(id);
  db.prepare(`UPDATE questions SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
};

const remove = (id) =>
  db.prepare('DELETE FROM questions WHERE id = ?').run(id);

module.exports = { all, byId, randomForTopic, create, update, remove };
