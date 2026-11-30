import os
import hmac
import sqlite3
import secrets
import datetime
import random
from functools import wraps
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from data import TOPICS, QUESTIONS

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("DB_PATH", os.path.join(BASE_DIR, "scriptura.db"))
ADMIN_USER = os.environ.get("ADMIN_USER", "admin")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "admin123")   # set ADMIN_PASS in Render
BIBLE_VERSION = "New International Version (NIV)"

app = Flask(__name__)
CORS(app)


# ---------------- DATABASE ----------------
def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(exc):
    db = g.pop("db", None)
    if db:
        db.close()


def init_db():
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    cur = db.cursor()
    cur.execute("""CREATE TABLE IF NOT EXISTS topics(
        topic_id TEXT PRIMARY KEY, topic_name TEXT, category TEXT,
        description TEXT, content TEXT, bible_reference TEXT)""")
    cur.execute("""CREATE TABLE IF NOT EXISTS questions(
        question_id TEXT PRIMARY KEY, topic_id TEXT, difficulty TEXT,
        question_text TEXT, option_a TEXT, option_b TEXT, option_c TEXT,
        option_d TEXT, correct_answer TEXT, explanation TEXT,
        bible_reference TEXT)""")
    cur.execute("""CREATE TABLE IF NOT EXISTS attempts(
        attempt_id TEXT PRIMARY KEY, player_name TEXT, topic_id TEXT,
        difficulty TEXT, date_time TEXT, total_questions INTEGER,
        correct_answers INTEGER, incorrect_answers INTEGER, score_percentage REAL)""")
    cur.execute("""CREATE TABLE IF NOT EXISTS admin_tokens(
        token TEXT PRIMARY KEY, created TEXT)""")

    # seed if empty
    cur.execute("SELECT COUNT(*) c FROM topics")
    if cur.fetchone()["c"] == 0:
        for t in TOPICS:
            cur.execute("INSERT INTO topics VALUES(:topic_id,:topic_name,:category,:description,:content,:bible_reference)", t)
        for q in QUESTIONS:
            cur.execute("""INSERT INTO questions VALUES(:question_id,:topic_id,:difficulty,
                :question_text,:option_a,:option_b,:option_c,:option_d,
                :correct_answer,:explanation,:bible_reference)""", q)
    db.commit()
    db.close()


