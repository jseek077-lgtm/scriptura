/* ---------- API connection ---------- */
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const API = LOCAL
  ? "http://127.0.0.1:5000/api"
  : "https://scriptura-backend-djcq.onrender.com/api";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      ...options,
      headers: { "Content-Type": "application/json",
                 "Authorization": "Bearer " + (localStorage.getItem("admin_token") || "") },
    });
  } catch {
    const err = new Error("Server unreachable. It may be waking up, so try again in a moment.");
    err.offline = true;
    throw err;
  }
  if (res.status === 401) { localStorage.removeItem("admin_token"); location.href = "login.html"; return; }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.status);
  return res.json().catch(() => ({}));
}
function toast(m, err) {
  const t = $("toast"); t.textContent = m;
  t.className = "toast show" + (err ? " err" : "");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2500);
}
// Select an <option> by value, ignoring letter case (a / A)
function setSelect(el, value) {
  const v = String(value ?? "").toLowerCase();
  const opt = [...el.options].find(o => o.value.toLowerCase() === v);
  if (opt) el.value = opt.value;
}

/* ---------- LOGIN (login.html) ---------- */
if ($("login-form")) {
  $("login-form").onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    $("login-err").textContent = "Signing in… the server can take up to a minute to wake up.";
    if (btn) btn.disabled = true;
    try {
      const res = await fetch(API + "/admin/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: $("login_user").value, password: $("login_pass").value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { localStorage.setItem("admin_token", data.token); location.href = "dashboard.html"; }
      else $("login-err").textContent = data.error || ("Login failed (" + res.status + ")");
    } catch {
      $("login-err").textContent = "Server unreachable. Wait a few seconds and try again.";
    } finally {
      if (btn) btn.disabled = false;
    }
  };
}

