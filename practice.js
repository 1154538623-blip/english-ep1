// Local US examples and playback
const samples=new Map(window.demoTexts.map((t,i)=>[t,'audio/us/'+i+'.mp3']));
let demoAudio=null;
function stopDemo(){
 demoSeq++;if(nodePlaying){try{nodePlaying.stop()}catch{} nodePlaying=null}
 if(demoAudio){demoAudio.onerror=null;demoAudio.pause();demoAudio=null}
 window.speechSynthesis?.cancel();
}
function speak(text,lang='en-US',rate=1){
 stopDemo();stopSentPlay();CLIP?.pause();SENTAUD?.pause();
 const url=samples.get(text);
 if(!url||!lang.startsWith('en')) return systemSpeak(text,lang,rate);
 if(fastDemo(url,rate===.85||rate===.95?1:rate,()=>systemSpeak(text,lang,rate)))return;
 const a=demoAudio=new Audio(url);
 a.playbackRate=rate===.85||rate===.95?1:rate;
 a.play().catch(()=>{if(a===demoAudio)systemSpeak(text,lang,rate)});
}
const attempts=new Map(), voices=new Map();
function rememberRecording(s,blob){
 const id=s.kind+':'+s.key;
 if(voices.has(id))URL.revokeObjectURL(voices.get(id));
 if(voices.size>=40){const first=voices.keys().next().value;URL.revokeObjectURL(voices.get(first));voices.delete(first)}
 voices.set(id,URL.createObjectURL(blob));
}
function replay(id){
 return voices.has(id)?`<button class="tts" data-replay="${esc(id)}">听自己</button>`:'';
}
function wordTools(w){
 const m=attempts.get(w);
 return `<span class="pron"><button class="tts" data-pron="${esc(w)}">${voiceMicLabel('word',w,'🎙 跟读')}</button> ${replay('word:'+w)}
 ${m?`<small style="color:var(--${m.ok?'ok':'warn'})">${esc(m.label)}</small>`:''}</span>`;
}
function refreshWords(){
 for(const b of $$('[data-pron]'))b.parentElement.outerHTML=wordTools(b.dataset.pron);
}
function checkWord(s,text,err){
 const clean=x=>x.toLowerCase().replace(/[’']/g,'').replace(/[^a-z]/g,'');
 const heard=[text,s.alternate].filter(Boolean);
 const forms=new Set(heard.map(clean));
 const uncertain=forms.size>1;
 const ok=forms.size===1&&forms.has(clean(s.key));
 const label=err||(!heard.length?'没听清，请重试':uncertain?'识别有分歧 · '+heard.join(' / ')+'，请复听':(ok?'✓ 识别匹配 · ':'再试一次 · 听成了 ')+heard[0]);
 attempts.set(s.key,{ok,label});
 if(heard.length&&!err&&!uncertain){
  state.retryWords=state.retryWords||{};
  if(ok)delete state.retryWords[s.key];else state.retryWords[s.key]=true;
  saveState();
 }
 refreshWords();
}
function coachResult(r){
 const c=r.coach;
 return `<div class="coach">
 <small>我的原句</small> <b>${esc(r.text)}</b>
 ${c?`<p>${esc(c.zh)}</p>
 <small>语法建议</small><div>${esc(c.correct)} <button class="tts" data-say="${esc(c.correct)}">听</button></div><p>${esc(c.why)}</p>
 <small>美国人也会这样说</small><div><b>${esc(c.casual)}</b> <button class="tts" data-say="${esc(c.casual)}">听</button></div><p>${esc(c.tip)}</p>`:
 r.failed?'本地教练暂时不可用，请启动 Ollama 后重新检查。':'正在本机翻译和检查语法…'}</div>`;
}
async function coach(r){
 const rec={at:Date.now(),text:r.text};
 state.diary=[rec,...(state.diary||[])].slice(0,200);
 saveState();
 try{
  const res=await fetch('/api/coach',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:r.text}),signal:AbortSignal.timeout(95000)});
  if(!res.ok)throw Error();
  r.coach=rec.coach=await res.json();
 }catch(e){r.failed=rec.failed=true}
 saveState();
 const book=$('details[data-book]');
 if(book){const open=book.open;book.outerHTML=notebook();$('details[data-book]').open=open}
 for(const el of $$('[data-coach]'))if(el.dataset.coach===r.text)el.innerHTML=coachResult(r);
}
function notebook(){
 const entries=(state.diary||[]).slice();
 for(const [day,d] of Object.entries(state.days||{})){
  for(const x of daySessions(d))if(x.free&&!entries.some(e=>e.text===x.free))entries.push({text:x.free,at:x.at||new Date(day).getTime(),failed:true});
 }
 return `<details class="card diary" data-book><summary>我的造句本 · ${entries.length} 句</summary>
 <p class="muted">每天的自创句都可以回看。点「再练」改写或补做翻译。</p>
 ${entries.map(e=>`<div class="note"><small>${new Date(e.at).toLocaleDateString()}</small> <button class="tts" data-again="${esc(e.text)}">再练</button>${e.coach?coachResult(e):`<p>${esc(e.text)}</p>`}</div>`).join('')}</details>`;
}
function diyPanel(){
 return `<details class="card diary" id="diy"><summary>自由造句 · 翻译与纠错</summary>${itemCardHTML('diary','RD',{free:true,zh:'说一句你今天想用的英语，也可以输入中文。'},false)}</details>`+notebook()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.pron)voiceToggle('word',d.pron);
 if(d.again){const p=$('#diy');p.open=true;const inp=$('[data-input="diary"]');inp.value=d.again;inp.focus();p.scrollIntoView({block:'center'})}
 if(d.replay&&voices.has(d.replay)){stopDemo();stopSentPlay();CLIP?.pause();SENTAUD?.pause();demoAudio=new Audio(voices.get(d.replay));demoAudio.play()}
 if(d.peek){const en=$('#srow'+d.peek+' .sen');en.classList.toggle('masked');b.textContent=en.classList.contains('masked')?'看英文':'再遮住'}
 if(d.action==='flip'){
  state.settings.smasken=!state.settings.smasken;saveState();
  if(SP&&$('#splaybar'))$('#splaybar').textContent='正在播：第 '+SP.i+' 句'+(state.settings.smasken?'':' · '+sentByI(SP.i).t);
  $$('.srow .sen,.step-en').forEach(el=>el.classList.toggle('masked',state.settings.smasken));
  $$('[data-peek]').forEach(el=>el.textContent=state.settings.smasken?'看英文':'遮英文');
  $$('[data-action="flip"]').forEach(el=>el.textContent=state.settings.smasken?'显示全部英文':'遮住全部英文');
 }
 if(d.act==='splay'||d.tab||d.act==='closemodal')stopDemo();
},true);
function maskBar(){
 return `<div class="maskbar"><button class="tts on" data-action="flip">${state.settings.smasken?'显示全部英文':'遮住全部英文'}</button> <small>看中文先说，再核对原句</small></div>`;
}
new ResizeObserver(()=>document.documentElement.style.setProperty('--head',$('#hdr').offsetHeight+'px')).observe($('#hdr'));
function clearItems(prefix){
 for(const [key,url] of voices)if(key.startsWith('item:'+prefix)&&key!=='item:diary'){URL.revokeObjectURL(url);voices.delete(key)}
}
function numberWords(x){
 const n=Number(x);
 if(n>=100)return x;
 if(n<20)return 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')[n];
 return 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')[Math.floor(n/10)]+(n%10?' '+numberWords(n%10):'');
}
let player=null,nodePlaying=null,demoSeq=0;
const buffers=new Map();
function readyAudio(){
 try{player??=new AudioContext({latencyHint:'interactive'});return player}catch{return null}
}
function decoded(url){
 if(buffers.has(url))return buffers.get(url);
 const data=fetch(url).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(b=>player.decodeAudioData(b)).catch(()=>{buffers.delete(url);return null});
 if(buffers.size>=36)buffers.delete(buffers.keys().next().value);
 buffers.set(url,data);return data;
}
function fastDemo(url,rate,fallback){
 if(!readyAudio())return false;
 const id=++demoSeq;
 Promise.all([player.resume(),decoded(url)]).then(([,buf])=>{
  if(id!==demoSeq)return;
  if(!buf)throw Error();
  const src=player.createBufferSource();nodePlaying=src;src.buffer=buf;src.playbackRate.value=rate;
  src.connect(player.destination);
  const data=buf.getChannelData(0);let i=0;
  while(i<Math.min(data.length,buf.sampleRate*.5)&&Math.abs(data[i])<.003)i++;
  src.start(0,Math.max(0,i/buf.sampleRate-.042));
 }).catch(()=>{if(id===demoSeq)fallback()});
 return true;
}
let warmObserver;
function primeVisible(){
 if(!readyAudio()||!window.IntersectionObserver)return;
 warmObserver?.disconnect();
 warmObserver=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
   const t=e.target, url=samples.get(t.dataset.say);
   if(url)decoded(url);
   warmObserver.unobserve(t)
  }
 });
 for(const b of $$('[data-say]'))if(samples.has(b.dataset.say))warmObserver.observe(b);
}
document.addEventListener('pointerdown',()=>{if(player?.state==='suspended')player.resume()},{capture:true});


