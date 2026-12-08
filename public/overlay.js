const root=document.querySelector("[data-overlay]");const kind=root?.dataset.overlay;
function render(s){
 if(kind==="league"){document.querySelector("#title").textContent=s.league.title;document.querySelector("#team").textContent=s.league.team;document.querySelector("#opponent").textContent=s.league.opponent;document.querySelector("#points").textContent=s.league.points;document.querySelector("#opoints").textContent=s.league.opponentPoints;}
 if(kind==="diamonds"){const total=Number(s.diamonds.total)||0,goal=Number(s.diamonds.goal)||5000000,pct=Math.min(100,Math.round(total/goal*100)),remaining=Math.max(0,goal-total);document.querySelector("#total").textContent=total.toLocaleString("pt-BR");document.querySelector("#fill").style.width=pct+"%";document.querySelector("#percent").textContent=pct+"%";document.querySelector("#remaining").textContent=remaining?"FALTAM "+remaining.toLocaleString("pt-BR"):"META ALCANÇADA!";}
}
fetch("/api/state").then(r=>r.json()).then(render);const events=new EventSource("/api/events");events.onmessage=e=>render(JSON.parse(e.data));