/* ---------- DASHBOARD ---------- */
if ($("tabs")) {
  let topics = [], questions = [], attempts = [], charts = {};
  const LEVELS = ["Beginner", "Intermediate", "Advanced"];
  const topicName = id => (topics.find(t => t.topic_id === id) || {}).topic_name || id;
  const dayOf = a => String(a.date_time || "").slice(0, 10);

  /* tabs */
  document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
    document.querySelectorAll(".panel").forEach(x => x.classList.add("hidden"));
    t.classList.add("active");
    $("panel-" + t.dataset.tab).classList.remove("hidden");
    if (t.dataset.tab === "dashboard") renderCharts();
  });
  $("logout").onclick = async () => {
    await api("/admin/logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem("admin_token"); location.href = "login.html";
  };

  /* load everything (retries while a sleeping server wakes up) */
  async function loadAll(attempt = 1) {
    try {
      [topics, questions, attempts] = await Promise.all(
        [api("/topics"), api("/questions/all"), api("/attempts")]);
      fillTopicSelects(); renderTopics(); renderQuestions(); renderAttempts();
      renderStats(); renderCharts();
    } catch (e) {
      if (e.offline && attempt < 6) {
        toast("Server is waking up… retrying (" + attempt + "/5)", true);
        setTimeout(() => loadAll(attempt + 1), 8000);
      } else {
        toast("Failed to load: " + e.message, true);
      }
    }
  }
  function fillTopicSelects() {
    const opts = topics.map(t => `<option value="${esc(t.topic_id)}">${esc(t.topic_name)}</option>`).join("");
    $("q_topic_id").innerHTML = opts;
    const cur = $("q_fTopic").value;
    $("q_fTopic").innerHTML = `<option value="">All topics</option>` + opts;
    $("q_fTopic").value = cur;
  }

  /* ----- topics ----- */
  function renderTopics() {
    const q = $("t_search").value.toLowerCase(), cat = $("t_filter").value;
    const rows = topics.filter(t => (!cat || t.category === cat) &&
      (t.topic_name + t.topic_id + t.bible_reference).toLowerCase().includes(q));
    $("topics-table").innerHTML = rows.map(t => `<tr>
      <td>${esc(t.topic_id)}</td><td>${esc(t.topic_name)}</td>
      <td><span class="badge">${esc(t.category)}</span></td><td>${esc(t.bible_reference)}</td>
      <td><button class="btn btn-sm" onclick="editTopic('${esc(t.topic_id)}')">✏️ Edit</button>
          <button class="btn btn-sm btn-red" onclick="delTopic('${esc(t.topic_id)}')">🗑 Delete</button></td></tr>`).join("")
      || `<tr><td colspan="5" class="empty">No topics found</td></tr>`;
  }
  ["t_search", "t_filter"].forEach(i => $(i).oninput = renderTopics);
  $("t_content").oninput = () => $("t_count").textContent = $("t_content").value.length + " chars";
  $("t_reset").onclick = () => { $("t_id").disabled = false; $("t_count").textContent = "0 chars"; };

  window.delTopic = async id => {
    if (!confirm("Delete topic '" + id + "' and its questions?")) return;
    try { await api("/topics/" + encodeURIComponent(id), { method: "DELETE" }); toast("Topic deleted"); loadAll(); }
    catch (e) { toast(e.message, true); }
  };
  window.editTopic = id => {
    const t = topics.find(x => x.topic_id === id);
    document.querySelector('[data-tab="topics"]').click();
    $("t_id").value = t.topic_id; $("t_id").disabled = true;
    $("t_name").value = t.topic_name; $("t_cat").value = t.category;
    $("t_desc").value = t.description; $("t_content").value = t.content;
    $("t_ref").value = t.bible_reference;
    $("t_count").textContent = (t.content || "").length + " chars";
    $("topic-form").scrollIntoView({ behavior: "smooth" });
  };
  $("topic-form").onsubmit = async e => {
    e.preventDefault();
    const body = { topic_id: $("t_id").value.trim(), topic_name: $("t_name").value, category: $("t_cat").value,
      description: $("t_desc").value, content: $("t_content").value, bible_reference: $("t_ref").value };
    try {
      if ($("t_id").disabled) await api("/topics/" + encodeURIComponent(body.topic_id), { method: "PUT", body: JSON.stringify(body) });
      else await api("/topics", { method: "POST", body: JSON.stringify(body) });
      toast("Topic saved ✔"); e.target.reset(); $("t_id").disabled = false;
      $("t_count").textContent = "0 chars"; loadAll();
    } catch (err) { toast(err.message, true); }
  };

  /* ----- questions ----- */
  function renderQuestions() {
    const q = $("q_search").value.toLowerCase(), tp = $("q_fTopic").value, df = $("q_fDiff").value;
    const rows = questions.filter(x => (!tp || x.topic_id === tp) && (!df || x.difficulty === df) &&
      (x.question_text + x.question_id).toLowerCase().includes(q));
    $("questions-table").innerHTML = rows.map(x => `<tr>
      <td>${esc(x.question_id)}</td><td>${esc(topicName(x.topic_id))}</td>
      <td><span class="badge ${esc(x.difficulty)}">${esc(x.difficulty)}</span></td>
      <td>${esc(x.question_text.slice(0, 60))}${x.question_text.length > 60 ? "…" : ""}</td>
      <td><b>${esc((x.correct_answer || "").toUpperCase())}</b></td>
      <td><button class="btn btn-sm" onclick="editQ('${esc(x.question_id)}')">✏️ Edit</button>
          <button class="btn btn-sm btn-red" onclick="delQ('${esc(x.question_id)}')">🗑 Delete</button></td></tr>`).join("")
      || `<tr><td colspan="6" class="empty">No questions found</td></tr>`;
  }
  ["q_search", "q_fTopic", "q_fDiff"].forEach(i => $(i).oninput = renderQuestions);
  $("q_reset").onclick = () => $("q_id").disabled = false;

  window.delQ = async id => {
    if (!confirm("Delete question " + id + "?")) return;
    try { await api("/questions/" + encodeURIComponent(id), { method: "DELETE" }); toast("Question deleted"); loadAll(); }
    catch (e) { toast(e.message, true); }
  };
  window.editQ = id => {
    const q = questions.find(x => x.question_id === id);
    document.querySelector('[data-tab="questions"]').click();
    $("q_id").value = q.question_id; $("q_id").disabled = true;
    $("q_topic_id").value = q.topic_id; $("q_diff").value = q.difficulty;
    $("q_text").value = q.question_text;
    ["a", "b", "c", "d"].forEach(k => $("q_" + k).value = (q.options || {})[k] ?? "");
    setSelect($("q_correct"), q.correct_answer);
    $("q_expl").value = q.explanation; $("q_ref").value = q.bible_reference;
    $("question-form").scrollIntoView({ behavior: "smooth" });
  };
  $("question-form").onsubmit = async e => {
    e.preventDefault();
    const body = { question_id: $("q_id").value.trim(), topic_id: $("q_topic_id").value,
      difficulty: $("q_diff").value, question_text: $("q_text").value,
      options: { a: $("q_a").value, b: $("q_b").value, c: $("q_c").value, d: $("q_d").value },
      correct_answer: $("q_correct").value, explanation: $("q_expl").value, bible_reference: $("q_ref").value };
    try {
      if ($("q_id").disabled) await api("/questions/" + encodeURIComponent(body.question_id), { method: "PUT", body: JSON.stringify(body) });
      else await api("/questions", { method: "POST", body: JSON.stringify(body) });
      toast("Question saved ✔"); e.target.reset(); $("q_id").disabled = false; loadAll();
    } catch (err) { toast(err.message, true); }
  };

  /* ----- attempts ----- */
  const filteredAttempts = () => {
    const q = $("a_search").value.toLowerCase(), df = $("a_fDiff").value;
    return attempts.filter(a => (!df || a.difficulty === df) && String(a.player_name).toLowerCase().includes(q));
  };
  function renderAttempts() {
    $("attempts-table").innerHTML = filteredAttempts().map(a => `<tr>
      <td>${esc(a.player_name)}</td><td>${esc(topicName(a.topic_id))}</td>
      <td><span class="badge ${esc(a.difficulty)}">${esc(a.difficulty)}</span></td>
      <td>${a.correct_answers}/${a.total_questions}</td><td><b>${a.score_percentage}%</b></td>
      <td>${esc(a.date_time)}</td></tr>`).join("")
      || `<tr><td colspan="6" class="empty">No attempts recorded yet.</td></tr>`;
  }
  ["a_search", "a_fDiff"].forEach(i => $(i).oninput = renderAttempts);
  $("a_export").onclick = () => {
    const lines = [["Player", "Topic", "Difficulty", "Correct", "Total", "Percent", "Date"],
      ...filteredAttempts().map(a => [a.player_name, topicName(a.topic_id), a.difficulty,
        a.correct_answers, a.total_questions, a.score_percentage, a.date_time])];
    const csv = lines.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "scriptura-attempts.csv"; link.click();
  };

  /* ----- dashboard ----- */
  function renderStats() {
    $("s_topics").textContent = topics.length;
    $("s_questions").textContent = questions.length;
    $("s_attempts").textContent = attempts.length;
    const avg = attempts.length
      ? Math.round(attempts.reduce((s, a) => s + Number(a.score_percentage || 0), 0) / attempts.length) : 0;
    $("s_avg").textContent = avg + "%";
  }
  function makeChart(id, type, labels, data, label) {
    if (charts[id]) charts[id].destroy();
    const colors = ["#2dd4bf", "#fbbf24", "#f87171", "#60a5fa", "#a78bfa", "#fb923c", "#34d399"];
    const pie = type === "doughnut";
    charts[id] = new Chart($(id), {
      type,
      data: { labels, datasets: [{ label, data, backgroundColor: pie ? colors : "rgba(45,212,191,.6)",
        borderColor: pie ? "#17212d" : "#2dd4bf", tension: .3, fill: type === "line" }] },
      options: { responsive: true,
        plugins: { legend: { display: pie, labels: { color: "#8fa3b8" } } },
        scales: pie ? {} : {
          x: { ticks: { color: "#8fa3b8" }, grid: { color: "#2a3a4d" } },
          y: { beginAtZero: true, ticks: { color: "#8fa3b8", precision: 0 }, grid: { color: "#2a3a4d" } } } }
    });
  }
  function renderCharts() {
    if (typeof Chart === "undefined") return;
    const perTopic = {};
    attempts.forEach(a => { const n = topicName(a.topic_id); perTopic[n] = (perTopic[n] || 0) + 1; });
    makeChart("c_topics", "bar", Object.keys(perTopic), Object.values(perTopic), "Attempts");

    makeChart("c_diff", "doughnut", LEVELS, LEVELS.map(l => questions.filter(q => q.difficulty === l).length));

    makeChart("c_avg", "bar", LEVELS, LEVELS.map(l => {
      const r = attempts.filter(a => a.difficulty === l);
      return r.length ? Math.round(r.reduce((s, a) => s + Number(a.score_percentage || 0), 0) / r.length) : 0;
    }), "Avg %");

    const byDay = {};
    attempts.forEach(a => { const d = dayOf(a); if (d) byDay[d] = (byDay[d] || 0) + 1; });
    const days = Object.keys(byDay).sort();
    makeChart("c_time", "line", days, days.map(d => byDay[d]), "Attempts");
  }

  loadAll();
}