# ---------------- AUTH ----------------
def require_admin(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization", "").replace("Bearer ", "")
        db = get_db()
        row = db.execute("SELECT token FROM admin_tokens WHERE token=?", (token,)).fetchone()
        if not row:
            return jsonify({"error": "Unauthorized. Admin login required."}), 401
        return f(*args, **kwargs)
    return wrapper


@app.post("/api/admin/login")
def admin_login():
    body = request.get_json(force=True)
    user_ok = hmac.compare_digest(str(body.get("username", "")), ADMIN_USER)
    pass_ok = hmac.compare_digest(str(body.get("password", "")), ADMIN_PASS)
    if user_ok and pass_ok:
        token = secrets.token_hex(24)
        get_db().execute("INSERT INTO admin_tokens VALUES(?,?)",
                         (token, datetime.datetime.now().isoformat()))
        get_db().commit()
        return jsonify({"token": token})
    return jsonify({"error": "Invalid username or password"}), 401


@app.post("/api/admin/logout")
def admin_logout():
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    get_db().execute("DELETE FROM admin_tokens WHERE token=?", (token,))
    get_db().commit()
    return jsonify({"ok": True})


# ---------------- TOPICS ----------------
@app.get("/api/topics")
def list_topics():
    q = request.args.get("q", "").strip().lower()
    cat = request.args.get("category", "").strip()
    db = get_db()
    rows = db.execute("SELECT * FROM topics").fetchall()
    data = [dict(r) for r in rows]
    if cat:
        data = [t for t in data if t["category"].lower() == cat.lower()]
    if q:
        data = [t for t in data if q in t["topic_name"].lower()
                or q in t["description"].lower() or q in t["category"].lower()]
    return jsonify(data)


@app.get("/api/topics/<topic_id>")
def get_topic(topic_id):
    row = get_db().execute("SELECT * FROM topics WHERE topic_id=?", (topic_id,)).fetchone()
    if not row:
        return jsonify({"error": "Topic not found"}), 404
    return jsonify(dict(row))


@app.post("/api/topics")
@require_admin
def create_topic():
    t = request.get_json(force=True)
    try:
        get_db().execute("INSERT INTO topics VALUES(:topic_id,:topic_name,:category,:description,:content,:bible_reference)", t)
        get_db().commit()
        return jsonify({"ok": True}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Topic ID already exists"}), 400


@app.put("/api/topics/<topic_id>")
@require_admin
def update_topic(topic_id):
    t = request.get_json(force=True)
    get_db().execute("""UPDATE topics SET topic_name=:topic_name, category=:category,
        description=:description, content=:content, bible_reference=:bible_reference
        WHERE topic_id=:topic_id""", {**t, "topic_id": topic_id})
    get_db().commit()
    return jsonify({"ok": True})


@app.delete("/api/topics/<topic_id>")
@require_admin
def delete_topic(topic_id):
    db = get_db()
    db.execute("DELETE FROM topics WHERE topic_id=?", (topic_id,))
    db.execute("DELETE FROM questions WHERE topic_id=?", (topic_id,))
    db.commit()
    return jsonify({"ok": True})


# ---------------- QUESTIONS ----------------
def _qdict(r):
    d = dict(r)
    d["options"] = {"a": d.pop("option_a"), "b": d.pop("option_b"),
                    "c": d.pop("option_c"), "d": d.pop("option_d")}
    return d


@app.get("/api/questions")
def get_questions():
    topic_id = request.args.get("topic_id", "")
    difficulty = request.args.get("difficulty", "")
    count = int(request.args.get("count", 10))
    db = get_db()
    sql = "SELECT * FROM questions WHERE 1=1"
    params = []
    if topic_id:
        sql += " AND topic_id=?"; params.append(topic_id)
    if difficulty:
        sql += " AND difficulty=?"; params.append(difficulty)
    rows = db.execute(sql, params).fetchall()
    rows = random.sample(rows, min(count, len(rows)))
    return jsonify([_qdict(r) for r in rows])


@app.get("/api/questions/all")
@require_admin
def all_questions():
    rows = get_db().execute("SELECT * FROM questions").fetchall()
    return jsonify([_qdict(r) for r in rows])


@app.post("/api/questions")
@require_admin
def create_question():
    q = request.get_json(force=True)
    q = {**q, "option_a": q["options"]["a"], "option_b": q["options"]["b"],
         "option_c": q["options"]["c"], "option_d": q["options"]["d"]}
    q.pop("options", None)
    try:
        get_db().execute("""INSERT INTO questions VALUES(:question_id,:topic_id,:difficulty,
            :question_text,:option_a,:option_b,:option_c,:option_d,
            :correct_answer,:explanation,:bible_reference)""", q)
        get_db().commit()
        return jsonify({"ok": True}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Question ID already exists"}), 400


@app.put("/api/questions/<question_id>")
@require_admin
def update_question(question_id):
    q = request.get_json(force=True)
    q = {**q, "option_a": q["options"]["a"], "option_b": q["options"]["b"],
         "option_c": q["options"]["c"], "option_d": q["options"]["d"],
         "question_id": question_id}
    q.pop("options", None)
    get_db().execute("""UPDATE questions SET topic_id=:topic_id, difficulty=:difficulty,
        question_text=:question_text, option_a=:option_a, option_b=:option_b,
        option_c=:option_c, option_d=:option_d, correct_answer=:correct_answer,
        explanation=:explanation, bible_reference=:bible_reference
        WHERE question_id=:question_id""", q)
    get_db().commit()
    return jsonify({"ok": True})


@app.delete("/api/questions/<question_id>")
@require_admin
def delete_question(question_id):
    get_db().execute("DELETE FROM questions WHERE question_id=?", (question_id,))
    get_db().commit()
    return jsonify({"ok": True})


# ---------------- QUIZ ATTEMPTS ----------------
@app.post("/api/attempts")
def save_attempt():
    a = request.get_json(force=True)
    attempt = {
        "attempt_id": secrets.token_hex(8),
        "player_name": a["player_name"],
        "topic_id": a["topic_id"],
        "difficulty": a["difficulty"],
        "date_time": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
        "total_questions": a["total_questions"],
        "correct_answers": a["correct_answers"],
        "incorrect_answers": a["total_questions"] - a["correct_answers"],
        "score_percentage": round(a["correct_answers"] / a["total_questions"] * 100, 1),
    }
    get_db().execute("""INSERT INTO attempts VALUES(:attempt_id,:player_name,:topic_id,
        :difficulty,:date_time,:total_questions,:correct_answers,
        :incorrect_answers,:score_percentage)""", attempt)
    get_db().commit()
    return jsonify(attempt), 201


@app.get("/api/leaderboard")
def leaderboard():
    rows = get_db().execute("""SELECT player_name, topic_id, difficulty, score_percentage,
        date_time FROM attempts ORDER BY score_percentage DESC, date_time ASC LIMIT 10""").fetchall()
    board = [dict(r) for r in rows]
    sample = [
        {"player_name": "Esther K. (sample)", "topic_id": "faith", "difficulty": "Intermediate", "score_percentage": 96.0, "date_time": "2026-10-02 14:20"},
        {"player_name": "David M. (sample)", "topic_id": "genesis", "difficulty": "Beginner", "score_percentage": 92.0, "date_time": "2026-10-05 09:12"},
        {"player_name": "Ruth A. (sample)", "topic_id": "salvation", "difficulty": "Beginner", "score_percentage": 90.0, "date_time": "2026-10-11 18:45"},
        {"player_name": "Paul T. (sample)", "topic_id": "paul", "difficulty": "Advanced", "score_percentage": 85.0, "date_time": "2026-10-14 20:03"},
        {"player_name": "Mary J. (sample)", "topic_id": "love", "difficulty": "Intermediate", "score_percentage": 80.0, "date_time": "2026-10-18 16:30"},
    ]
    merged = sorted(board + sample, key=lambda x: -x["score_percentage"])[:10]
    return jsonify(merged)


@app.get("/api/attempts")
def attempts():
    player = request.args.get("player", "")
    if player:
        rows = get_db().execute("SELECT * FROM attempts WHERE player_name=? ORDER BY date_time DESC", (player,)).fetchall()
    else:
        rows = get_db().execute("SELECT * FROM attempts ORDER BY date_time DESC").fetchall()
    return jsonify([dict(r) for r in rows])


@app.get("/api/progress")
def progress():
    player = request.args.get("player", "")
    completed = request.args.getlist("completed")  # client-tracked completed topic ids
    db = get_db()
    if player:
        row = db.execute("""SELECT COUNT(*) attempts, SUM(correct_answers) total_correct,
            AVG(score_percentage) avg_score, MAX(score_percentage) best_score
            FROM attempts WHERE player_name=?""", (player,)).fetchone()
        recent = db.execute(
            "SELECT * FROM attempts WHERE player_name=? ORDER BY date_time DESC LIMIT 5",
            (player,)).fetchall()
    else:
        row = db.execute("""SELECT COUNT(*) attempts, SUM(correct_answers) total_correct,
            AVG(score_percentage) avg_score, MAX(score_percentage) best_score
            FROM attempts""").fetchone()
        recent = db.execute(
            "SELECT * FROM attempts ORDER BY date_time DESC LIMIT 5").fetchall()
    return jsonify({
        "topics_completed": len(completed),
        "quizzes_completed": row["attempts"] or 0,
        "total_correct": row["total_correct"] or 0,
        "average_score": round(row["avg_score"] or 0, 1),
        "best_score": row["best_score"] or 0,
        "recent_attempts": [dict(r) for r in recent],
        "bible_version": BIBLE_VERSION,
    })


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "bible_version": BIBLE_VERSION})


@app.get("/")
def root():
    return jsonify({"app": "SCRIPTURA API", "status": "ok"})


# Create tables and seed data on every start (needed for gunicorn on Render)
init_db()

if __name__ == "__main__":
    # Local use: FLASK_DEBUG=1 python app.py  (auto-reload)
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1",
            port=int(os.environ.get("PORT", 5000)))