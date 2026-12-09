const base=location.origin;
document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{
 const rawUrl=base+btn.dataset.copy;
 const url=rawUrl+(rawUrl.includes("?")?"&":"?")+"refresh="+Date.now();
 try{await navigator.clipboard.writeText(url);btn.textContent="Link copiado!"}catch{window.prompt("Copie o link:",url)}
 setTimeout(()=>btn.textContent="Copiar link",1800);
}));
function setText(selector,value){const el=document.querySelector(selector);if(el)el.textContent=value}
function applyState(s){
 const total=Number(s.diamonds&&s.diamonds.total)||0,goal=Number(s.diamonds&&s.diamonds.goal)||5000000;
 const pct=Math.min(100,Math.round(total/goal*100)),remaining=Math.max(0,goal-total);
 setText("#dp",total.toLocaleString("pt-BR"));setText("#goal-label",goal.toLocaleString("pt-BR"));
 setText("#remaining",remaining.toLocaleString("pt-BR"));setText("#percent",pct+"% CONCLUÍDO");
 setText("#goal-percent",pct+"%");const fill=document.querySelector("#goal-fill");if(fill)fill.style.width=pct+"%";
 setText("#preview-dp",total.toLocaleString("pt-BR"));
 setText("#preview-remaining",remaining?"FALTAM "+remaining.toLocaleString("pt-BR")+" PARA 5 MILHÕES":"META DA PLAQUINHA ALCANÇADA!");
 const pfill=document.querySelector("#preview-fill");if(pfill)pfill.style.width=pct+"%";
 const daily=s.dailyGoal||{};const targetInput=document.querySelector("#daily-target");if(targetInput&&document.activeElement!==targetInput)targetInput.value=Number(daily.target)||100000;

 const stats=s.liveStats||{},monthKey=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"}).format(new Date()),month=stats.months?.[monthKey]||{seconds:0,days:[]};
 const elapsed=stats.currentSessionStartedAt?Math.max(0,Math.floor((Date.now()-Number(stats.currentSessionStartedAt))/1000)):0;
 const seconds=(Number(month.seconds)||0)+elapsed,days=Array.isArray(month.days)?month.days.length:0,hours=seconds/3600;
 const dayPct=Math.min(100,Math.round(days/20*100)),hourPct=Math.min(100,Math.round(hours/80*100));
 setText("#live-days",days+" / 20");setText("#live-hours",hours.toFixed(1).replace(".",",")+"h / 80h");
 setText("#live-month-label",new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric",timeZone:"America/Sao_Paulo"}).format(new Date()).toUpperCase());
 setText("#live-days-note",dayPct+"% da meta mensal");setText("#live-hours-note",hourPct+"% da meta mensal");
 const df=document.querySelector("#live-days-fill"),hf=document.querySelector("#live-hours-fill");if(df)df.style.width=dayPct+"%";if(hf)hf.style.width=hourPct+"%";
 setText("#live-diamonds",Number(s.liveDiamonds?.total??486).toLocaleString("pt-BR"));setText("#live-tracking-status",stats.currentSessionStartedAt?"LIVE conectada: tempo sendo contabilizado.":"Conecte sua LIVE pelo painel para registrar automaticamente os dias e as horas.");

 const l=s.league||{};
 setText("#preview-division","D2");setText("#home-division","D2");setText("#home-fragments","2 fragmentos para a Liga D1");
 setText("#preview-diamonds-left",l.diamondsToFragment==null?"—":Number(l.diamondsToFragment).toLocaleString("pt-BR"));
 setText("#preview-fragments",l.fragmentsRemaining==null?"—":l.fragmentsRemaining);
}
async function refresh(){try{applyState(await(await fetch("/api/state")).json())}catch{}}
refresh();const stream=new EventSource("/api/events");stream.onmessage=e=>applyState(JSON.parse(e.data));

const dailyTarget=document.querySelector("#daily-target");
const dailyStatus=document.querySelector("#daily-save-status");
const saveDaily=document.querySelector("#save-daily-target");
if(saveDaily)saveDaily.addEventListener("click",async()=>{const target=Number(dailyTarget?.value);if(!Number.isFinite(target)||target<1){if(dailyStatus)dailyStatus.textContent="Informe uma meta válida.";return;}saveDaily.disabled=true;try{const response=await fetch("/api/daily-goal",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({target})});if(!response.ok)throw new Error("save");if(dailyStatus)dailyStatus.textContent="Meta diária salva!";}catch{if(dailyStatus)dailyStatus.textContent="Não foi possível salvar agora.";}finally{saveDaily.disabled=false;}});


