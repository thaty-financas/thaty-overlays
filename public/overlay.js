const params=new URLSearchParams(location.search);const testMode=params.get("test")==="1";const previewMode=params.get("preview")==="1";if(previewMode)document.documentElement.classList.add("dashboard-preview");
const root=document.querySelector("[data-overlay]");const kind=root?.dataset.overlay;
function fmt(n){return Number(n||0).toLocaleString("pt-BR")}
function render(s){
 if(kind==="league"){window.leagueOverlayState=s.league||{}}
 if(kind==="diamonds"){const data=s.diamonds||{},total=Number(data.total)||0,goal=Number(data.goal)||5000000,pct=Math.min(100,Math.round(total/goal*100)),remaining=Math.max(0,goal-total);document.querySelector("#total").textContent=fmt(total);document.querySelector("#fill").style.width=pct+"%";document.querySelector("#percent").textContent=pct+"%";document.querySelector("#remaining").textContent=remaining?"FALTAM "+fmt(remaining):"META ALCANÇADA!";}
 if(kind==="daily"){const d=s.dailyGoal||{},total=Math.max(0,Number(d.total)||0),target=Math.max(1,Number(d.target)||100000),pct=Math.min(100,Math.round(total/target*100));const totalEl=document.querySelector("#daily-total"),targetEl=document.querySelector("#daily-target-label"),percentEl=document.querySelector("#daily-percent"),fill=document.querySelector("#daily-fill");if(totalEl)totalEl.textContent=fmt(total);if(targetEl)targetEl.textContent=fmt(target);if(percentEl)percentEl.textContent=pct+"%";if(fill)fill.style.width=pct+"%";}
}
let currentState=null;
const demoState={league:{division:'D2',diamondsToFragment:12500,fragmentsRemaining:2,rankRefreshAt:new Date(Date.now()+3600000).toISOString(),statusLabel:'RUMO À PRÓXIMA LIGA'},diamonds:{total:3700000,goal:5000000},dailyGoal:{total:3250,target:5000},supporters:{top:[{rank:1,name:'Maria Silva'},{rank:2,name:'João Pedro'},{rank:3,name:'Ana Clara'}]},likes:{top:[{rank:1,name:'Maria Silva',likes:12500},{rank:2,name:'João Pedro',likes:8700},{rank:3,name:'Ana Clara',likes:6200}]}};
function getMessages(){
 const l=currentState?.league||{},division=l.division||"—",fragments=l.fragmentsRemaining==null?null:Number(l.fragmentsRemaining),toFirst=l.diamondsToFirstPlace==null?null:Number(l.diamondsToFirstPlace),ranking=l.ranking??null,target=l.rankRefreshAt?new Date(l.rankRefreshAt).getTime():NaN,remaining=Number.isFinite(target)?Math.max(0,target-Date.now()):null;
 const time=remaining===null?null:[Math.floor(remaining/3600000),Math.floor(remaining%3600000/60000),Math.floor(remaining%60000/1000)].map(v=>String(v).padStart(2,"0")).join(":");
 return [
  {label:"MINHA LIGA",message:"Você está na Liga "+division},
  {label:"PRÓXIMO NÍVEL",message:fragments===null?"Aguardando dados dos fragmentos":fragments+" fragmento"+(fragments===1?"":"s")+" para chegar à próxima liga"},
  {label:"MINHA CLASSIFICAÇÃO",message:ranking===null?"Aguardando classificação":ranking==="99+"?"Posição atual: 99+":"Você está em "+ranking+"º lugar"},
  {label:"RUMO AO 1º LUGAR",message:toFirst===null?"Aguardando dados do ranking":"Mais "+fmt(toFirst)+" diamantes para alcançar o 1º lugar"},
  {label:"ATUALIZAÇÃO DO RANKING",message:time===null?"Aguardando horário do ranking":"Atualiza em "+time}
 ];
}
let messageIndex=0,activeLeagueIndex=-1,supporterIndex=0;
function rotate(content,label,message,item){
 if(!content||!label||!message)return;
 content.classList.add("is-changing");
 setTimeout(()=>{label.textContent=item.label;message.textContent=item.message;content.classList.remove("is-changing")},550);
}
function showLeagueMessage(){const content=document.getElementById("pill-content"),label=document.getElementById("pill-label"),message=document.getElementById("pill-message");if(!content||!label||!message)return;const items=getMessages();activeLeagueIndex=messageIndex%items.length;const item=items[activeLeagueIndex];rotate(content,label,message,item);messageIndex=(messageIndex+1)%items.length;}
function updateVisibleCountdown(){if(kind!=="league"||activeLeagueIndex!==3)return;const message=document.getElementById("pill-message");if(!message)return;const l=currentState?.league||{},target=l.rankRefreshAt?new Date(l.rankRefreshAt).getTime():NaN;if(Number.isFinite(target)){const ms=Math.max(0,target-Date.now()),time=[Math.floor(ms/3600000),Math.floor(ms%3600000/60000),Math.floor(ms%60000/1000)].map(v=>String(v).padStart(2,"0")).join(":");message.textContent="Atualiza em "+time;}}
function getSupporterMessages(){const top=currentState?.supporters?.top||[];const items=[1,2,3].map(rank=>{const supporter=top.find(item=>Number(item.rank)===rank)||top[rank-1];return{label:"🏆 TOP 3 APOIADORES",message:supporter?.name?"TOP "+rank+" · "+supporter.name:"TOP "+rank+" · Aguardando apoiador"};});items.push({label:"💜 NOSSA GRATIDÃO",message:"Muito obrigada por todo carinho!"});return items;}
function showSupporterMessage(){const content=document.getElementById("supporters-content"),label=document.getElementById("supporters-label"),message=document.getElementById("supporters-message");if(!content||!label||!message)return;const items=getSupporterMessages(),item=items[supporterIndex%items.length];rotate(content,label,message,item);supporterIndex=(supporterIndex+1)%items.length;}

