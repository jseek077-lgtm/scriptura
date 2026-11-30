const content = require('../models/content');
const { httpError } = require('../middleware/errorHandler');

function list(req, res) {
  const topic_id = req.query.topic_id ? parseInt(req.query.topic_id, 10) : undefined;
  res.json({ content: content.all({ topic_id }) });
}

function create(req, res, next) {
  try {
    const { topic_id, title, body, sort_order = 0 } = req.body || {};
    if (!topic_id || !title || !body) {
      throw httpError(400, 'topic_id, title and body are required');
    }
    const info = content.create({ topic_id, title, body, sort_order });
    res.status(201).json({ item: content.byId(info.lastInsertRowid) });
  } catch (err) { next(err); }
}

function update(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!content.byId(id)) throw httpError(404, 'Content not found');
    content.update(id, req.body || {});
    res.json({ item: content.byId(id) });
  } catch (err) { next(err); }
}

function remove(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!content.byId(id)) throw httpError(404, 'Content not found');
    content.remove(id);
    res.json({ deleted: true });
  } catch (err) { next(err); }
}

module.exports = { list, create, update, remove };
