let questions = [], current = 0, score = 0, answers = [], streak = 0;
const topicSel = document.getElementById("topic"),
      diffSel  = document.getElementById("difficulty"),
      countSel = document.getElementById("count"),
      setupEl  = document.getElementById("quiz-setup"),
      playEl   = document.getElementById("quiz-play"),
      resultEl = document.getElementById("quiz-result");

const NUDGES = [
  "Take a breath and read it slowly.",
  "No rush. Think it through.",
  "Trust what you have studied.",
  "Listen for what the passage says.",
  "Every question is a chance to learn.",
];

async function init() {
  const topics = await api("/topics");
  topicSel.innerHTML = `<option value="">🌍 All Topics (Mixed)</option>` +
    topics.map(t => `<option value="${t.topic_id}">${esc(t.topic_name)}</option>`).join("");
  const pre = new URLSearchParams(location.search).get("topic");
  if (pre) topicSel.value = pre;
}
init();

document.getElementById("start-quiz").onclick = async () => {
  const qs = new URLSearchParams({ difficulty: diffSel.value, count: countSel.value });
  if (topicSel.value) qs.set("topic_id", topicSel.value);
  playEl.innerHTML = `<div class="spinner"></div>`;
  setupEl.style.display = "none";
  resultEl.style.display = "none";
  playEl.style.display = "block";
  try {
    questions = await api("/questions?" + qs);
    if (!questions.length) throw new Error("No questions found for this selection.");
    current = 0; score = 0; answers = []; streak = 0;
    renderQuestion();
  } catch (e) { toast(e.message); resetSetup(); }
};

function resetSetup() {
  playEl.style.display = "none"; resultEl.style.display = "none";
  setupEl.style.display = "block";
}

// a few little lights rising from a correct answer
function motes(el) {
  for (let i = 0; i < 7; i++) {
    const m = document.createElement("span");
    m.className = "mote";
    m.style.left = (10 + Math.random() * 80) + "%";
    m.style.top = "50%";
    m.style.animationDelay = (i * 60) + "ms";
    m.style.setProperty("--dx", (Math.random() * 40 - 20) + "px");
    el.appendChild(m);
    setTimeout(() => m.remove(), 1700);
  }
}

// soft petals drifting down after a good score
function petals() {
  const colors = ["#f3c9a0", "#e9d58a", "#cdd7a6", "#f0b8a8"];
  for (let i = 0; i < 16; i++) {
    const p = document.createElement("span");
    p.className = "petal";
    p.style.left = Math.random() * 100 + "vw";
    p.style.background = colors[i % colors.length];
    p.style.animationDuration = (5 + Math.random() * 3) + "s";
    p.style.animationDelay = (Math.random() * 1.5) + "s";
    p.style.setProperty("--dx", (Math.random() * 120 - 60) + "px");
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 9500);
  }
}

function renderQuestion() {
  const q = questions[current];
  const total = questions.length;
  const stones = questions.map((_, i) => {
    let cls = "";
    if (i < current) cls = answers[i] && answers[i].chosen === answers[i].question.correct_answer ? "good" : "miss";
    else if (i === current) cls = "now";
    return `<span class="stone ${cls}"></span>`;
  }).join("");

  playEl.innerHTML = `
    <div class="stones" aria-hidden="true">${stones}</div>
    <div class="quiz-meta">
      <span>Question ${current + 1} of ${total}</span>
      <span class="badge">${esc(q.difficulty)}</span>
    </div>
    <p class="nudge">${NUDGES[current % NUDGES.length]}</p>
    <div class="card q-card" id="q-card">
      <h3>${esc(q.question_text)}</h3>
      ${["a", "b", "c", "d"].map((l, i) => `
        <button class="option" data-letter="${l}" style="--i:${i}">
          <span class="option-letter">${l.toUpperCase()}</span>${esc(q.options[l])}
        </button>`).join("")}
      <div id="feedback" aria-live="polite"></div>
      <button id="next-btn" class="btn-primary" style="margin-top:1rem" disabled>
        ${current === total - 1 ? "Finish quiz" : "Next question"} →
      </button>
    </div>`;

  let answered = false;
  playEl.querySelectorAll(".option").forEach(btn => {
    btn.onclick = () => {
      if (answered) return;                 // prevent multiple answers
      answered = true;
      const chosen = btn.dataset.letter, correct = q.correct_answer, ok = chosen === correct;
      document.getElementById("q-card").classList.add("locked");
      btn.classList.add(ok ? "correct" : "wrong", "selected");
      playEl.querySelector(`[data-letter="${correct}"]`).classList.add("correct");
      playEl.querySelectorAll(".stone")[current].className = "stone " + (ok ? "good" : "miss");
      answers.push({ question: q, chosen });
      if (ok) {
        score++; streak++; motes(btn);
        if (streak === 3 || streak === 5) toast(streak + " in a row. Beautiful.");
      } else { streak = 0; }
      document.getElementById("next-btn").disabled = false;
      document.getElementById("feedback").innerHTML = `
        <div class="explain">
          <b>${ok ? "🌿 That's right. Well done!" : "🤍 Not quite, and that's okay. The answer is " + correct.toUpperCase() + "."}</b><br>
          ${esc(q.explanation)}<br><span class="ref">📖 ${esc(q.bible_reference)}</span>
        </div>`;
    };
  });

  document.getElementById("next-btn").onclick = () =>
    current === questions.length - 1 ? finish() : (current++, renderQuestion());
}

