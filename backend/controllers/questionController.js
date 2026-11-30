const questions = require('../models/questions');
const topics = require('../models/topics');
const { httpError } = require('../middleware/errorHandler');

function validate({ topic_id, question, options, correct_index }) {
  if (!topic_id || !topics.byId(topic_id)) throw httpError(400, 'Valid topic_id is required');
  if (!question || !String(question).trim()) throw httpError(400, 'question is required');
  if (!Array.isArray(options) || options.length < 2) {
    throw httpError(400, 'options must be an array of at least 2 items');
  }
  if (!Number.isInteger(correct_index) || correct_index < 0 || correct_index >= options.length) {
    throw httpError(400, 'correct_index must point to a valid option');
  }
}

function list(req, res) {
  const topic_id = req.query.topic_id ? parseInt(req.query.topic_id, 10) : undefined;
  res.json({ questions: questions.all({ topic_id }) });
}

function create(req, res, next) {
  try {
    const body = req.body || {};
    validate(body);
    const info = questions.create({
      topic_id: body.topic_id,
      question: String(body.question).trim(),
      options: body.options.map(String),
      correct_index: body.correct_index,
      difficulty: body.difficulty || 1,
      reference: body.reference || '',
    });
    res.status(201).json({ question: questions.byId(info.lastInsertRowid) });
  } catch (err) { next(err); }
}

function update(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const existing = questions.byId(id);
    if (!existing) throw httpError(404, 'Question not found');

    const merged = {
      topic_id: req.body.topic_id ?? existing.topic_id,
      question: req.body.question ?? existing.question,
      options: req.body.options ?? existing.options,
      correct_index: req.body.correct_index ?? existing.correct_index,
    };
    validate(merged);

    questions.update(id, req.body);
    res.json({ question: questions.byId(id) });
  } catch (err) { next(err); }
}

function remove(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    if (!questions.byId(id)) throw httpError(404, 'Question not found');
    questions.remove(id);
    res.json({ deleted: true });
  } catch (err) { next(err); }
}

module.exports = { list, create, update, remove };
