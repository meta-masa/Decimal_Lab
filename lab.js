// The original exercise engine calls these hooks at question and answer boundaries.
const studio=$('#studio')
let replay,original,round,assisted,hints,reviewing,gradeLevel=0
const emptyStats=()=>({topics:{},missed:[],days:{}})
let stats=emptyStats()
try{
 const data=JSON.parse(localStorage.getItem('lab2'))
 if(data?.topics&&Array.isArray(data.missed)&&data.days)stats=data
 gradeLevel=Number(localStorage.labGrade)||0
}catch{}
function persist(){
 try{localStorage.lab2=JSON.stringify(stats)}
 catch{if(!$('#warning'))$('main').insertAdjacentHTML('afterbegin','<p id="warning">この端末には記録を保存できません。</p>')}
}
function toggleNav(force){
 const on=$('aside').classList.toggle('expanded',force)
 $('.fold').setAttribute('aria-expanded',on)
}
function panel(title,content){
 studio.innerHTML=`<div class="bar"><h2 id="studioTitle">${title}</h2>${B('閉じる','studio.close()')}</div>${content}`
 if(!studio.open)studio.showModal()
 studio.scrollTop=0
}
function leaveSession(){
 studio.close();toggleNav(false);round=null;reviewing=null
}
function blockDigits(n){
 const a=[rnd(4),...seq(n).map(()=>rnd(9))]
 if(n>1&&randomUnit()<.6)a[rnd(n)]=0
 if(randomUnit()<.35)a[0]=0
 if(!a.some(Boolean))a[n]=rnd(9)
 return a
}
function initialDigits(){return commonLimit==1?[0,3,0,0]:commonLimit==2?[1,2,3,0]:[1,2,3,4]}
// Save the generation inputs, never markup or a supplied answer.
let seed,state,itemIndex
function randomUnit(){
 if(state===undefined)return Math.random()
 state=(Math.imul(state,1664525)+1013904223)>>>0
 return state/4294967296
}
function generateItem(){
 seed=replay?.seed??Math.floor(Math.random()*4294967296)
 state=seed
 const index=i
 itemIndex=i=replay?.itemIndex??i
 try{return make()}
 finally{state=undefined;i=index;replay=null}
}
function beginItem(){
 hints=0;assisted=false
 original={page,m,limit,u,seed,itemIndex,formula:page===5&&!m?formula:'',text:q.text}
}
function openItem(r){
 const {page:p,m:k,limit:n,u:base,seed:s,itemIndex:index,formula:eq}=r
 if(![p,k,n,s,index].every(Number.isInteger)||!modes[p]?.[k]||![1,2,3].includes(n)||
    ![0,.1,.01,.001].includes(base)||s<0||s>4294967295||index<0||index>1e7||
    p===0&&[2,4,7].includes(k)||p===3&&[4,5].includes(k))return
 if(p===5&&k===0){
  const parts=typeof eq==='string'&&eq.match(/^(\d{1,4}(?:\.\d{1,3})?) *([+×÷*/−-]) *(\d{1,4}(?:\.\d{1,3})?)$/)
  if(!parts||('−-'.includes(parts[2])&&+parts[1]<+parts[3]))return
  const old=limit;limit=n
  const ok=fitsFormula(eq);limit=old
  if(!ok)return
  customFormula=eq
 }
 leaveSession()
 page=p;selectedMode=k;limit=n;u=base;i=0;bag=[]
 replay=r;next(0)
 return true
}
function shareItem(){
 const {page:p,m:k,limit:n,u:b,seed:s,itemIndex:j,formula:eq}=original
 panel('問題のリンク','<p>'+safeText(q.text)+'</p>')
 share({p,k,n,b,s,j,...(eq?{eq:eq.replace(/\s/g,'')}: {})})
}
function drawActions(){
 $('#actions')?.remove()
 if(!$('.settings')&&page!==0){
  $('.lessonBar').insertAdjacentHTML('beforeend','<button class="settings" aria-expanded="false" onclick="this.setAttribute(\'aria-expanded\',this.parentElement.classList.toggle(\'showSettings\'))">出題設定</button>')
 }
 if(reviewing||round) $('.question .tag')?.parentElement.querySelector('button')?.remove()
 const label=explore()?B('練習する →',m==7?'start(2,1)':'start(0,1)','on'):
 round?`<strong>チャレンジ　${Math.min(round.size,round.count+Number(!done&&!q.completed))} / ${round.size} 問</strong><progress max="${round.size}" value="${round.count}"></progress>`:
 reviewing?'<strong>もう一度 解いてみよう</strong>':B('5問に挑戦','challenge(5)')+B('10問','challenge(10)')
 $('.lessonBar').insertAdjacentHTML('afterend',`<div id="actions">${label}${explore()?'':B('問題のリンク','shareItem()')}</div>`)
}
function challenge(size){
 start(page,page===5&&selectedMode===0?-1:selectedMode,u)
 round={size,count:0,first:0}
 drawActions()
}
function endRound(){
 if(reviewing&&done){reviewing=null;$('#go').textContent='次の問題へ →';report();drawActions();return true}
 if(!round||round.count!==round.size)return false
 const {size,first}=round
 round=null;$('#go').textContent='次の問題へ →';drawActions()
 panel('チャレンジ完了！',`<div class="hero">${size}問 できたね！</div><p>自力で一回で正解　${first}問<br>ヒントややり直しで正解　${size-first}問</p>${B('もう一度','challenge('+size+')','on')} ${B('記録を見る','report()')}`)
 return true
}
function topicKey(){return page+'-'+m}
function recordAnswer(ok){
 const id=topicKey(), day=new Date().toLocaleDateString('sv-SE')
 const topic=stats.topics[id]??={total:0,first:0}
 const daily=stats.days[day]??={total:0,first:0,solved:0}
 const first=!q.logged&&!assisted
 if(!q.logged){
  q.logged=true;topic.total++;daily.total++
  if(first&&ok){topic.first++;daily.first++}
  else if(!reviewing){
   stats.missed=[original,...stats.missed.filter(x=>x.page!==page||x.m!==m||x.seed!==original.seed||x.text!==q.text)].slice(0,50)
  }
 }
 if(ok){
  daily.solved++;q.completed=true
  if(first&&reviewing)stats.missed=stats.missed.filter(x=>x!==reviewing)
  if(round){round.count++;round.first+=Number(first);drawActions()}
 }
 persist()
}
function weak(){
 return Object.entries(stats.topics).filter(([,x])=>x.first<x.total)
 .sort(([,a],[,b])=>a.first/a.total-b.first/b.total)[0]?.[0].split('-').map(Number)
}
function topicName(p,k){return modes[p][k]||titles[p]}
function report(){
 const d=stats.days[new Date().toLocaleDateString('sv-SE')]||{}, w=weak()
 panel('学習の記録',`<div class="hero">今日の正解　${d.solved||0} 問</div>
 <p>自力で一回で正解　${d.first||0}問　／　やり直し・ヒントあり　${(d.solved||0)-(d.first||0)}問</p>
 ${w?B('おすすめ　'+topicName(...w)+' →','start('+w+')','on'):''}
 <h3>一回で正解した割合</h3>${titles.map((title,p)=>{
 const list=Object.entries(stats.topics).filter(([k])=>k.startsWith(p+'-')).map(([,t])=>t)
 const sum=k=>list.reduce((s,x)=>s+x[k],0),n=sum('total'),a=sum('first')
 return n?`<div class="metric">${title}<progress value="${a}" max="${n}"></progress>${Math.round(a/n*100)}%（${a}/${n}）</div>`:''
 }).join('')||'練習するとここに記録されるよ。'}
 <h3>復習　${stats.missed.length}問</h3>自力で一回で解けたらリストから消えるよ。
 <div class="tiles">${stats.missed.map(({text},j)=>B(safeText(text),'retry('+j+')')).join('')}</div>
 <p>このブラウザでの更新後の練習を集計。復習は最新50問まで。</p>
 ${B('記録を消す','studio.close();openProgress()','link')}`)
}
function retry(j){
 const r=stats.missed[j]
 if(openItem(r)){reviewing=r;drawActions()}
}
const courses={
 3:[[0,2],[0,1],[1,1],[3,0],[4,1],[4,2]],
 4:[[0,4],[0,6],[2,1],[2,4],[3,7],[4,5],[4,6]],
 5:[[3,6],[4,8],[4,9],[5,0],[6,3]]
}
function setCourse(n){
 gradeLevel=n;commonLimit=n===3?1:3
 try{localStorage.labGrade=n;localStorage.decimalLimit=commonLimit}catch{}
 home()
}
function home(){
 const level=gradeLevel||3,w=weak()
 panel('学び方を選ぼう',`<div class="tiles">${B('実験室で試す','experiments()','on')}${B('復習する（'+stats.missed.length+'問）','report()')}</div>
 <h3>学年ごとのおすすめ</h3>
 ${[3,4,5].map(n=>B(n+'年生','setCourse('+n+')',gradeLevel===n?'on':'')).join(' ')}
 <p>学年を選ぶと次の練習から、3年生は小数第一位、4・5年生は第三位まで。どの単元も自由に選べるよ。</p>
 <div class="tiles">${courses[level].map(([p,k],j)=>B((j+1)+'　'+topicName(p,k),'setCourse('+level+');start('+p+','+k+')')).join('')}</div>
 ${w?'<h3>苦手にチャレンジ</h3>'+B(topicName(...w),'start('+w+')'):''}
`)
}
function clue(wrong){
 const step=++hints
 if(q.kind==='cmp'){
  const a=Number(q.a),b=Number(q.b),p=Math.max(...[q.a,q.b].map(x=>String(x).split('.')[1]?.length||0))
  const x=a.toFixed(p),y=b.toFixed(p),j=[...x].findIndex((c,k)=>c!==y[k])
  if(a===b)return '小数の右はしの0を取ってみよう。数直線では同じ場所だよ。'
  if(step===1)return (wrong&&v==='＝'?'同じ数字でも位に注目。':'数字の数だけで決めずに、')+'小数点をそろえて左から比べよう。'
  return x+' と '+y+'。最初にちがうのは '+x[j]+' と '+y[j]+' だよ。'
 }
 if(q.kind==='multi'&&q.t<=2){
  if(wrong&&+v===f(q.n/10))return '1個分を10倍の大きさで数えていないかな？ 1個は '+q.a+' だよ。'
  if(wrong&&+v===q.n*10)return '1個をさらに10こに分けていないかな？ '+q.a+' をひとまとまりにしよう。'
  if(wrong&&+v===q.n%10)return '十のまとまりも数えよう。10個で '+f(q.a*10)+' だよ。'
  if(step>1)return q.a+' × □ ＝ '+q.z+'。ブロックを10個ずつまとめてみよう。'
 }
 if(q.kind==='shift'&&wrong&&+v>0&&step===1)return (+v>q.answer?'大きすぎるよ。':'小さすぎるよ。')+q.hint
 if(q.kind==='blocks'&&step>1)return q.digits.map((n,j)=>units[j]+' が '+n+'個').join('、')
 if(q.kind==='line'&&step>1)return '10等分すると1目盛りの大きさは10分の1。左はしから何目盛りかな？'
 const match=q.text.match(/^([\d.]+) ([＋−]) ([\d.]+)/)
 if(match){
  const [,a,op,b]=match,p=Math.max(...[a,b].map(n=>n.split('.')[1]?.length||0))
  if(step>1||wrong&&+v===f((+a.replace('.','')+(op==='＋'?1:-1)*b.replace('.',''))/10**p))
   return '小数点をそろえると '+(+a).toFixed(p)+' '+op+' '+(+b).toFixed(p)+'。同じ位どうしで計算しよう。'
 }
 if(step>1&&q.kind==='order')return '小数点をそろえよう。'+q.list.map(x=>x.toFixed(limit)).join('、')
 if(step>1&&q.exact)return '消したい0の右側に、0以外の数字はないかな？'
 if(step>1&&q.kind==='sheet')return '上の数は '+q.rows[0][1]+'、下の数は '+q.rows[1][1]+'。右端のマスから位置を確かめよう。'
 if(step>1&&q.rem)return '商 × わる数 ＋ あまり ＝ わられる数。あまりは、わる数より小さくしよう。'
 if(step>1&&q.text.includes('×'))return 'かける数が1より小さいと、もとの数より小さくなるよ。'
 if(step>1&&q.text.includes('÷'))return 'わる数が1より小さいと、もとの数より大きくなるよ。'
 return step>1&&q.why?'式で確かめよう。'+q.why:q.hint
}
function showClue(){assisted=true;$('#extra').textContent=clue(false)}