// keyboard: 1-4 or A-D to answer, Enter for next
document.addEventListener("keydown", e => {
  if (playEl.style.display === "none" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  const letter = { "1": "a", "2": "b", "3": "c", "4": "d" }[k] || ("abcd".includes(k) && k.length === 1 ? k : null);
  if (letter) { const b = playEl.querySelector(`[data-letter="${letter}"]`); if (b) b.click(); return; }
  if (e.key === "Enter") {
    const n = document.getElementById("next-btn");
    if (n && !n.disabled) { e.preventDefault(); n.click(); }
  }
});

async function finish() {
  const total = questions.length, pct = Math.round(score / total * 100);
  const topicName = topicSel.selectedOptions[0]?.textContent || "Mixed Topics";
  let attempt;
  try {
    attempt = await api("/attempts", {
      method: "POST",
      body: JSON.stringify({
        player_name: getPlayer(), topic_id: topicSel.value || "mixed",
        difficulty: diffSel.value, total_questions: total, correct_answers: score,
      }),
    });
  } catch { attempt = { score_percentage: pct, date_time: "now" }; }

  playEl.style.display = "none"; resultEl.style.display = "block";
  const msg = pct >= 90 ? "What a joy. You know the Word well. 🏆"
    : pct >= 70 ? "Beautifully done. Your understanding is growing. 🌿"
    : pct >= 50 ? "A good step forward. Every visit teaches you something. 📖"
    : "You showed up, and that matters. Read the topics again, then try once more. 🤍";

  const C = 2 * Math.PI * 70;
  resultEl.innerHTML = `
    <div class="card" style="text-align:center">
      <h2>🌅 Quiz complete</h2>
      <p class="muted">${esc(getPlayer())}, ${msg}</p>
      <svg class="score-ring" viewBox="0 0 170 170">
        <circle class="ring-bg" cx="85" cy="85" r="70"></circle>
        <circle class="ring-fg" cx="85" cy="85" r="70"
          stroke-dasharray="${C}" stroke-dashoffset="${C}" id="ring"></circle>
        <text x="85" y="95" text-anchor="middle" font-size="30" font-weight="800" fill="#3a2e24">${pct}%</text>
      </svg>
      <div class="grid grid-2" style="text-align:left">
        <div class="card stat-card"><div><div class="stat-num">${total}</div><p class="muted">Total questions</p></div></div>
        <div class="card stat-card"><div><div class="stat-num" style="color:var(--green)">${score}</div><p class="muted">Correct answers</p></div></div>
        <div class="card stat-card"><div><div class="stat-num" style="color:var(--red)">${total - score}</div><p class="muted">To review</p></div></div>
        <div class="card stat-card"><div><div class="stat-num">${attempt.score_percentage}%</div><p class="muted">Final score</p></div></div>
      </div>
      <p class="muted" style="margin-top:1rem">
        Topic: <b>${esc(topicName)}</b> · Difficulty: <b>${esc(diffSel.value)}</b> · ${esc(attempt.date_time)}</p>
      <div style="display:flex;gap:.7rem;justify-content:center;margin-top:1.2rem;flex-wrap:wrap">
        <button class="btn-primary" onclick="resetSetup()">🔄 Try again</button>
        <button class="btn-accent" id="review-btn">🔍 Review answers</button>
        <a href="learn.html"><button class="btn-ghost">Back to topics</button></a>
        <a href="index.html"><button class="btn-ghost">Go home</button></a>
      </div>
    </div>
    <div id="review" style="display:none;margin-top:1.2rem"></div>`;
  requestAnimationFrame(() =>
    document.getElementById("ring").style.strokeDashoffset = C * (1 - pct / 100));
  if (pct >= 70) petals();

  document.getElementById("review-btn").onclick = () => {
    const box = document.getElementById("review");
    box.style.display = box.style.display === "none" ? "block" : "none";
    if (!box.dataset.filled) {
      box.dataset.filled = "1";
      box.innerHTML = `<h3>Answer review</h3>` + answers.map((a, i) => `
        <div class="card" style="margin-top:.8rem;border-left:4px solid ${a.chosen === a.question.correct_answer ? "var(--green)" : "var(--red)"}">
          <b>Q${i + 1}. ${esc(a.question.question_text)}</b><br>
          <span style="color:${a.chosen === a.question.correct_answer ? "var(--green)" : "var(--red)"}">
            Your answer: ${a.chosen.toUpperCase()}. ${esc(a.question.options[a.chosen])}</span><br>
          ${a.chosen !== a.question.correct_answer ? `<span style="color:var(--green)">Correct: ${a.question.correct_answer.toUpperCase()}. ${esc(a.question.options[a.question.correct_answer])}</span><br>` : ""}
          <span class="ref">📖 ${esc(a.question.bible_reference)}</span>
        </div>`).join("");
    }
  };
}