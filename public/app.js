const base = location.origin;
document.querySelectorAll("[data-copy]").forEach(btn => btn.addEventListener("click", async () => {
  const url = base + btn.dataset.copy;
  try { await navigator.clipboard.writeText(url); btn.textContent = "Link copiado!"; }
  catch { window.prompt("Copie o link:", url); }
  setTimeout(() => btn.textContent = "Copiar link", 1800);
}));
async function refresh(){
 try { const s=await (await fetch("/api/state")).json(); document.querySelector("#lp").textContent=s.league.points; document.querySelector("#op").textContent=s.league.opponentPoints; document.querySelector("#dp").textContent=Number(s.diamonds.total).toLocaleString("pt-BR"); } catch {}
}
refresh(); const stream=new EventSource("/api/events"); stream.onmessage=refresh;
