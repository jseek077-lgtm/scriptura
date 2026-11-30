// Public learning content endpoints
const topics = require('../models/topics');
const content = require('../models/content');
const { httpError } = require('../middleware/errorHandler');

function listLearning(_req, res) {
  res.json({ topics: topics.all(), content: content.all() });
}

// GET /api/topics/:id/content
function contentByTopic(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!topics.byId(id)) throw httpError(404, 'Topic not found');
    res.json({ content: content.all({ topic_id: id }) });
  } catch (err) { next(err); }
}

module.exports = { listLearning, contentByTopic };
