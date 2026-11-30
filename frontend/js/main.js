/* Mobile nav + active link */
document.querySelector(".burger")?.addEventListener("click", () =>
  document.querySelector(".nav-links").classList.toggle("open"));

const page = location.pathname.split("/").pop() || "index.html";
document.querySelectorAll(".nav-links a").forEach(a =>
  a.classList.toggle("active", a.getAttribute("href") === page));

/* ---------- HOME DASHBOARD ---------- */
const DAILY = [
  { text: "“Be strong and courageous... for the Lord your God will be with you wherever you go.”", ref: "Joshua 1:9" },
  { text: "“Trust in the Lord with all your heart and lean not on your own understanding.”", ref: "Proverbs 3:5" },
  { text: "“I can do all this through him who gives me strength.”", ref: "Philippians 4:13" },
  { text: "“The Lord is my shepherd, I lack nothing.”", ref: "Psalm 23:1" },
];

async function loadHome() {
  if (!document.getElementById("home-stats")) return;
  try {
    const [topics, progress] = await Promise.all([
      api("/topics"),
      api("/progress?player=" + encodeURIComponent(getPlayer()) +
          getCompleted().map(t => `&completed=${t}`).join("")),
    ]);
    // daily verse
    const d = DAILY[Math.floor(Date.now() / 86400000) % DAILY.length];
    document.getElementById("daily-verse").textContent = d.text;
    document.getElementById("daily-ref").textContent = d.ref;

    // stats
    document.getElementById("stat-topics").textContent = progress.topics_completed;
    document.getElementById("stat-quizzes").textContent = progress.quizzes_completed;
    document.getElementById("stat-avg").textContent = progress.average_score + "%";
    document.getElementById("stat-best").textContent = progress.best_score + "%";
    document.getElementById("home-completion").style.width =
      Math.round(progress.topics_completed / Math.max(topics.length, 1) * 100) + "%";

    // featured + recently studied
    const done = getCompleted();
    const recent = JSON.parse(localStorage.getItem("scriptura_recent") || "[]");
    const featured = topics.slice(0, 3);
    const recents = recent.map(id => topics.find(t => t.topic_id === id)).filter(Boolean).slice(0, 3);

    document.getElementById("featured").innerHTML = featured.map(topicCard).join("") ||
      `<div class="empty">No topics available yet.</div>`;
    document.getElementById("recent").innerHTML = recents.map(topicCard).join("") ||
      `<div class="empty">Topics you open will appear here. Start learning!</div>`;
    document.getElementById("done-count").textContent =
      `${done.length} of ${topics.length} topics completed`;
  } catch (e) {
    document.getElementById("home-stats").innerHTML =
      `<div class="empty">⚠️ Cannot reach the SCRIPTURA server. Start it with <b>python app.py</b> in the backend folder.</div>`;
  }
}

function topicCard(t) {
  return `<a class="card" href="learn.html?topic=${t.topic_id}">
    <span class="badge">${esc(t.category)}</span>
    <h3>${esc(t.topic_name)}</h3>
    <p>${esc(t.description)}</p>
    <p class="ref">📖 ${esc(t.bible_reference)}</p></a>`;
}

loadHome();