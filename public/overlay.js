const root=document.querySelector("[data-overlay]");const kind=root?.dataset.overlay;
function fmt(n){return Number(n||0).toLocaleString("pt-BR")}
function render(s){
 if(kind==="league"){
  const l=s.league||{};
  window.leagueOverlayState=l;
 }
 if(kind==="diamonds"){const total=Number(s.diamonds.total)||0,goal=Number(s.diamonds.goal)||5000000,pct=Math.min(100,Math.round(total/goal*100)),remaining=Math.max(0,goal-total);document.querySelector("#total").textContent=fmt(total);document.querySelector("#fill").style.width=pct+"%";document.querySelector("#percent").textContent=pct+"%";document.querySelector("#remaining").textContent=remaining?"FALTAM "+fmt(remaining):"META ALCANÇADA!";}
}
let currentState=null;
function getMessages(){
 const l=currentState?.league||{};
 const division=l.division||"D2";
 const diamonds=l.diamondsToFragment==null?null:Number(l.diamondsToFragment);
 const fragments=l.fragmentsRemaining;
 const target=l.rankRefreshAt?new Date(l.rankRefreshAt).getTime():NaN;
 const remaining=Number.isFinite(target)?Math.max(0,target-Date.now()):null;
 const time=remaining===null?null:[Math.floor(remaining/3600000),Math.floor(remaining%3600000/60000),Math.floor(remaining%60000/1000)].map(v=>String(v).padStart(2,"0")).join(":");
 const items=[
  {label:"MINHA LIGA",message:"Estou na Liga "+division},
  {label:"PRÓXIMO FRAGMENTO",message:diamonds===null?"Aguardando dados da Liga":"Faltam "+fmt(diamonds)+" diamantes para +1 fragmento"},
  {label:"ATUALIZAÇÃO DO RANKING",message:time===null?"Horário de atualização não informado":"Tempo restante: "+time}
 ];
 if(fragments!==undefined&&fragments!==null)items[0].message="Estou na Liga "+division+" · "+fragments+" fragmentos para subir";
 return items;
}
let messageIndex=0,rotation=null;
function showMessage(){
 const content=document.getElementById("pill-content"),label=document.getElementById("pill-label"),message=document.getElementById("pill-message");
 if(!content||!label||!message)return;
 const items=getMessages(),item=items[messageIndex%items.length];
 content.classList.add("is-changing");
 setTimeout(()=>{label.textContent=item.label;message.textContent=item.message;content.classList.remove("is-changing")},260);
 messageIndex=(messageIndex+1)%items.length;
}
function updateVisibleCountdown(){
 if(kind!=="league"||messageIndex!==0)return;
 const message=document.getElementById("pill-message");if(!message)return;
 const l=currentState?.league||{},target=l.rankRefreshAt?new Date(l.rankRefreshAt).getTime():NaN;
 if(Number.isFinite(target)){const ms=Math.max(0,target-Date.now()),time=[Math.floor(ms/3600000),Math.floor(ms%3600000/60000),Math.floor(ms%60000/1000)].map(v=>String(v).padStart(2,"0")).join(":");message.textContent="Tempo restante: "+time;}
}
function acceptState(s){currentState=s;render(s);if(kind==="league")showMessage()}
if(kind==="league"){
 fetch("/api/state").then(r=>r.json()).then(acceptState).catch(()=>showMessage());
 const events=new EventSource("/api/events");events.onmessage=e=>acceptState(JSON.parse(e.data));
 rotation=setInterval(showMessage,4000);setInterval(updateVisibleCountdown,1000);
}else{
 fetch("/api/state").then(r=>r.json()).then(render);const events=new EventSource("/api/events");events.onmessage=e=>render(JSON.parse(e.data));
}
