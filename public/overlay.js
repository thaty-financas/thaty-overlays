const root=document.querySelector("[data-overlay]");
const kind=root?.dataset.overlay;
function render(s){
 if(kind==="league"){document.querySelector("#title").textContent=s.league.title;document.querySelector("#team").textContent=s.league.team;document.querySelector("#opponent").textContent=s.league.opponent;document.querySelector("#points").textContent=s.league.points;document.querySelector("#opoints").textContent=s.league.opponentPoints;}
 if(kind==="diamonds"){document.querySelector("#total").textContent=Number(s.diamonds.total).toLocaleString("pt-BR");}
}
fetch("/api/state").then(r=>r.json()).then(render);
const events=new EventSource("/api/events");events.onmessage=e=>render(JSON.parse(e.data));