const labNames=['0のひみつ','100マスと分数','大きくなる？','単位を変えよう','くらしの文章題','数直線を探検']
let labIndex=0,taskIndex=0,paintValue,lesson,labAttempts
function experiments(){
 panel('実験室',`<p>気になる実験を選ぼう。予想したら、図で確かめてみよう。</p>
 <div class="tiles">${labNames.map((x,j)=>B(x,'lab('+j+')')).join('')}
 ${B('位取り表','start(0,2)')}${B('ブロックを分ける・まとめる','start(0,4)')}${B('小数点を動かす','start(0,7)')}</div>
 <hr>${B('学年別コース','home()')}`)
}
const zeros=[['3.050','3.05'],['3.050','3.50'],['0.05','0.5'],['10.0','10'],['10','1'],['0.500','0.50']]
const conversions=[[1.25,'m','cm',100],[350,'g','kg',.001],[.35,'kg','g',1000],[750,'mL','L',.001],[.8,'L','mL',1000],[35,'cm','m',.01]]
const stories=[
 ['ジュースを1杯に0.2 Lずつ、3杯入れます。全部で何 L？','L',.6,'0.2 × 3 ＝ 0.6','0.2 L が3つ分だよ。',3],
 ['1.5 m のリボンを0.8 m 切ります。残りは何 m？','m',.7,'1.5 − 0.8 ＝ 0.7','もとの長さから切った長さをひこう。',15],
 ['1 m が80円の布を2.5 m 買います。何円かな？','円',200,'80 × 2.5 ＝ 200','2 m と1 m の半分（0.5 m）に分けよう。',5],
 ['2.4 L のお茶を0.3 Lずつ分けます。何杯できる？','杯',8,'2.4 ÷ 0.3 ＝ 8','0.3 L が何個入るかな？',8]
]
function lab(k,j=0){
 labIndex=k;taskIndex=j;lesson={}
 const body=labBody(k,j)
 panel(labNames[k],`<div class="work">${body}<p id="reaction" role="status"></p></div>
 <div class="bar">${B('実験一覧','experiments()')}${B('リンク','shareLab()')}${k===1?B('全部消す','fillGrid(0)'):B('別の問題 →','lab(labIndex,taskIndex+1)','on')}</div>`)
 if(k===1)setupGrid()
}
function choices(labels,answer,explain){
 lesson={answer,explain}
 return '<div class="options">'+labels.map((x,j)=>B(x,'predict('+j+')')).join('')+'</div>'
}
function predict(j){
 const ok=j===lesson.answer
 $('#reaction').innerHTML=(ok?'正解！　':'図で確かめて、もう一度選ぼう。<br>')+lesson.explain
}
function numberTask(answer,unit,hint,why){
 lesson={answer,hint,why}
 return `<form onsubmit="checkLab();return false"><input id="labAnswer" aria-label="答え" inputmode="decimal" required size="7"> ${unit} <button class="on">答え合わせ</button></form>`
}
function checkLab(){
 const value=$('#labAnswer').value.normalize('NFKC').trim()
 const ok=/^(?:\d+\.?\d*|\.\d+)$/.test(value)&&Number(value)===lesson.answer
 $('#reaction').innerHTML=ok?'正解！　'+lesson.why:lesson.hint+(++labAttempts>1?'<br>'+lesson.why:'')
}
function band(n,max){
 return '<div class="band"><div style="width:'+n/max*100+'%"></div></div>'
}
function labBody(k,j){
 labAttempts=0
 if(k===0){
  const [a,b]=zeros[j%zeros.length],same=+a===+b
  return `<p>0を1つ消したよ。大きさはどうなる？</p><div class="hero">${a} → ${b}</div>`+
  choices(['同じ','変わる'],same?0:1,a+band(a,Math.max(a,b))+b+band(b,Math.max(a,b))+(same?'小数部分の右はしの0は消しても同じ。':'0を消すと、ほかの数字の位が変わったよ。'))
 }
 if(k===1)return '<p>1を100等分したよ。タップやドラッグで塗ろう。</p><output id="fraction"></output><div id="hundred">'+seq(100).map(n=>`<button aria-label="${n+1}マス目" aria-pressed="false"></button>`).join('')+'</div>'+[10,25,50,75,100].map(n=>B(n+'マス','fillGrid('+n+')')).join(' ')
 if(k===2){
  const [op,x]=[['×',.5],['÷',.5],['×',2],['÷',2],['×',1],['÷',1]][j%6],z=op==='×'?6*x:6/x
  return '<p>答えは6とくらべてどうなる？</p><div class="hero">6 '+op+' '+x+'</div>'+
   choices(['小さい','同じ','大きい'],Math.sign(z-6)+1,'もとの数 6'+band(6,12)+'答え '+z+band(z,12)+(op==='÷'?'6の中に '+x+' が '+z+' 個入るよ。':'6 の '+x+' 倍は '+z+' だよ。'))
 }
 if(k===3){
  const [a,from,to,r]=conversions[j%conversions.length],z=f(a*r),op=r<1?'÷ '+1/r:'× '+r
  return `<div class="hero">${a} ${from} ＝ □ ${to}</div>`+numberTask(z,to,'小数点を'+(r<1?'左':'右')+'に'+Math.abs(Math.log10(r))+'つ動かそう。',a+' '+op+' ＝ '+z+' '+to)
 }
 if(k===4){
  const [text,unit,z,why,hint,n]=stories[j%stories.length]
  return '<h3>'+text+'</h3><div class="tape">'+seq(n).map(i=>'<i class="'+(j%4===1&&i>=7?'cut':'')+'"></i>').join('')+'</div><p>1区切りは '+['0.2 L','0.1 m','0.5 m','0.3 L'][j%4]+'</p>'+numberTask(z,unit,hint,why)
 }
 const lo=[300,310,700,710][j%4],step=j%2?1:10
 lesson={lo,step,picks:new Set()}
 return `<h3>${lo/1000} と ${(lo+10*step)/1000} の間の数を3つ見つけよう。</h3>
 <div class="bar"><b>${lo/1000}</b><b>${(lo+10*step)/1000}</b></div>
 <div class="ticks">${seq(11).map(n=>B('│','markBetween(this,'+n+')')).join('')}</div><p>目盛りをタップしよう。1目盛りは ${step/1000} だよ。</p>`+(!(j%2)?B('左から2番目の区間を拡大','lab(5,taskIndex+1)'):'')
}
function markBetween(el,n){
 if(!n||n===10){$('#reaction').textContent='両はしは入れずに選ぼう。';return}
 el.classList.add('on');lesson.picks.add((lesson.lo+n*lesson.step)/1000)
 $('#reaction').textContent=[...lesson.picks].join('、')+(lesson.picks.size>=3?'　発見できたね！':'')
}
function setupGrid(){
 const grid=$('#hundred')
 grid.onpointerdown=e=>{
  if(e.target.tagName!=='BUTTON')return
  paintValue=e.target.getAttribute('aria-pressed')!=='true'
  grid.setPointerCapture(e.pointerId);paint(e.target)
 }
 grid.onpointermove=e=>{if(grid.hasPointerCapture(e.pointerId))paint(document.elementFromPoint(e.clientX,e.clientY))}
 grid.onclick=e=>{if(!e.detail&&e.target.tagName==='BUTTON'){paintValue=e.target.getAttribute('aria-pressed')!=='true';paint(e.target)}}
 fillGrid(25)
}
function paint(el){
 if(el?.parentElement!==$('#hundred'))return
 el.setAttribute('aria-pressed',paintValue);updateFraction()
}
function fillGrid(n){
 ;[...$('#hundred').children].forEach((b,j)=>b.setAttribute('aria-pressed',j<n));updateFraction()
}
function updateFraction(){
 const n=document.querySelectorAll('#hundred [aria-pressed=true]').length
 const gcd=(a,b)=>b?gcd(b,a%b):a,d=gcd(n,100)
 $('#fraction').textContent=n/100+' ＝ '+n+'/100'+(d>1?' ＝ '+(d===100?n/100:n/d+'/'+100/d):'')+' ＝ '+n+'%'
}

