async function loadBoard() {
  const body = document.getElementById("board-body");
  try {
    const rows = await api("/leaderboard");
    body.innerHTML = rows.length ? rows.map((r, i) => `
      <tr class="rank-${i + 1}">
        <td>${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}</td>
        <td>${esc(r.player_name)}</td>
        <td>${esc(r.topic_id)}</td>
        <td>${esc(r.difficulty)}</td>
        <td><b>${r.score_percentage}%</b></td>
        <td>${esc(r.date_time)}</td>
      </tr>`).join("")
      : `<tr><td colspan="6" style="text-align:center;color:var(--muted)">No scores yet — be the first!</td></tr>`;
  } catch {
    body.innerHTML = `<tr><td colspan="6" style="text-align:center">⚠️ Server unreachable.</td></tr>`;
  }
}
loadBoard();