const base = location.origin;
document.querySelectorAll("[data-copy]").forEach(btn => btn.addEventListener("click", async () => {
  const url = base + btn.dataset.copy;
  try { await navigator.clipboard.writeText(url); btn.textContent = "Link copiado!"; }
  catch { window.prompt("Copie o link:", url); }
  setTimeout(() => btn.textContent = "Copiar link", 1800);
}));
function applyState(s) {
  const total = Number(s.diamonds.total) || 0, goal = Number(s.diamonds.goal) || 5000000;
  const pct = Math.min(100, Math.round(total / goal * 100));
  const remaining = Math.max(0, goal - total);
  document.querySelector("#lp").textContent=s.league.points;
  document.querySelector("#op").textContent=s.league.opponentPoints;
  document.querySelector("#dp").textContent=total.toLocaleString("pt-BR");
  document.querySelector("#goal-label").textContent=goal.toLocaleString("pt-BR");
  document.querySelector("#remaining").textContent=remaining.toLocaleString("pt-BR");
  document.querySelector("#percent").textContent=pct+"%";
  document.querySelector("#goal-percent").textContent=pct+"%";
  document.querySelector("#goal-fill").style.width=pct+"%";
  document.querySelector("#preview-dp").textContent=total.toLocaleString("pt-BR");
  document.querySelector("#preview-remaining").textContent=remaining ? "FALTAM "+remaining.toLocaleString("pt-BR")+" PARA 5 MILHÕES" : "META DA PLAQUINHA ALCANÇADA!";
  document.querySelector("#preview-fill").style.width=pct+"%";
}
async function refresh(){try{applyState(await (await fetch("/api/state")).json())}catch{}}
refresh();const stream=new EventSource("/api/events");stream.onmessage=e=>applyState(JSON.parse(e.data));
