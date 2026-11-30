async function loadProgress() {
  const wrap = document.getElementById("progress-wrap");
  const done = getCompleted();
  let p, topics;

  // 1. Fetch data. Only a real connection failure says "server unreachable".
  try {
    [p, topics] = await Promise.all([
      api("/progress?player=" + encodeURIComponent(getPlayer()) +
          done.map(t => `&completed=${encodeURIComponent(t)}`).join("")),
      api("/topics"),
    ]);
  } catch (e) {
    console.error("Progress fetch failed:", e);
    const offline = e instanceof TypeError;   // fetch() throws TypeError when it cannot connect
    const msg = offline
      ? "⚠️ Server unreachable. Start the backend (python app.py)."
      : `⚠️ Could not load progress: ${esc(e.message)}`;
    if (wrap) wrap.innerHTML = `<div class="empty">${msg}</div>`;
    return;
  }

  // 2. Render. Each step is safe if an element is missing.
  try {
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.textContent = v;
      else console.warn(`progress.html is missing element #${id}`);
    };
    set("p-topics", p.topics_completed);
    set("p-quizzes", p.quizzes_completed);
    set("p-correct", p.total_correct);
    set("p-avg", p.average_score + "%");
    set("p-best", p.best_score + "%");

    const pct = Math.round(p.topics_completed / Math.max(topics.length, 1) * 100);
    const bar = document.getElementById("p-bar");
    if (bar) bar.style.width = pct + "%";
    set("p-bar-label", pct + "% of all topics completed");

    // per-category bars
    const cats = ["Books", "People", "Events", "Teachings", "Places"];
    const catBars = document.getElementById("cat-bars");
    if (catBars) {
      catBars.innerHTML = cats.map(c => {
        const total = topics.filter(t => t.category === c).length || 1;
        const n = topics.filter(t => t.category === c && done.includes(t.topic_id)).length;
        return `<div style="margin-bottom:1rem">
          <div style="display:flex;justify-content:space-between">
            <b>${c}</b><span class="muted">${n}/${total}</span></div>
          <div class="progressbar"><div style="width:${Math.round(n / total * 100)}%"></div></div></div>`;
      }).join("");
    }

    // recent attempts
    const recent = document.getElementById("p-recent");
    if (recent) {
      recent.innerHTML = p.recent_attempts.length
        ? p.recent_attempts.map(a => `<tr><td>${esc(a.player_name)}</td><td>${esc(a.topic_id)}</td>
            <td>${a.correct_answers}/${a.total_questions}</td><td><b>${a.score_percentage}%</b></td>
            <td>${esc(a.date_time)}</td></tr>`).join("")
        : `<tr><td colspan="5" style="text-align:center;color:var(--muted)">No quiz attempts yet.</td></tr>`;
    }

    // completed topics list
    const doneList = document.getElementById("p-done-list");
    if (doneList) {
      doneList.innerHTML = done.length
        ? done.map(id => {
            const t = topics.find(x => x.topic_id === id);
            return t
              ? `<a class="card" href="learn.html?topic=${encodeURIComponent(t.topic_id)}">
                   <span class="badge">${esc(t.category)}</span><h3>${esc(t.topic_name)}</h3></a>`
              : "";
          }).join("")
        : `<div class="empty">No topics completed yet. Open a topic and press "Mark as Completed".</div>`;
    }
  } catch (e) {
    console.error("Progress render failed:", e);
    if (wrap) wrap.innerHTML = `<div class="empty">⚠️ Page error: ${esc(e.message)}</div>`;
  }
}

loadProgress();