const players = require('../models/players');
const { httpError } = require('../middleware/errorHandler');

function list(_req, res) { res.json({ players: players.all() }); }

function remove(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!players.byId(id)) throw httpError(404, 'Player not found');
    players.remove(id); // results cascade-delete via FK
    res.json({ deleted: true });
  } catch (err) { next(err); }
}

module.exports = { list, remove };