function getLikeMessages(){const top=currentState?.likes?.top||[];const items=[1,2,3].map(rank=>{const person=top.find(item=>Number(item.rank)===rank)||top[rank-1];const count=Number(person?.likes)||0;return{label:"👍 TOP 3 CURTIDAS",message:person?.name?"TOP "+rank+" · "+person.name+(count?" · "+fmt(count)+" curtidas":""):"TOP "+rank+" · Aguardando participante"};});items.push({label:"💜 NOSSA GRATIDÃO",message:"Obrigada por cada curtida!"});return items;}
let likeIndex=0;
function showLikeMessage(){const content=document.getElementById("likes-content"),label=document.getElementById("likes-label"),message=document.getElementById("likes-message");if(!content||!label||!message)return;const items=getLikeMessages(),item=items[likeIndex%items.length];rotate(content,label,message,item);likeIndex=(likeIndex+1)%items.length;}

function acceptState(s){currentState=s;render(s);if(kind==="league"&&activeLeagueIndex<0)showLeagueMessage();if(kind==="supporters"&&supporterIndex===0)showSupporterMessage();if(kind==="likes"&&likeIndex===0)showLikeMessage();}
if(testMode){if(kind==="league"||kind==="supporters"||kind==="likes")acceptState(demoState);else render(demoState);if(kind==="league"){setInterval(showLeagueMessage,7500);setInterval(updateVisibleCountdown,1000);}if(kind==="supporters")setInterval(showSupporterMessage,7500);if(kind==="likes")setInterval(showLikeMessage,7500);}
else if(kind==="league"){fetch("/api/state").then(r=>r.json()).then(acceptState).catch(()=>showLeagueMessage());const events=new EventSource("/api/events");events.onmessage=e=>acceptState(JSON.parse(e.data));setInterval(showLeagueMessage,7500);setInterval(updateVisibleCountdown,1000);}
else if(kind==="supporters"){fetch("/api/state").then(r=>r.json()).then(acceptState).catch(()=>showSupporterMessage());const events=new EventSource("/api/events");events.onmessage=e=>acceptState(JSON.parse(e.data));setInterval(showSupporterMessage,7500);}
else if(kind==="daily"){fetch("/api/state").then(r=>r.json()).then(render);const events=new EventSource("/api/events");events.onmessage=e=>render(JSON.parse(e.data));}
else if(kind==="likes"){fetch("/api/state").then(r=>r.json()).then(acceptState).catch(()=>showLikeMessage());const events=new EventSource("/api/events");events.onmessage=e=>acceptState(JSON.parse(e.data));setInterval(showLikeMessage,7500);}
else{fetch("/api/state").then(r=>r.json()).then(render);const events=new EventSource("/api/events");events.onmessage=e=>render(JSON.parse(e.data));}
