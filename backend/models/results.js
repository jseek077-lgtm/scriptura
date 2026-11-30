// Quiz result data access
const db = require('../config/db');

const create = ({ player_id, topic_id, score, total, correct_count, time_taken_seconds }) =>
  db.prepare(`INSERT INTO results
              (player_id, topic_id, score, total, correct_count, time_taken_seconds)
              VALUES (?, ?, ?, ?, ?, ?)`)
    .run(player_id, topic_id, score, total, correct_count, time_taken_seconds);

const byId = (id) =>
  db.prepare(`
    SELECT r.*, p.name AS player_name, t.name AS topic_name
    FROM results r
    JOIN players p ON p.id = r.player_id
    LEFT JOIN topics t ON t.id = r.topic_id
    WHERE r.id = ?
  `).get(id);

const leaderboard = (limit = 10) =>
  db.prepare(`
    SELECT r.id, r.score, r.total, r.correct_count, r.time_taken_seconds, r.created_at,
           p.name AS player_name, t.name AS topic_name
    FROM results r
    JOIN players p ON p.id = r.player_id
    LEFT JOIN topics t ON t.id = r.topic_id
    ORDER BY r.score DESC, r.time_taken_seconds ASC, r.created_at ASC
    LIMIT ?
  `).all(limit);

const all = () =>
  db.prepare(`
    SELECT r.*, p.name AS player_name, t.name AS topic_name
    FROM results r
    JOIN players p ON p.id = r.player_id
    LEFT JOIN topics t ON t.id = r.topic_id
    ORDER BY r.created_at DESC
  `).all();

const remove = (id) =>
  db.prepare('DELETE FROM results WHERE id = ?').run(id);

module.exports = { create, byId, leaderboard, all, remove };