function shareLab(){share({lab:labIndex,task:taskIndex})}
function share(params){
 const url=new URL(location.protocol==='file:'?'https://meta-masa.github.io/Decimal_Lab/':location.href)
 url.hash='';url.search=new URLSearchParams(params)
 const qr=qrcode(0,'M');qr.addData(url.href);qr.make()
 $('#sharing')?.remove()
 studio.insertAdjacentHTML('beforeend',`<div id="sharing">${qr.createSvgTag(5,20)}
 <input readonly aria-label="問題のURL" value="${safeText(url.href).replaceAll('"','&quot;')}">${B('コピー','copyLink(this)')}<small>このリンクで同じ問題を開けます。記録や回答は含みません。</small></div>`)
 $('#sharing').scrollIntoView({block:'nearest'})
}
async function copyLink(btn){
 const input=$('#sharing input');input.select()
 try{await navigator.clipboard.writeText(input.value);btn.textContent='コピーしました'}catch{btn.textContent='選択したURLをコピーしてね'}
}
start(0)
const route=new URLSearchParams(location.search)
if(route.has('s'))openItem({page:+route.get('p'),m:+route.get('k'),limit:+route.get('n'),u:+route.get('b'),seed:+route.get('s'),itemIndex:+route.get('j'),formula:route.get('eq')})
else if(/^[0-5]$/.test(route.get('lab'))&&/^\d{1,8}$/.test(route.get('task')||'0'))lab(+route.get('lab'),+route.get('task'))
