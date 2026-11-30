// Key/value quiz settings
const db = require('../config/db');

const defaults = {
  site_name: 'SCRIPTURA',
  questions_per_quiz: 10,
  quiz_time_seconds: 300,
  passing_score_percent: 60,
  show_leaderboard: 'true',
};

const all = () => {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { ...defaults, ...map };
};

const get = (key) => all()[key];

const set = (key, value) =>
  db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
    .run(key, String(value));

module.exports = { all, get, set, defaults };
