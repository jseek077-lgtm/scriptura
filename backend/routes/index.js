// API route registry — everything mounted under /api
const express = require('express');
const authController = require('../controllers/authController');
const quizController = require('../controllers/quizController');
const leaderboardController = require('../controllers/leaderboardController');
const learningController = require('../controllers/learningController');
const dashboardController = require('../controllers/dashboardController');
const topicController = require('../controllers/topicController');
const questionController = require('../controllers/questionController');
const contentController = require('../controllers/contentController');
const playerController = require('../controllers/playerController');
const resultController = require('../controllers/resultController');
const settingsController = require('../controllers/settingsController');
const { requireAdmin } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const router = express.Router();

// ---------- Public ----------
router.get('/topics', quizController.listTopics);
router.get('/topics/:id/content', learningController.contentByTopic);
router.get('/learning', learningController.listLearning);
router.get('/leaderboard', leaderboardController.getLeaderboard);
router.post('/quiz/start', rateLimit({ windowMs: 60_000, max: 20, key: 'quiz-start' }),
  quizController.startQuiz);
router.post('/quiz/submit', rateLimit({ windowMs: 60_000, max: 30, key: 'quiz-submit' }),
  quizController.submitQuiz);

// ---------- Admin auth ----------
router.post('/auth/login', rateLimit({ windowMs: 60_000, max: 10, key: 'login' }),
  authController.login);
router.get('/auth/me', requireAdmin, authController.me);

// ---------- Admin (JWT protected) ----------
router.get('/admin/dashboard', requireAdmin, dashboardController.stats);

router.get('/admin/topics', requireAdmin, topicController.list);
router.post('/admin/topics', requireAdmin, topicController.create);
router.put('/admin/topics/:id', requireAdmin, topicController.update);
router.delete('/admin/topics/:id', requireAdmin, topicController.remove);

router.get('/admin/questions', requireAdmin, questionController.list);
router.post('/admin/questions', requireAdmin, questionController.create);
router.put('/admin/questions/:id', requireAdmin, questionController.update);
router.delete('/admin/questions/:id', requireAdmin, questionController.remove);

router.get('/admin/content', requireAdmin, contentController.list);
router.post('/admin/content', requireAdmin, contentController.create);
router.put('/admin/content/:id', requireAdmin, contentController.update);
router.delete('/admin/content/:id', requireAdmin, contentController.remove);

router.get('/admin/players', requireAdmin, playerController.list);
router.delete('/admin/players/:id', requireAdmin, playerController.remove);

router.get('/admin/results', requireAdmin, resultController.list);
router.delete('/admin/results/:id', requireAdmin, resultController.remove);

router.get('/admin/settings', requireAdmin, settingsController.get);
router.put('/admin/settings', requireAdmin, settingsController.update);

module.exports = router;
