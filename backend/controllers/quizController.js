// Public quiz flow: topics -> start -> submit
// Accepts both snake_case and camelCase field names from clients.
const topics = require('../models/topics');
const questions = require('../models/questions');
const players = require('../models/players');
const results = require('../models/results');
const settings = require('../models/settings');
const { httpError } = require('../middleware/errorHandler');

// return the first defined value among keys
function pick(obj, ...keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

function listTopics(_req, res) {
  res.json({ topics: topics.all() });
}

// POST /api/quiz/start  { player_name|playerName, topic_id|topicId }
// Creates (or reuses) a player and returns the quiz questions WITHOUT answers.
function startQuiz(req, res, next) {
  try {
    const player_name = pick(req.body, 'player_name', 'playerName');
    const topic_id = pick(req.body, 'topic_id', 'topicId');
    if (!player_name || !String(player_name).trim()) {
      throw httpError(400, 'player_name is required');
    }
    const topic = topics.byId(Number(topic_id));
    if (!topic) {
      throw httpError(404, 'Topic not found');
    }

    const limit = parseInt(settings.get('questions_per_quiz'), 10) || 10;
    const pool = questions.randomForTopic(topic.id, limit);
    if (pool.length === 0) {
      throw httpError(400, 'This topic has no questions yet');
    }

    let player = players.byName(player_name);
    if (!player) {
      const info = players.create(String(player_name).trim());
      player = players.byId(info.lastInsertRowid);
    }

    const safeQuestions = pool.map(({ id, question, options, difficulty, reference }) => ({
      id, question, options, difficulty, reference,
    }));

    res.json({
      player: { id: player.id, name: player.name },
      topic: { id: topic.id, name: topic.name },
      time_limit_seconds: parseInt(settings.get('quiz_time_seconds'), 10) || 300,
      questions: safeQuestions,
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/quiz/submit
// { player_id|playerId, topic_id|topicId (optional - inferred), answers, time_taken_seconds|timeTakenSeconds }
// answers: [{ question_id|questionId, selected_index|selectedIndex }, ...]
function submitQuiz(req, res, next) {
  try {
    const player_id = pick(req.body, 'player_id', 'playerId');
    let topic_id = pick(req.body, 'topic_id', 'topicId');
    const time_taken_seconds = pick(req.body, 'time_taken_seconds', 'timeTakenSeconds') || 0;
    let { answers = [] } = req.body || {};

    // Allow answers as an object map: { questionId: selectedIndex }
    if (!Array.isArray(answers) && answers && typeof answers === 'object') {
      answers = Object.entries(answers).map(([question_id, selected_index]) => ({
        question_id: Number(question_id), selected_index,
      }));
    }
    if (!Array.isArray(answers) || answers.length === 0) {
      throw httpError(400, 'answers must be a non-empty array');
    }

    if (!player_id || !players.byId(Number(player_id))) {
      throw httpError(404, 'Player not found');
    }

    let correct = 0;
    const details = answers.map((a) => {
      const question_id = pick(a, 'question_id', 'questionId');
      const selected_index = pick(a, 'selected_index', 'selectedIndex');
      const q = questions.byId(Number(question_id));
      if (!q) {
        throw httpError(400, `Invalid question id ${question_id}`);
      }
      // infer topic from the first question if the client didn't send it
      if (!topic_id) topic_id = q.topic_id;
      if (q.topic_id !== Number(topic_id)) {
        throw httpError(400, `Question ${question_id} does not belong to this topic`);
      }
      const isCorrect = Number(selected_index) === q.correct_index;
      if (isCorrect) correct += 1;
      return {
        question_id: q.id,
        correct: isCorrect,
        correct_index: q.correct_index,
        reference: q.reference,
      };
    });

    const topic = topics.byId(Number(topic_id));
    if (!topic) throw httpError(404, 'Topic not found');

    const total = answers.length;
    const score = Math.round((correct / total) * 100);
    const info = results.create({
      player_id: Number(player_id),
      topic_id: topic.id,
      score,
      total,
      correct_count: correct,
      time_taken_seconds,
    });

    res.json({
      result_id: info.lastInsertRowid,
      score,
      total,
      correct_count: correct,
      passing_score_percent: parseInt(settings.get('passing_score_percent'), 10) || 60,
      details,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTopics, startQuiz, submitQuiz };
