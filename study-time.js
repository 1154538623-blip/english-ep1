// Durations are integer milliseconds grouped by the computer's local calendar.
const studyTime=(()=>{
 const key='ys_ep1_study_ms',idle=120000;
 let days={},last=0,until=0,active=false,dirty=false,running=false,lastSync=0,hidden=false;
 function merge(data){
  for(const [day,n] of Object.entries(data||{})){
   if(/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isSafeInteger(n)&&n>0&&n<=86400000)
    days[day]=Math.max(days[day]||0,n)
  }
 }
 function restore(){try{merge(JSON.parse(localStorage.getItem(key)))}catch{}}
 function sync(){
  if(!dirty)return;
  const body=JSON.stringify(days);
  dirty=false;lastSync=Date.now();
  fetch('api/study-time',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true})
   .then(r=>{if(!r.ok)throw Error()}).catch(()=>{dirty=true})
 }
 function clock(ms){
  const t=Math.floor((ms||0)/1000);
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(n=>String(n).padStart(2,'0')).join(':')
 }
 function paint(){
  const today=todayStr(),header=$('#studyNow');
  header.textContent=(active?'今日已学 ':'今日暂停 ')+clock(days[today]);
  header.classList.toggle('paused',!active);
  const rows=$('#studyRows');if(!rows)return;
  let week=0;
  for(let i=0;i<7;i++){const d=new Date();d.setDate(d.getDate()-i);week+=days[todayStr(d)]||0}
  $('#studyWeek').textContent=clock(week);
  const dates=[...new Set([today,...Object.keys(days)])].sort().reverse();
  if(rows.dataset.dates!==dates.join()){
   rows.dataset.dates=dates.join();
   rows.innerHTML=dates.map(day=>`<div class="scoreline"><span>${day===today?'今天 · ':''}${day}</span><b data-day="${day}"></b></div>`).join('')
  }
  for(const e of rows.querySelectorAll('[data-day]'))e.textContent=clock(days[e.dataset.day])
 }
 function tick(action=false,flush=false){
  if(!running)return;
  const now=Date.now(),front=!hidden&&!document.hidden&&document.hasFocus();
  if(active&&now>last&&now-last<5000){
   const end=Math.min(now,until);
   let t=last;
   while(t<end){
    const d=new Date(t),day=todayStr(d);
    d.setHours(24,0,0,0);
    const next=Math.min(end,d.getTime());
    days[day]=Math.min(86400000,(days[day]||0)+next-t);
    dirty=true;t=next;
   }
   try{localStorage.setItem(key,JSON.stringify(days))}catch{}
  }
  if(front&&!active)restore();
  if(now-last>=5000||now<last)until=0;
  if(front&&(action||SP?.playing||VC?.st==='recording'||REC?.mr?.state==='recording'))until=now+idle;
  active=front&&now<until;last=now;
  state.studyMs=days;
  paint();
  if(flush||now-lastSync>=15000||!active)sync();
 }
 function start(){
  if(running)return;
  merge(state.studyMs);restore();state.studyMs=days;
  running=true;lastSync=Date.now();dirty=Object.keys(days).length>0;
  tick(true);
  setInterval(()=>tick(),1000);
  for(const name of ['keydown','pointerdown','wheel','touchstart','input','focus'])window.addEventListener(name,()=>tick(true),{passive:true});
  window.addEventListener('blur',()=>tick(false,true));
  document.addEventListener('visibilitychange',()=>tick(!document.hidden,true));
  window.addEventListener('pagehide',()=>{hidden=true;tick(false,true)});
  window.addEventListener('pageshow',()=>{hidden=false;tick(true)});
  window.addEventListener('storage',e=>{if(e.key===key){restore();paint()}})
 }
 function reset(){days={};last=Date.now();dirty=false;state.studyMs=days;localStorage.removeItem(key)}
 return {start,paint,merge,reset,clock}
})();
