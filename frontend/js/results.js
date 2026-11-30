async function loadResults() {
  const player = getPlayer();
  document.getElementById("player-name").textContent = player;
  try {
    const attempts = await api("/attempts?player=" + encodeURIComponent(player));
    document.getElementById("results-body").innerHTML = attempts.length
      ? attempts.map(a => `
        <tr>
          <td>${esc(a.date_time)}</td>
          <td>${esc(a.topic_id)}</td>
          <td>${esc(a.difficulty)}</td>
          <td>${a.correct_answers}/${a.total_questions}</td>
          <td><b>${a.score_percentage}%</b></td>
        </tr>`).join("")
      : `<tr><td colspan="5" style="text-align:center;color:var(--muted)">
           No attempts yet — <a href="quiz.html">take your first quiz!</a></td></tr>`;
  } catch {
    document.getElementById("results-body").innerHTML =
      `<tr><td colspan="5" style="text-align:center">⚠️ Server unreachable. Start the backend first.</td></tr>`;
  }
}
document.getElementById("change-name")?.addEventListener("click", () => {
  const n = prompt("Enter a new display name:", getPlayer())?.trim();
  if (n) { setPlayer(n); loadResults(); toast("Name updated"); }
});
loadResults();