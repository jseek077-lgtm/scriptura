const db = require('../config/db');

function stats(_req, res) {
  const count = (sql) => db.prepare(sql).get().c;
  res.json({
    topics: count('SELECT COUNT(*) AS c FROM topics'),
    questions: count('SELECT COUNT(*) AS c FROM questions'),
    learning_items: count('SELECT COUNT(*) AS c FROM learning_content'),
    players: count('SELECT COUNT(*) AS c FROM players'),
    results: count('SELECT COUNT(*) AS c FROM results'),
    average_score: db.prepare('SELECT ROUND(AVG(score), 1) AS v FROM results').get().v || 0,
    top_player: db.prepare(`
      SELECT p.name, MAX(r.score) AS best_score
      FROM results r JOIN players p ON p.id = r.player_id
      GROUP BY p.id ORDER BY best_score DESC LIMIT 1
    `).get() || null,
  });
}

module.exports = { stats };
