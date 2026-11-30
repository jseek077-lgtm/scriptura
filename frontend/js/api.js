/* ---------- API connection ---------- */
const LOCAL_HOSTS = ["localhost", "127.0.0.1"];
const API = LOCAL_HOSTS.includes(location.hostname)
  ? "http://127.0.0.1:5000/api"
  : "https://scriptura-backend-djcq.onrender.com/api";

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Request failed (${res.status})`);
  }
  return res.json();
}

/* ---------- player helpers ---------- */
function getPlayer() {
  let name = localStorage.getItem("scriptura_player");
  if (!name) {
    name = prompt("Welcome to SCRIPTURA! Enter your display name:")?.trim();
    if (!name) name = "Guest Learner";
    localStorage.setItem("scriptura_player", name);
  }
  return name;
}
function setPlayer(name) { localStorage.setItem("scriptura_player", name); }

/* ---------- completed topics (local progress) ---------- */
function getCompleted() { return JSON.parse(localStorage.getItem("scriptura_completed") || "[]"); }
function markCompleted(id) {
  const list = getCompleted();
  if (!list.includes(id)) {
    list.push(id);
    localStorage.setItem("scriptura_completed", JSON.stringify(list));
  }
}
function unmarkCompleted(id) {
  localStorage.setItem("scriptura_completed",
    JSON.stringify(getCompleted().filter(x => x !== id)));
}

function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2600);
}

const esc = s => String(s ?? "").replace(/[&<>"]/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));