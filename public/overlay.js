const root=document.querySelector("[data-overlay]");const kind=root?.dataset.overlay;
function fmt(n){return Number(n||0).toLocaleString("pt-BR")}
function render(s){
 if(kind==="league"){
  const l=s.league||{};
  const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value};
  set("division",l.division||"D2");
  set("diamonds-left",Number.isFinite(Number(l.diamondsToFragment))&&l.diamondsToFragment!==null?fmt(l.diamondsToFragment):"—");
  set("fragments-left",l.fragmentsRemaining??"—");
  set("league-status",l.statusLabel||"RUMO À PRÓXIMA LIGA");
  set("fragment-hint",l.diamondsToFragment==null?"Aguardando atualização dos dados":"para conquistar +1 fragmento");
  updateCountdown(l.rankRefreshAt);
 }
 if(kind==="diamonds"){const total=Number(s.diamonds.total)||0,goal=Number(s.diamonds.goal)||5000000,pct=Math.min(100,Math.round(total/goal*100)),remaining=Math.max(0,goal-total);document.querySelector("#total").textContent=fmt(total);document.querySelector("#fill").style.width=pct+"%";document.querySelector("#percent").textContent=pct+"%";document.querySelector("#remaining").textContent=remaining?"FALTAM "+fmt(remaining):"META ALCANÇADA!";}
}
function updateCountdown(target){
 const el=document.getElementById("countdown"),label=document.getElementById("countdown-label");if(!el||!label)return;
 const end=target?new Date(target).getTime():NaN;
 if(!Number.isFinite(end)){el.textContent="--:--:--";label.textContent="horário não configurado";return;}
 const ms=Math.max(0,end-Date.now()),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),sec=Math.floor(ms%60000/1000);
 el.textContent=[h,m,sec].map(v=>String(v).padStart(2,"0")).join(":");label.textContent=ms===0?"aguardando novo ranking":"tempo restante";
}
let currentState=null;function tick(){if(kind==="league"&&currentState)updateCountdown(currentState.league?.rankRefreshAt)}
fetch("/api/state").then(r=>r.json()).then(s=>{currentState=s;render(s)});const events=new EventSource("/api/events");events.onmessage=e=>{currentState=JSON.parse(e.data);render(currentState)};setInterval(tick,1000);
