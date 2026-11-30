const settings = require('../models/settings');

function get(_req, res) { res.json({ settings: settings.all() }); }

function update(req, res, next) {
  try {
    const allowed = Object.keys(settings.defaults);
    const body = req.body || {};
    for (const key of allowed) {
      if (body[key] !== undefined) settings.set(key, body[key]);
    }
    res.json({ settings: settings.all() });
  } catch (err) { next(err); }
}

module.exports = { get, update };