const connectForm=document.querySelector('#tiktok-connect-form');
const connectInput=document.querySelector('#tiktok-username');
const connectButton=document.querySelector('#tiktok-connect-button');
const connectionDot=document.querySelector('#connection-dot');
const connectionLabel=document.querySelector('#connection-label');
function renderTikTokConnection(data={}){const connected=Boolean(data.connected);connectionDot?.classList.toggle('connected',connected);connectionDot?.setAttribute('aria-label',connected?'Conectado':'Desconectado');connectionLabel?.classList.toggle('connected',connected);if(connectionLabel)connectionLabel.textContent=connected?'Conectado':(data.status==='connecting'?'Conectando...':'Desconectado');if(connectButton){connectButton.textContent=connected?'Desconectar':(data.status==='connecting'?'Conectando...':'Conectar');connectButton.disabled=data.status==='connecting';}if(connectInput&&data.username&&document.activeElement!==connectInput)connectInput.value='@'+data.username;}
async function loadTikTokConnection(){try{const r=await fetch('/api/tiktok/status');if(r.ok)renderTikTokConnection(await r.json());}catch{}}
connectForm?.addEventListener('submit',async e=>{e.preventDefault();if(connectButton?.textContent==='Desconectar'){if(connectionLabel)connectionLabel.textContent='Feche a janela da ponte no PC com Ctrl+C para desconectar.';return;}if(connectionLabel)connectionLabel.textContent='Abra o TikLive Desktop e execute bridge.mjs no PC.';});

loadTikTokConnection();setInterval(loadTikTokConnection,3000);

/* TikFinity local Event API: desktop app must be running on this same PC */
let tikfinitySocket=null,tikfinityRetry=null,tikfinityStopped=false;
function sendTikFinityEvent(event,data={}){
 fetch('/api/tiktok/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,data})}).catch(()=>{});
}
function connectTikFinity(){
 if(tikfinityStopped||tikfinitySocket?.readyState===WebSocket.OPEN||tikfinitySocket?.readyState===WebSocket.CONNECTING)return;
 try{
  const socket=new WebSocket('ws://localhost:21213/');
  tikfinitySocket=socket;
  socket.onopen=()=>{
   const username=(connectInput?.value||'').replace(/^@/,'').trim();
   sendTikFinityEvent('connected',{username});
   if(connectionLabel){connectionLabel.textContent='TikFinity conectado';connectionLabel.classList.add('connected');}
   connectionDot?.classList.add('connected');
  };
  socket.onmessage=event=>{
   try{
    const packet=JSON.parse(event.data);
    if(packet&&typeof packet.event==='string')sendTikFinityEvent(packet.event,packet.data||{});
   }catch(error){console.warn('TikFinity: evento inválido',error);}
  };
  socket.onerror=()=>{try{socket.close();}catch{}};
  socket.onclose=()=>{
   if(tikfinitySocket===socket)tikfinitySocket=null;
   sendTikFinityEvent('disconnected',{});
   if(!tikfinityStopped)tikfinityRetry=setTimeout(connectTikFinity,5000);
  };
 }catch(error){console.warn('TikFinity indisponível:',error);tikfinityRetry=setTimeout(connectTikFinity,5000);}
}
connectTikFinity();

/* Backstage navigation: compact home with organized menu folders */
const menuToggle=document.querySelector("#menu-toggle"),menuClose=document.querySelector("#menu-close"),menu=document.querySelector("#side-menu"),backdrop=document.querySelector("#menu-backdrop");
function setMenu(open){menu?.classList.toggle("open",open);backdrop?.classList.toggle("visible",open);menu?.setAttribute("aria-hidden",String(!open));menuToggle?.setAttribute("aria-expanded",String(open));}
function showView(view){if(["home","overlays","personal"].includes(view)){try{localStorage.setItem("thatyBackstageActiveView",view)}catch{}}document.querySelectorAll("[data-view-panel]").forEach(panel=>{const active=panel.dataset.viewPanel===view;panel.hidden=!active;panel.classList.toggle("active",active);});document.querySelectorAll(".menu-link").forEach(link=>link.classList.toggle("active",link.dataset.view===view));setMenu(false);window.scrollTo({top:0,behavior:"smooth"});}
menuToggle?.addEventListener("click",()=>setMenu(!menu.classList.contains("open")));
menuClose?.addEventListener("click",()=>setMenu(false));backdrop?.addEventListener("click",()=>setMenu(false));
document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));
try{const savedView=localStorage.getItem("thatyBackstageActiveView");if(["home","overlays","personal"].includes(savedView))showView(savedView);}catch{}

setInterval(refresh,60000);



document.querySelectorAll("[data-test]").forEach(btn=>btn.addEventListener("click",async()=>{const url=base+btn.dataset.test;try{await navigator.clipboard.writeText(url);btn.textContent="Teste copiado!";}catch{window.prompt("Copie o link de teste e cole como fonte de Navegador no LIVE Studio:",url);}setTimeout(()=>btn.textContent="Copiar teste",1800);}));
