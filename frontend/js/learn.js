const params = new URLSearchParams(location.search);
const topicId = params.get("topic");

async function loadLearn() {
  const wrap = document.getElementById("learn-content");
  if (topicId) {
    // ---- TOPIC DETAIL ----
    try {
      const t = await api("/topics/" + topicId);
      const done = getCompleted().includes(t.topic_id);
      // track recents
      const rec = JSON.parse(localStorage.getItem("scriptura_recent") || "[]")
        .filter(x => x !== t.topic_id);
      rec.unshift(t.topic_id);
      localStorage.setItem("scriptura_recent", JSON.stringify(rec.slice(0, 6)));
      document.title = t.topic_name + " — SCRIPTURA";
      wrap.innerHTML = `
        <a href="learn.html" class="muted">← Back to topics</a>
        <div class="card" style="margin-top:1rem">
          <span class="badge">${esc(t.category)}</span>
          <h1 style="margin:.6rem 0">${esc(t.topic_name)}</h1>
          <p class="muted">${esc(t.description)}</p>
          <hr style="border:none;border-top:1px solid var(--border);margin:1.2rem 0">
          <p style="font-size:1.05rem">${esc(t.content)}</p>
          <p class="ref">📖 Bible Reference: ${esc(t.bible_reference)} (NIV)</p>
          <div style="display:flex;gap:.7rem;margin-top:1.4rem;flex-wrap:wrap">
            <button id="btn-done" class="${done ? "btn-accent" : "btn-primary"}">
              ${done ? "✓ Completed" : "Mark as Completed"}</button>
            <a href="quiz.html?topic=${t.topic_id}"><button class="btn-accent">✍️ Quiz on this topic</button></a>
          </div>
        </div>`;
      document.getElementById("btn-done").onclick = () => {
        if (getCompleted().includes(t.topic_id)) { unmarkCompleted(t.topic_id); }
        else { markCompleted(t.topic_id); toast("Topic marked as completed 🎉"); }
        loadLearn();
      };
    } catch (e) {
      wrap.innerHTML = `<div class="empty">Topic not found. <a href="learn.html">Browse all topics</a>.</div>`;
    }
  } else {
    // ---- TOPIC LIST + SEARCH ----
    const cat = params.get("category") || "";
    document.getElementById("browse-head").textContent =
      cat ? cat + " of the Bible" : "All Bible Topics";
    document.getElementById("search-wrap").style.display = "flex";
    const q = (document.getElementById("search").value || "").trim();
    try {
      const topics = await api("/topics" + (cat ? `?category=${cat}` : ""));
      const filtered = q ? topics.filter(t =>
        t.topic_name.toLowerCase().includes(q.toLowerCase()) ||
        t.description.toLowerCase().includes(q.toLowerCase())) : topics;
      const done = getCompleted();
      document.getElementById("topic-count").textContent =
        `${filtered.length} topic${filtered.length === 1 ? "" : "s"}`;
      document.getElementById("topic-grid").innerHTML = filtered.map(t => `
        <a class="card" href="learn.html?topic=${t.topic_id}">
          <div style="display:flex;justify-content:space-between;align-items:start">
            <span class="badge">${esc(t.category)}</span>
            ${done.includes(t.topic_id) ? '<span class="badge" style="background:rgba(34,197,94,.15);color:var(--green)">✓ Done</span>' : ""}
          </div>
          <h3>${esc(t.topic_name)}</h3>
          <p>${esc(t.description)}</p>
          <p class="ref">📖 ${esc(t.bible_reference)}</p></a>`).join("") ||
        `<div class="empty">No topics match “${esc(q)}”. Try another search.</div>`;
    } catch (e) {
      document.getElementById("topic-grid").innerHTML =
        `<div class="empty">⚠️ Cannot reach the SCRIPTURA server. Is <b>python app.py</b> running?</div>`;
    }
  }
}
document.getElementById("search")?.addEventListener("input", loadLearn);
loadLearn();