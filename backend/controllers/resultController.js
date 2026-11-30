const results = require('../models/results');
const { httpError } = require('../middleware/errorHandler');

function list(_req, res) { res.json({ results: results.all() }); }

function remove(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!results.byId(id)) throw httpError(404, 'Result not found');
    results.remove(id);
    res.json({ deleted: true });
  } catch (err) { next(err); }
}

module.exports = { list, remove };
