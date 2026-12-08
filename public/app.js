const base=location.origin;
document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{
 const url=base+btn.dataset.copy;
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
 setText("#live-diamonds",total.toLocaleString("pt-BR"));setText("#live-tracking-status",stats.currentSessionStartedAt?"LIVE conectada: tempo sendo contabilizado.":"Conecte sua LIVE pelo painel para registrar automaticamente os dias e as horas.");

 const l=s.league||{};
 setText("#preview-division",l.division||"D2");setText("#home-division",l.division||"D2");setText("#home-fragments",(l.fragmentsRemaining==null?"—":l.fragmentsRemaining)+" fragmentos para subir");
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
connectForm?.addEventListener('submit',async e=>{e.preventDefault();if(connectButton?.textContent==='Desconectar'){try{await fetch('/api/tiktok/disconnect',{method:'POST'});}catch{}await loadTikTokConnection();return;}const username=(connectInput?.value||'').trim().replace(/^@/, '').replace(/[^a-zA-Z0-9._]/g,'');if(!username){if(connectionLabel)connectionLabel.textContent='Digite seu @';return;}renderTikTokConnection({status:'connecting'});try{const r=await fetch('/api/tiktok/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Não foi possível conectar');renderTikTokConnection(data);}catch(err){renderTikTokConnection({connected:false});if(connectionLabel)connectionLabel.textContent=err.message||'Falha ao conectar';}});
loadTikTokConnection();
/* Backstage navigation: compact home with organized menu folders */
const menuToggle=document.querySelector("#menu-toggle"),menuClose=document.querySelector("#menu-close"),menu=document.querySelector("#side-menu"),backdrop=document.querySelector("#menu-backdrop");
function setMenu(open){menu?.classList.toggle("open",open);backdrop?.classList.toggle("visible",open);menu?.setAttribute("aria-hidden",String(!open));menuToggle?.setAttribute("aria-expanded",String(open));}
function showView(view){document.querySelectorAll("[data-view-panel]").forEach(panel=>{const active=panel.dataset.viewPanel===view;panel.hidden=!active;panel.classList.toggle("active",active);});document.querySelectorAll(".menu-link").forEach(link=>link.classList.toggle("active",link.dataset.view===view));setMenu(false);window.scrollTo({top:0,behavior:"smooth"});}
menuToggle?.addEventListener("click",()=>setMenu(!menu.classList.contains("open")));
menuClose?.addEventListener("click",()=>setMenu(false));backdrop?.addEventListener("click",()=>setMenu(false));
document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>showView(button.dataset.view)));

setInterval(refresh,60000);


/* In-app overlay preview */
const viewer=document.querySelector('#overlay-viewer');
const viewerFrame=document.querySelector('#overlay-viewer-frame');
const viewerTitle=document.querySelector('#overlay-viewer-title');
const viewerFull=document.querySelector('#overlay-open-full');
const overlayNames={'/overlay/league':'Minha Liga','/overlay/diamonds':'Overlay de Diamantes','/overlay/supporters':'Top 3 Apoiadores','/overlay/likes':'Top 3 Curtidas','/overlay/daily':'Meta de diamantes do dia'};
function closeOverlayPreview(){if(!viewer)return;viewer.classList.remove('visible');viewer.setAttribute('aria-hidden','true');if(viewerFrame)viewerFrame.src='about:blank';document.body.classList.remove('preview-open');}
document.querySelectorAll('[data-preview]').forEach(button=>button.addEventListener('click',()=>{const path=button.dataset.preview;if(!viewer||!viewerFrame)return;viewerFrame.src=path;viewerTitle.textContent=overlayNames[path]||'Pré-visualização';viewerFull.href=path;viewer.classList.add('visible');viewer.setAttribute('aria-hidden','false');document.body.classList.add('preview-open');}));
document.querySelector('#overlay-viewer-close')?.addEventListener('click',closeOverlayPreview);
viewer?.querySelector('[data-preview-close]')?.addEventListener('click',closeOverlayPreview);
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeOverlayPreview();});
