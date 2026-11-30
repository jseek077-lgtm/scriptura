const results = require('../models/results');

function getLeaderboard(req, res) {
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 100);
  res.json({ leaderboard: results.leaderboard(limit) });
}

module.exports = { getLeaderboard };
