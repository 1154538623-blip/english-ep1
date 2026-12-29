(()=>{
const root=document.createElement('aside')
root.id='tutor'
root.innerHTML=`<style>
#tutor{position:fixed;right:16px;bottom:calc(82px + env(safe-area-inset-bottom));z-index:100;color:#303536;font:15px/1.55 system-ui;text-align:right}
@media(min-width:900px){#tutor{bottom:22px}}
#tutor section{background:#fff;text-align:left;width:min(360px,calc(100vw - 32px));padding:16px;border:1px solid #ddd;border-radius:18px;box-shadow:0 8px 36px #21252924;margin-bottom:8px;max-height:calc(100dvh - 165px);overflow:auto;box-sizing:border-box}
#tutor button{border:0;border-radius:12px;padding:9px 12px;margin:3px 2px;background:#ecefee;color:#303536;cursor:pointer;font:inherit;font-size:14px}
#tutor .dark{background:#353a3b;color:white;padding:10px 18px}
#tutor textarea{width:100%;box-sizing:border-box;resize:vertical;border:1px solid #ced2d2;border-radius:10px;padding:10px;font:inherit}
#tutor output,#tutor article{display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin:9px 0}
#tutor article{color:#586160;font-size:14px}
</style><section hidden><strong>随课提问</strong><article></article><textarea maxlength="500" rows="2" placeholder="这句怎么连读？换个说法呢？"></textarea>
<button class="dark">提问</button><button>讲解本句</button><output aria-live="polite"></output>
<button>太难 · 放慢</button><button>换一句</button><br><button>加入弱句</button><button>复练</button></section><button class="dark">随课提问</button>`
document.body.append(root)
const box=root.querySelector('section'),input=root.querySelector('textarea'),out=root.querySelector('output'),label=root.querySelector('article')
const [ask,explain,easy,next,add,review,toggle]=root.querySelectorAll('button')
let id,seq=0
function current(){
 const modal=+document.querySelector('#modal').dataset.lesson
 if(modal)return FRAMES.find(f=>f.id===modal)?.idx
 if(TAB==='sent')return STEP?.i||SP?.i||SOPEN||SENTS.find(s=>!sentShadowed(s.i))?.i||1
 return (TAB==='quiz'&&QZ&&FRAMES.find(f=>f.id===QZ.list[QZ.idx])||TAB==='today'&&W?.frame||currentFrame()||FRAMES[0]).idx
}
function sync(){
 const i=current()
 if(id!==i){id=i;seq++;out.textContent='';input.value=''}
 const s=sentByI(i),f=FRAMES.find(x=>x.idx===i)
 const excerpt=f && (TAB!=='sent'||document.querySelector('#modal').dataset.lesson); const en=excerpt?f.orig.en:s.t; label.textContent='第 '+i+' 句 · '+en+(f?'\n'+f.frame:'')
 easy.textContent=sentRate()===1?'太难 · 0.75×':'恢复 1×'
 add.textContent=state.weakSent?.includes(i)?'移出弱句':'加入弱句'
 review.textContent='复练弱句 ('+(state.weakSent?.length||0)+')'
 return [en,excerpt?f.orig.zh:s.z,f?.frame,f?.zh,f?.tip,f?.targets[0]?.en].filter(Boolean).join('\n')
}
toggle.onclick=()=>{box.hidden=!box.hidden;toggle.textContent=box.hidden?'随课提问':'收起 ×';if(!box.hidden)sync()}
setInterval(()=>{if(!box.hidden)sync()},350)
function go(i){
 stopSentPlay();STEP={i};SOPEN=i;switchTab('sent');sync();playSent(i,sentRate())
}
easy.onclick=()=>{state.settings.srate=sentRate()===1?.75:1;saveState();go(id)}
next.onclick=()=>go(id%SENTS.length+1)
add.onclick=()=>{const list=state.weakSent??=[];if(list.includes(id))list.splice(list.indexOf(id),1);else list.push(id);saveState();sync()}
review.onclick=()=>{const list=state.weakSent||[];if(list.length)go(list[(list.indexOf(id)+1)%list.length]);else out.textContent='先把想复练的句子加入弱句。'}
function local(context,q){
 const s={t:context.split("\n")[0]}
 const chunks=s.t.split(/\s+/).reduce((a,w,i)=>{if(i%4===0)a.push([]);a.at(-1).push(w);return a},[]).map(a=>a.join(' ')).join(' / ')
 const hints=[[/\bto\b/i,'to 非重读时常读 /tə/'],[/\band\b/i,'and 常弱读成 /ən/'],[/\byou\b/i,'you 非重读时可读 /jə/'],[/\bI've\b/i,"I've 是 I have 的缩写，读 /aɪv/"],[/\ba\b/i,'冠词 a 通常读 /ə/']].filter(([r])=>r.test(s.t)).map(x=>x[1])
 return '本地讲解 · '+(q?'未连接模型，供对照参考':'跟读提示')+'\n'+context+'\n'+hints.join('。')+'\n分短段练习：'+chunks+'\n先慢读，再按原速连起来。'
}
explain.onclick=()=>{seq++;out.textContent=local(sync(),'')}
ask.onclick=async()=>{
 const context=sync(),question=input.value.trim(),n=++seq
 if(!question)return input.focus()
 out.textContent='正在请教本机老师…'
 let answer
 try{
 if(!IS_LOCAL_ORIGIN)throw Error()
 const res=await fetch('api/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,context:"第一行是实际原句，第二行是翻译。后面是替换框架和参考材料。只分析原句中真实出现的词。美式英语 to 强读 /tuː/，弱读 /tə/。不要臆测音频。\n"+context}),signal:AbortSignal.timeout(43000)})
 const data=await res.json()
 if(data.source!=='Ollama')throw Error()
 answer='Ollama · '+data.answer
 }catch{answer=local(context,question)}
 if(n===seq)out.textContent=answer
}
})()


