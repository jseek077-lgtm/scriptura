import os
import hmac
import secrets
import datetime
import random
from functools import wraps

import psycopg2
import psycopg2.extras
from flask import Flask, request, jsonify, g
from flask_cors import CORS
from data import TOPICS, QUESTIONS

DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set. Add your Neon connection string as an environment variable.")

ADMIN_USER = os.environ.get("ADMIN_USER", "NJOKI")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "scripture")   # set ADMIN_PASS in Render
BIBLE_VERSION = "New International Version (NIV)"

app = Flask(__name__)
CORS(app)


# ---------------- DATABASE (Neon / Postgres) ----------------
def connect():
    return psycopg2.connect(
        DATABASE_URL,
        cursor_factory=psycopg2.extras.RealDictCursor,")
        connect_timeout=15,
    )


def get_db():
    if "db" not in g:
        g.db = connect()
    return g.db


@app.teardown_appcontext
def close_db(exc):
    db = g.pop("db", None)
    if db is not None:
        if exc is not None:
            db.rollback()
        db.close()


def query(sql, params=None):
    with get_db().cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchall()


def query_one(sql, params=None):
    with get_db().cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchone()


def execute(sql, params=None):
    with get_db().cursor() as cur:
        cur.execute(sql, params)


def init_db():
    db = connect()
    try:
        with db.cursor() as cur:
            # lock so several workers starting together do not race
            cur.execute("SELECT pg_advisory_xact_lock(727401)")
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
                correct_answers INTEGER, incorrect_answers INTEGER,
                score_percentage DOUBLE PRECISION)""")
            cur.execute("""CREATE TABLE IF NOT EXISTS admin_tokens(
                token TEXT PRIMARY KEY, created TEXT)""")

            # seed if empty
            cur.execute("SELECT COUNT(*) AS c FROM topics")
            if cur.fetchone()["c"] == 0:
                for t in TOPICS:
                    cur.execute("""INSERT INTO topics
                        (topic_id, topic_name, category, description, content, bible_reference)
                        VALUES (%(topic_id)s, %(topic_name)s, %(category)s, %(description)s,
                                %(content)s, %(bible_reference)s)
                        ON CONFLICT DO NOTHING""", t)
                for q in QUESTIONS:
                    cur.execute("""INSERT INTO questions
                        (question_id, topic_id, difficulty, question_text, option_a, option_b,
                         option_c, option_d, correct_answer, explanation, bible_reference)
                        VALUES (%(question_id)s, %(topic_id)s, %(difficulty)s, %(question_text)s,
                                %(option_a)s, %(option_b)s, %(option_c)s, %(option_d)s,
                                %(correct_answer)s, %(explanation)s, %(bible_reference)s)
                        ON CONFLICT DO NOTHING""", q)
        db.commit()
    finally:
        db.close()


# ---------------- AUTH ----------------
def require_admin(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization", "").replace("Bearer ", "")
        row = query_one("SELECT token FROM admin_tokens WHERE token=%s", (token,))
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
        execute("INSERT INTO admin_tokens (token, created) VALUES (%s, %s)",
                (token, datetime.datetime.now().isoformat()))
        get_db().commit()
        return jsonify({"token": token})
    return jsonify({"error": "Invalid username or password"}), 401


@app.post("/api/admin/logout")
def admin_logout():
    token = request.headers.get("Authorization", "").replace("Bearer ", "")
    execute("DELETE FROM admin_tokens WHERE token=%s", (token,))
    get_db().commit()
    return jsonify({"ok": True})


# ---------------- TOPICS ----------------
@app.get("/api/topics")
def list_topics():
    q = request.args.get("q", "").strip().lower()
    cat = request.args.get("category", "").strip()
    data = [dict(r) for r in query("SELECT * FROM topics")]
    if cat:
        data = [t for t in data if t["category"].lower() == cat.lower()]
    if q:
        data = [t for t in data if q in t["topic_name"].lower()
                or q in t["description"].lower() or q in t["category"].lower()]
    return jsonify(data)


@app.get("/api/topics/<topic_id>")
def get_topic(topic_id):
    row = query_one("SELECT * FROM topics WHERE topic_id=%s", (topic_id,))
    if not row:
        return jsonify({"error": "Topic not found"}), 404
    return jsonify(dict(row))


@app.post("/api/topics")
@require_admin
def create_topic():
    t = request.get_json(force=True)
    try:
        execute("""INSERT INTO topics
            (topic_id, topic_name, category, description, content, bible_reference)
            VALUES (%(topic_id)s, %(topic_name)s, %(category)s, %(description)s,
                    %(content)s, %(bible_reference)s)""", t)
        get_db().commit()
        return jsonify({"ok": True}), 201
    except psycopg2.IntegrityError:
        get_db().rollback()
        return jsonify({"error": "Topic ID already exists"}), 400


@app.put("/api/topics/<topic_id>")
@require_admin
def update_topic(topic_id):
    t = request.get_json(force=True)
    execute("""UPDATE topics SET topic_name=%(topic_name)s, category=%(category)s,
        description=%(description)s, content=%(content)s, bible_reference=%(bible_reference)s
        WHERE topic_id=%(topic_id)s""", {**t, "topic_id": topic_id})
    get_db().commit()
    return jsonify({"ok": True})


@app.delete("/api/topics/<topic_id>")
@require_admin
def delete_topic(topic_id):
    execute("DELETE FROM topics WHERE topic_id=%s", (topic_id,))
    execute("DELETE FROM questions WHERE topic_id=%s", (topic_id,))
    get_db().commit()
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
    sql = "SELECT * FROM questions WHERE 1=1"
    params = []
    if topic_id:
        sql += " AND topic_id=%s"; params.append(topic_id)
    if difficulty:
        sql += " AND difficulty=%s"; params.append(difficulty)
    rows = query(sql, params)
    rows = random.sample(rows, min(count, len(rows)))
    return jsonify([_qdict(r) for r in rows])


@app.get("/api/questions/all")
@require_admin
def all_questions():
    return jsonify([_qdict(r) for r in query("SELECT * FROM questions")])


@app.post("/api/questions")
@require_admin
def create_question():
    q = request.get_json(force=True)
    q = {**q, "option_a": q["options"]["a"], "option_b": q["options"]["b"],
         "option_c": q["options"]["c"], "option_d": q["options"]["d"]}
    q.pop("options", None)
    try:
        execute("""INSERT INTO questions
            (question_id, topic_id, difficulty, question_text, option_a, option_b,
             option_c, option_d, correct_answer, explanation, bible_reference)
            VALUES (%(question_id)s, %(topic_id)s, %(difficulty)s, %(question_text)s,
                    %(option_a)s, %(option_b)s, %(option_c)s, %(option_d)s,
                    %(correct_answer)s, %(explanation)s, %(bible_reference)s)""", q)
        get_db().commit()
        return jsonify({"ok": True}), 201
    except psycopg2.IntegrityError:
        get_db().rollback()
        return jsonify({"error": "Question ID already exists"}), 400


@app.put("/api/questions/<question_id>")
@require_admin
def update_question(question_id):
    q = request.get_json(force=True)
    q = {**q, "option_a": q["options"]["a"], "option_b": q["options"]["b"],
         "option_c": q["options"]["c"], "option_d": q["options"]["d"],
         "question_id": question_id}
    q.pop("options", None)
    execute("""UPDATE questions SET topic_id=%(topic_id)s, difficulty=%(difficulty)s,
        question_text=%(question_text)s, option_a=%(option_a)s, option_b=%(option_b)s,
        option_c=%(option_c)s, option_d=%(option_d)s, correct_answer=%(correct_answer)s,
        explanation=%(explanation)s, bible_reference=%(bible_reference)s
        WHERE question_id=%(question_id)s""", q)
    get_db().commit()
    return jsonify({"ok": True})


@app.delete("/api/questions/<question_id>")
@require_admin
def delete_question(question_id):
    execute("DELETE FROM questions WHERE question_id=%s", (question_id,))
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
    execute("""INSERT INTO attempts
        (attempt_id, player_name, topic_id, difficulty, date_time, total_questions,
         correct_answers, incorrect_answers, score_percentage)
        VALUES (%(attempt_id)s, %(player_name)s, %(topic_id)s, %(difficulty)s, %(date_time)s,
                %(total_questions)s, %(correct_answers)s, %(incorrect_answers)s,
                %(score_percentage)s)""", attempt)
    get_db().commit()
    return jsonify(attempt), 201


@app.get("/api/leaderboard")
def leaderboard():
    rows = query("""SELECT player_name, topic_id, difficulty, score_percentage, date_time
        FROM attempts ORDER BY score_percentage DESC, date_time ASC LIMIT 10""")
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
        rows = query("SELECT * FROM attempts WHERE player_name=%s ORDER BY date_time DESC", (player,))
    else:
        rows = query("SELECT * FROM attempts ORDER BY date_time DESC")
    return jsonify([dict(r) for r in rows])


@app.get("/api/progress")
def progress():
    player = request.args.get("player", "")
    completed = request.args.getlist("completed")  # client-tracked completed topic ids
    if player:
        row = query_one("""SELECT COUNT(*) AS n_attempts, SUM(correct_answers) AS total_correct,
            AVG(score_percentage) AS avg_score, MAX(score_percentage) AS best_score
            FROM attempts WHERE player_name=%s""", (player,))
        recent = query(
            "SELECT * FROM attempts WHERE player_name=%s ORDER BY date_time DESC LIMIT 5", (player,))
    else:
        row = query_one("""SELECT COUNT(*) AS n_attempts, SUM(correct_answers) AS total_correct,
            AVG(score_percentage) AS avg_score, MAX(score_percentage) AS best_score
            FROM attempts""")
        recent = query("SELECT * FROM attempts ORDER BY date_time DESC LIMIT 5")
    return jsonify({
        "topics_completed": len(completed),
        "quizzes_completed": int(row["n_attempts"] or 0),
        "total_correct": int(row["total_correct"] or 0),
        "average_score": round(float(row["avg_score"] or 0), 1),
        "best_score": float(row["best_score"] or 0),
        "recent_attempts": [dict(r) for r in recent],
        "bible_version": BIBLE_VERSION,
    })


@app.get("/api/health")
def health():
    try:
        query_one("SELECT 1 AS ok")
    except Exception:
        return jsonify({"status": "error", "error": "database unreachable"}), 503
    return jsonify({"status": "ok", "database": "ok", "bible_version": BIBLE_VERSION})


@app.get("/")
def root():
    return jsonify({"app": "SCRIPTURA API", "status": "ok"})


# Create tables and seed data on every start (safe to repeat)
init_db()

if __name__ == "__main__":
    # Local use: FLASK_DEBUG=1 python app.py  (auto-reload)
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1",
            port=int(os.environ.get("PORT", 5000)))