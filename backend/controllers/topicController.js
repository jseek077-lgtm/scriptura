const topics = require('../models/topics');
const { httpError } = require('../middleware/errorHandler');

function list(_req, res) { res.json({ topics: topics.all() }); }

function create(req, res, next) {
  try {
    const { name, description = '', sort_order = 0 } = req.body || {};
    if (!name) throw httpError(400, 'name is required');
    const info = topics.create({ name, description, sort_order });
    res.status(201).json({ topic: topics.byId(info.lastInsertRowid) });
  } catch (err) { next(err); }
}

function update(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!topics.byId(id)) throw httpError(404, 'Topic not found');
    topics.update(id, req.body || {});
    res.json({ topic: topics.byId(id) });
  } catch (err) { next(err); }
}

function remove(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!topics.byId(id)) throw httpError(404, 'Topic not found');
    topics.remove(id);
    res.json({ deleted: true });
  } catch (err) { next(err); }
}

module.exports = { list, create, update, remove };
