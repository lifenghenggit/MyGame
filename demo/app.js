const $=s=>document.querySelector(s)
const modal=$('dialog')
const tabs=['街头','小弟','地盘','成长']
const saveKey='catstreet-v91'
let baseline,blocked=false,writable=false,leaving=false,releaseLock
let region=0,districts=[],page=0,pool,refresh,hiddenAt=null

function guard(message,damaged=false){
  blocked=true
  writable=false
  const box=$('#saveGuard')||document.body.appendChild(document.createElement('dialog'))
  box.id='saveGuard'
  box.oncancel=e=>e.preventDefault()
  box.innerHTML='<h2>已暂停游戏</h2><p></p><button class="full cta">重新读取存档</button>'
  box.querySelector('p').textContent=message
  box.querySelector('button').onclick=()=>location.reload()
  if(damaged){
    const button=box.appendChild(document.createElement('button'))
    button.id='discardSave'
    button.className='full'
    button.textContent='备份异常存档并重新开始'
    button.onclick=()=>resetSave(true)
  }
  if(!box.open)box.showModal()
}
function conflict(){
  guard('其他页面正在使用或已更新存档。请关闭其他猫街页面，再读取最新进度。')
}
function currentSave(){
  if(localStorage.getItem(saveKey)===baseline)return true
  conflict()
  return false
}
function resetSave(damaged){
  if(leaving||(!damaged&&!writable))return
  if(!confirm(damaged?'将异常存档备份在本机并重新开始？':'清空当前进度，重新开始？'))return
  try{
    if(!currentSave())return
    if(damaged){
      let key=saveKey+'.damaged'
      if(localStorage.getItem(key)!==null)key+='.'+Date.now()
      localStorage.setItem(key,baseline)
      if(localStorage.getItem(key)!==baseline||!currentSave())return
    }
    localStorage.removeItem(saveKey)
  }catch{
    guard('备份或清空失败，未重新开始。请检查浏览器存储权限与可用空间。')
    return
  }
  leaving=true
  location.reload()
}
function validSave({game:d,districts,region}){
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const cat=c=>object(c)&&typeof c.name==='string'&&Number.isFinite(c.hp)&&Number.isFinite(c.atk)
  const natural=n=>Number.isSafeInteger(n)&&n>=0
  if(!object(d)||!Number.isFinite(d.savedAt)||!Number.isFinite(d.fish)||!natural(d.serial))return false
  if(!cat(d.hero)||!natural(d.hero.level)||!d.hero.level||
    !Array.isArray(d.hero.skills)||!Array.isArray(d.hero.equipped))return false
  // 旧版没有的新字段仍由 restore 补齐，已存在的字段检查类型。
  if(!object(d.records)||!object(d.totals))return false
  for(const key of ['album','traits','seen','quests','kingBest']){
    if(key in d.records&&!object(d.records[key]))return false
  }
  if(!Array.isArray(d.cats)||!d.cats.every(c=>cat(c)&&natural(c.id)))return false
  const ids=new Set(d.cats.map(c=>c.id))
  if(ids.size!==d.cats.length||!Array.isArray(d.squad)||!d.squad.every(id=>ids.has(id)))return false
  if(!Array.isArray(d.lands)||d.lands.length!==config.streets.length)return false
  for(const l of d.lands){
    if(!object(l)||(l.worker!=null&&!ids.has(l.worker)))return false
    if(l.owned&&(!natural(l.rank)||!Number.isFinite(l.fame)||!Number.isFinite(l.updated)))return false
  }
  if(!natural(region)||!config.regions[region]||!Array.isArray(districts)||!districts[region])return false
  return districts.every(a=>a===null||(Number.isFinite(a.refresh)&&Array.isArray(a.pool)&&
    a.pool.every(c=>c===null||cat(c))))
}
function readGame(){
  const game=createGame(config)
  try{baseline=localStorage.getItem(saveKey)}
  catch{
    guard('无法读取本机存档，请检查浏览器存储权限。')
    return game
  }
  if(baseline===null)return game
  try{
    const saved=JSON.parse(baseline)
    if(!validSave(saved))throw Error('invalid save')
    game.restore(saved.game,Date.now())
    ;({districts,region}=saved)
    ;({pool,refresh}=districts[region])
    return game
  }catch{
    guard('无法读取存档，原始数据已保留。可重试，或备份后从头开始。',true)
    return createGame(config)
  }
}
const g=readGame()
const {hero,cats,squad,lands}=g
function save(){
  if(!writable||leaving)return
  districts[region]={pool,refresh}
  try{
    const next=JSON.stringify({game:g.snapshot(hiddenAt??Date.now()),districts,region})
    if(!currentSave())return
    localStorage.setItem(saveKey,next)
    baseline=next
  }catch{
    guard('无法保存进度，请检查存储权限与剩余空间。重新读取会丢失未保存的进度。')
  }
}
function spawnBatch(batch){
  pool=batch??g.streetBatch(region)
  refresh=Date.now()+config.refreshMs
}
const face=c=>'<span aria-hidden="true" class="cat" style="--fur:'+(c.color||'#baa693')+'">ˋᴥˊ</span>'
const label=c=>c.name+(c.id?' #'+c.id:'')
const stats=c=>'血 '+c.hp+' · 攻 '+c.atk+(c.pass?' · 退场传攻 +'+c.pass:c.burst?' · 首击 +'+c.burst:'')
const lineup=()=>[...squad,hero].map(label).join(' → ')
const row=body=>'<div class="row">'+body+'</div>'
const card=body=>'<section class="card">'+body+'</section>'
function btn(title,cmd,arg='',style='',disabled=false){
  return '<button data-cmd="'+cmd+'" data-arg="'+arg+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+title+'</button>'
}
let feedbackTimer
function feedback(message=''){
  const note=$('#feedback')
  clearTimeout(feedbackTimer)
  note.hidden=!message
  note.textContent=message
  if(message)feedbackTimer=setTimeout(()=>{note.hidden=true},2000)
}
function sheet(title,body,back='close',arg=''){
  popup('<div class="sheetHead"><h2>'+title+'</h2>'+btn('返回',back,arg)+'</div>'+body)
}
function popup(html){
  feedback()
  modal.innerHTML=html
  modal.setAttribute('aria-label',modal.querySelector('h2')?.textContent||'猫街 King')
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
let boxDay
function updateBox(){
  boxDay=g.knitted()
  const {fur,sweaters}=g.records
  const ready=!boxDay&&fur>=config.knitting.cost
  $('#boxCount').textContent=sweaters?'毛衣 ×'+sweaters:ready?'可织毛衣':'猫毛盒 · '+fur+' ›'
  $('#furBox').classList.toggle('ready',ready||sweaters>0)
}
function showBox(message=''){
  const {cost,reward}=config.knitting
  const {fur,sweaters}=g.records
  const done=g.knitted()
  sheet('猫毛收纳盒',
    (message?'<p class="preview" role="status">'+message+'</p>':'')+
    '<section class="wool">'+row('<h2>今日织衣</h2><b>'+fur+' 份猫毛</b>')+
    '<progress value="'+Math.min(cost,fur)+'" max="'+cost+'"></progress>'+
    '<small>每件消耗 '+cost+' 份 · 每天限织 1 件</small>'+
    btn(done?'今天已织好，明天再来':fur<cost?'还差 '+(cost-fur)+' 份猫毛':'织一件毛衣','knit','','full cta',done||fur<cost)+'</section>'+
    row('<b>毛衣 × '+sweaters+'</b><span>每件 '+reward+' 条小鱼干</span>')+
    btn('兑换 1 件 · +'+reward+' 小鱼干','exchange','','full dark',!sweaters)+
    '<small>单挑、团战和奇遇每次结算得 1 份。阿橘升级，以及技能学习、升阶和觉醒也各得 1 份。每天零点恢复织衣机会，猫毛和毛衣都能留到明天。</small>')
}
function balance(){
  updateBox()
  const button=$('#offline')
  button.hidden=button.disabled=!g.bank
  $('#profile').textContent='阿橘 Lv.'+hero.level
  button.textContent=g.bank?'领取离线收益 · '+offlineTotal()/100+' 小鱼干':'暂无离线收益'
  $('#money').textContent='小鱼干 '+g.fish
}
const chapterName=t=>(t.chapter===6?'终章':'第'+(t.chapter+1)+'章')+' · '+t.title
const prize=t=>t.fish+' 小鱼干'+(t.medal?' ＋「'+t.medal+'」纪念章':'')
const taskLabels={
  first:'点街猫，赢下单挑',grow:'升级阿橘',friends:'收服猫小弟',party:'小弟上阵',
  alley:'满编挑战纸箱巷',work:'派遣闲置小弟',rare:'收服金色中级猫',wear:'装备主角技能',
  rank:'赢得立威',expand:'占领地盘',old:'占齐老街区',six:'累计占领地盘',
  crown:'击败初代猫王',solo:'阿橘独战老街三头领'
}
function taskGuide(){
  const task=g.missions().find(t=>!t.claimed)
  if(!task)return btn('主线完成 · 纪念章 7/7 ›','chapters','','chapter')
  const label=task.to==='work'&&!cats.some(g.idle)&&!task.done?
    '先下阵或收服一只猫':taskLabels[task.id]||task.name
  return btn(label+' <span>'+task.value+'/'+task.need+' ›</span>','chapters','','chapter')+
    btn(task.done?'领取 +'+task.fish:'前往',task.done?'claimTask':'navigate',task.id,task.done?'cta':'')
}
function chapters(){
  const list=g.missions(), active=list.find(t=>!t.claimed)
  const earned=list.filter(t=>t.claimed&&t.medal).length
  sheet('主线 · 纪念章 '+earned+'/'+config.chapters.length,
    '<p>统治力 '+cats.length+'/'+g.authority().limit+' · 可以自由探索，提前达成也算。按顺序手动领奖，每章最后一项附赠纪念章。</p>'+
    config.chapters.map(([,medal],i)=>{
      const items=list.filter(t=>t.chapter===i), complete=items.every(t=>t.claimed)
      return '<details '+(i===active?.chapter?'open':'')+'><summary>'+chapterName(items[0])+'　'+
        (complete?'✓ 已领取':items.filter(t=>t.claimed).length+'/'+items.length)+'</summary>'+
        '<p class="preview">'+(complete?'★ 已获得':'☆ 章节纪念章')+' · '+medal+'</p>'+
        items.map(t=>'<div class="entry"><b>'+t.name+'</b> · '+(t.claimed?'已领取':t.done?'已达成':t.value+'/'+t.need)+
          '<p>'+t.hint+'</p><small>奖励 '+prize(t)+'</small>'+
          (t===active?btn(t.done?'领取':'前往',t.done?'claimTask':'navigate',t.id,'full cta'):'')+'</div>').join('')+'</details>'
    }).join(''))
}
function switchRegion(i){
  if(i===region||!g.unlocked(i))return
  districts[region]={pool,refresh}
  region=i
  const area=districts[i]
  if(!area || area.refresh<=Date.now())spawnBatch()
  else {pool=area.pool;refresh=area.refresh;g.restoreStreet(pool,region)}
}
function navigate(id){
  const task=g.missions().find(t=>!t.claimed)
  if(!task||task.id!==id)return render()
  const to=task.to
  if(to==='throne')return throne()
  let target
  if(to==='growth'){filter='全部';render(3)}
  else if(to==='team'||(to==='work'&&!cats.some(g.idle))){rosterTag='全部';render(cats.length?1:0)}
  else if(to==='street'){
    if(id==='rare'&&!pool.some(c=>c?.grade==='中级')){
      const found=districts.findIndex(d=>d?.refresh>Date.now()&&d.pool.some(c=>c?.grade==='中级'))
      if(found>=0)switchRegion(found)
    }
    render(0)
    target=$('#map')
  }else{
    const i=lands.findIndex(l=>to==='alley'?l===lands[0]:to==='rank'?l.owned&&!g.permanent(l):to==='work'?l.owned&&!l.worker:!l.owned)
    if(i>=0)switchRegion(lands[i].region)
    render(2)
    target=$('main [data-cmd="'+({work:'assign',rank:'rank'}[to]||'fight')+'"][data-arg="'+i+'"]')?.closest('.card')
  }
  ;(target||$('main')).scrollIntoView({block:'nearest'})
}
function receiveTask(id){
  const task=g.claimTask(id)
  render()
  if(!task)return
  if(task.medal)return popup('<div class="royal"><h2>★ '+task.medal+'</h2><p>'+chapterName(task)+' · 已完成</p></div>'+
    '<p>获得 '+task.fish+' 小鱼干，纪念章已收藏。</p>'+
    row(btn('查看章节','chapters')+btn(task.chapter===6?'自由探索':'继续','close','','cta')))
  feedback('任务奖励 +'+task.fish+' 小鱼干')
}
const newTag='<span class="newTag">新</span>'
function tip(selector,kind,text){
  const el=$(selector)
  if(!el)return
  if(!kind){
    delete el.dataset.tip
    el.removeAttribute('aria-description')
    el.removeAttribute('title')
    return
  }
  el.dataset.tip=kind
  el.title=text
  el.setAttribute('aria-description',text)
}
function updateTips(){
  const {growth,areas,books}=g.hints()
  const raids=areas.flatMap(a=>a.raids)
  const newAreas=areas.filter(a=>a.fresh)
  const fresh=growth.filter(h=>h.fresh)
  tip('nav [data-arg="0"]',page!==0&&page!==1&&(books.album.due||books.traits.due)&&'reward','有收集奖励待领取')
  tip(page===2?'.district summary':'nav [data-arg="2"]',raids.length?'raid':newAreas.length&&'growth',
    raids.length?raids.join('、')+' 遭到入侵':'新区域 · '+newAreas.map(a=>a.name).join('、'))
  tip('nav [data-arg="3"]',page!==3&&fresh.length&&'growth',fresh.map(h=>h.text).join('、'))
  areas.forEach((a,i)=>tip('main [data-cmd=region][data-arg="'+i+'"]',
    a.raids.length?'raid':a.fresh&&'growth',a.raids.length?a.raids.join('、')+' 遭到入侵':'新区域已开放'))
}
function explainTips(){
  popup('<h2>提示说明</h2><div id="tipsHelp">'+
    row('<i class="dot"></i>红点 · 街头有收集奖励待领取')+
    row('<i class="dot growth"></i>黄点 · 新技能、觉醒、技能槽或区域，查看后消失')+
    row('<i class="dot raid">!</i>入侵 · 前往地盘迎战，解除后消失')+
    row(newTag+'新收集的猫小弟或天赋')+row('✦　街头有奇遇，可以稍后再玩')+'</div>'+
    btn('知道了','close','','full dark'))
}
function growthLinks(){
  const items=g.growthHints().filter(h=>h.id!=='slots'||h.fresh)
  if(!items.length)return ''
  const links='<div class="hintList">'+items.map(h=>btn(h.text+' ›','locate',h.id)).join('')+'</div>'
  return items.length<=3?links:'<details data-preview="growthLinks"><summary>成长机会 · '+items.length+' 项，点击查看</summary>'+links+'</details>'
}
let rematchTarget=null
// 只在当前会话记忆页面位置，跨区分别记录。
const views=new Map()
let currentView
function render(next=page,restoreScroll=false){
  if(next!==1)rematchTarget=null
  if(currentView){
    const opened=[...document.querySelectorAll('main details[data-preview][open]')]
    views.set(currentView,{y:scrollY,open:opened.map(d=>d.dataset.preview)})
  }
  const key=next===0||next===2?next+':'+region:String(next)
  const view=views.get(key)
  const y=currentView===key||restoreScroll?view?.y||0:0
  currentView=key
  page=next
  document.body.dataset.region=region
  if(page===0||page===2)g.viewHints('area',region)
  balance()
  $('#guide').innerHTML=taskGuide()
  const count=config.monarchs.length
  $('#throne').innerHTML='♛ 猫王殿'+(g.records.kingCleared===count?'<small>无尽 '+g.records.endlessBest+'</small>':'')
  $('nav').innerHTML=tabs.map((n,i)=>btn(i===0&&page!==0&&g.records.events.items.length?'街头 ✦':n,'go',i,i===page?'active':'')).join('')
  $('main').innerHTML=[street,roster,territory,growth][page]()
  if(page===3&&!modal.open&&!document.hidden&&!$('details[data-preview="growthLinks"]'))g.viewHints('growth')
  updateTips()
  save()
  for(const el of document.querySelectorAll('main details[data-preview]')){
    if(view?.open.includes(el.dataset.preview))el.open=true
  }
  window.scrollTo(0,y)
}
function countdown(now){
  const seconds=Math.max(0,Math.ceil((refresh-now)/1000))
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function regionBar(){
  const owned=lands.filter(l=>l.region===region&&l.owned).length
  return '<details class="district"><summary>'+config.regions[region]+' · '+owned+'/3<small>切换区域</small></summary>'+row(config.regions.map((name,i)=>{
    const area=lands.filter(l=>l.region===i)
    const info=!g.unlocked(i)?'未开放':area.some(l=>l.raid)?'有入侵':
      i>0&&!g.records.seen['area:'+i]?'新开放':area.filter(l=>l.owned).length+'/3'
    return btn(name+'<br>'+info,'region',i,region===i?'dark':'',!g.unlocked(i))
  }).join(''))+'<small>占齐本区 3 块地盘即可开放下一区，无需立威满级。</small></details>'
}
function prizeLabel(kind){
  const {fresh,due}=g.bookHint(kind)
  const labels=[fresh.length?newTag:'',due&&!g.pending?'<span class="bonus">可领 '+due+' 条</span>':''].filter(Boolean)
  return labels.length?'<br>'+labels.join(' '):''
}
function collectionPanel(kind,received=0){
  const {each,milestones,due,paid}=g.collection(kind)
  const complete=kind==='album'&&milestones.every(m=>m.done)
  return (received?'<p class="preview" role="status">已领取 '+received+' 条小鱼干</p>':'')+
    (complete?'<div class="royal">★ 全图鉴称号 · 猫街收藏家</div>':'')+
    (due&&!g.pending?btn('一键领取 · '+due+' 小鱼干','collection',kind,'full cta'):'')+
    '<details><summary>每新点亮一项 +'+each+' · 额外奖励</summary>'+
    milestones.map(m=>row('<span>'+(m.done?'✓ ':'○ ')+m.name+' '+m.value+'/'+m.need+'</span><b>+'+m.fish+'</b>')).join('')+
    '<small>已领取 '+paid+' 条。重复收服不重复奖励。'+(kind==='album'?'集齐 39 项解锁称号「猫街收藏家」。':'')+'</small></details>'
}
function eventStrip(){
  const items=g.records.events.items
  const icons={fish:'🐟',box:'📦',mouse:'🐭',market:'🏮'}
  return items.length?'<div class="surprises">'+items.map(e=>btn(icons[e.kind]+' '+config.encounters.types[e.kind][0]+(e.game?' · 继续':'')+' ›','event',e.id)).join('')+'</div>':
    ''
}
const mini=config.encounters
function openEvent(id){
  const e=g.records.events.items.find(x=>x.id===id)
  if(!e)return
  if(e.game)return runEvent(id)
  const [name,desc]=mini.types[e.kind]
  const guide={
    fish:mini.hunt.limit/1000+' 秒内找出 '+mini.hunt.count+' 条，点错扣 '+mini.hunt.penalty/1000+' 秒。',
    mouse:'展示后交换 '+mini.shuffle.steps+' 次，认准位置再选。',
    market:mini.sale.rounds+' 轮，每轮拍铃一次。收益为全城约一分钟驻守收入的 50%～125%，基准至少 '+e.rewards[0]+' 条。'
  }
  const actions=e.kind==='box'?row([0,1,2].map(i=>btn('📦 '+(i+1),'playEvent',id+','+i,'cta')).join('')):
    '<div class="preview">'+guide[e.kind]+'</div><small>每件奇遇只结算一次，离开后计时继续。失误也有保底。</small>'+
    btn('开始挑战','startEvent',id,'full cta')
  popup('<h2>'+name+'</h2><p>'+desc+'</p>'+(e.bonus?'<small>成长加成 · '+(e.kind==='market'?'保底基准':'基础奖励')+'已加 '+e.bonus+' 条</small>':'')+actions+btn('稍后再来','close','','full'))
}
const furGain='<small class="furGain">猫毛 +1</small>'
function eventResult(result){
  render()
  popup('<h2>街头奇遇 · +'+result.reward+' 小鱼干</h2>'+furGain+
    (result.message?'<p>'+result.message+'</p>':'')+'<p>余额 '+g.fish+'</p>'+btn('返回街头','close','','full cta'))
}
function fishIcon(whole){
  return '<svg viewBox="0 0 44 32" aria-hidden="true" fill="'+(whole?'#ffbd43':'#fffdf4')+
    '" stroke="'+(whole?'#8a470d':'#586f6b')+'" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+
    '<path d="M11 16 3 8v16z"/>'+
    (whole?'<path d="M10 16Q25 -4 41 16Q25 36 10 16Z"/><path d="M30 8Q24 16 30 24" fill="none"/>':
    '<path d="M11 16H32M15 16l4 -7M15 16l4 7M22 16l4 -7M22 16l4 7" fill="none"/><path d="M30 8Q38 9 41 16Q38 23 30 24Z"/>')+
    '<circle cx="35" cy="15" r="1.2" fill="#263830"/></svg>'
}
function runEvent(id){
  const e=g.records.events.items.find(x=>x.id===id)
  const game=g.startEvent(id)
  if(!game)return
  save()
  popup('<h2>'+mini.types[e.kind][0]+'</h2><div id="challenge"></div>'+btn('暂时离开 · 继续计时','close','','full'))
  const area=$('#challenge')
  let finished=false
  function act(choice){
    if(finished||!modal.open||!area.isConnected)return
    const result=g.playEvent(id,choice)
    if(!result)return
    if(result.more){save();draw(g.eventFrame(e,Date.now()));return}
    finished=true
    eventResult(result)
  }
  const draw=e.kind==='mouse'?shuffleBoard(area,e,act):e.kind==='fish'?huntBoard(area,game,act):saleBoard(area,game,act)
  function frame(){
    if(finished||!modal.open||!area.isConnected)return
    draw(g.eventFrame(e,Date.now()))
    if(!finished)requestAnimationFrame(frame)
  }
  frame()
}
function shuffleBoard(area,e,act){
  area.innerHTML='<b></b><div class="crates"></div><div class="row guesses"></div>'
  const crates=area.querySelector('.crates'),label=area.querySelector('b')
  const boxes=[0,1,2].map(()=>{
    const box=document.createElement('span')
    crates.append(box)
    return box
  })
  const guesses=boxes.map((_,i)=>{
    const button=document.createElement('button')
    button.textContent=(i+1)+' 号'
    button.onclick=()=>act(i)
    area.querySelector('.guesses').append(button)
    return button
  })
  return ({show,step,ready})=>{
    label.textContent=show?'记住小鱼干的位置':ready?'猜一猜，鱼干在哪个盒子？':'盯紧盒子…'
    const order=[0,1,2]
    for(const [a,b] of e.game.moves.slice(0,Math.max(0,Math.floor(step)))){
      ;[order[a],order[b]]=[order[b],order[a]]
    }
    const [a,b]=e.game.moves[Math.floor(step)]||[]
    const t=step-Math.floor(step)
    order.forEach((box,i)=>{
      const el=boxes[box],to=i===a?b:i===b?a:i
      const x=i+(to-i)*(.5-.5*Math.cos(t*Math.PI))
      const y=(i===a?-1:i===b?1:0)*Math.sin(t*Math.PI)*34
      el.style.transform='translate('+x*100+'%,'+y+'px)'
      el.style.zIndex=i===a?2:1
      el.classList.toggle('revealed',show&&box===e.slot)
      guesses[i].disabled=!ready
    })
  }
}
function huntBoard(area,game,act){
  area.innerHTML='<div class="row"><b></b><span></span></div><progress max="'+mini.hunt.limit+'"></progress><div class="bones"></div>'
  const cells=Array.from({length:mini.hunt.cells},(_,i)=>{
    const button=document.createElement('button'),whole=game.targets.includes(i)
    button.innerHTML=fishIcon(whole)
    button.setAttribute('aria-label',whole?'小鱼干':'鱼骨')
    button.onclick=()=>act(i)
    area.querySelector('.bones').append(button)
    return button
  })
  return ({left,found})=>{
    if(!left)return act(null)
    area.querySelector('b').textContent='已找到 '+found+' / '+game.targets.length
    area.querySelector('span').textContent=(left/1000).toFixed(1)+' 秒'
    area.querySelector('progress').value=left
    for(const i of game.picked)if(!cells[i].disabled){
      cells[i].disabled=true
      cells[i].textContent=game.targets.includes(i)?'✓':'−'+mini.hunt.penalty/1000
    }
  }
}
function saleBoard(area,game,act){
  const {rounds,hit,perfect}=mini.sale
  area.innerHTML='<div class="row"><b></b><small>基准 '+game.base+' 条</small></div>'+
    '<div class="saleTrack"><div class="hitZone"></div><div class="goldZone"></div><i></i></div>'+
    '<div class="row results"></div><button class="full cta">拍铃成交</button>'
  const button=area.querySelector('button')
  const center=(selector,x,width)=>{const el=area.querySelector(selector);el.style.left=(x-width)+'%';el.style.width=2*width+'%'}
  return ({round,pos,done})=>{
    if(done)return act(null)
    area.querySelector('b').textContent='第 '+(round+1)+' / '+rounds+' 单'
    center('.hitZone',game.targets[round],hit)
    center('.goldZone',game.targets[round],perfect)
    area.querySelector('i').style.left=pos+'%'
    const mark=game.scores[round]
    button.disabled=mark!=null
    button.textContent=mark==null?'拍铃成交':['错过了','成交！','完美成交！'][mark]
    button.onclick=()=>act(round)
    area.querySelector('.results').textContent=game.targets.map((_,i)=>['错过','成交','完美'][game.scores[i]]||(i<round?'错过':'待拍')).join('　·　')
  }
}
function readBook(kind){
  const fresh=g.bookHint(kind).fresh
  g.viewHints(kind)
  if(!g.pending)render()
  else save()
  return fresh
}
function books(){
  return row(btn('猫小弟图鉴 · '+Object.keys(g.records.album).length+'/39'+prizeLabel('album'),'album')+traitButton())
}
function album(received=0){
  const fresh=readBook('album')
  const seen=g.records.album
  const colors=new Map([...config.breeds,...config.visitors.flat(),...lands.map(l=>[l.boss.name,l.boss.color])])
  const pages=g.albumDistricts().map(({name,keys,value,need,fish,done})=>{
    const entries=keys.map(key=>{
      const count=cats.filter(c=>c.grade+c.name===key).length
      const mark=fresh.includes(key)?newTag:seen[key]?'✓':'○'
      const breed=key.slice(2)
      return '<div class="specimen '+(seen[key]?'collected':'missing')+'">'+face({color:colors.get(breed)})+
        '<div><b>'+breed+'</b><small>'+mark+' '+key.slice(0,2)+'</small></div>'+
        '<span>'+(seen[key]?'持有 '+count+' 只':'未收集')+'</span></div>'
    })
    return card(row('<h2>'+name+'</h2><b>'+value+' / '+need+'</b>')+
      '<small>'+(done?'✓ 已集齐，计入图鉴奖励':'集齐本区')+' +'+fish+' 小鱼干</small>'+entries.join(''))
  })
  sheet('猫小弟图鉴 · '+Object.keys(seen).length+'/39',
    '<small>✓ 曾收服 · 灰色为未收集。放走或遣散后仍保留图鉴，持有数含上阵和驻守。</small>'+
    collectionPanel('album',received)+pages.join(''))
}
const traitNames=Object.keys(config.talents)
const traitType=name=>config.workTraits.includes(name)?'驻守':'战斗'
const traitCount=(names=traitNames)=>names.filter(name=>g.records.traits[name]).length+'/'+names.length
const traitButton=()=>btn('天赋说明 · '+traitCount()+prizeLabel('traits'),'traits','','full')
function showTraits(received=0){
  const fresh=readBook('traits')
  const groups=['战斗','驻守'].map(type=>{
    const names=traitNames.filter(name=>traitType(name)===type)
    return '<h3>'+type+'天赋 · '+traitCount(names)+'</h3>'+names.map(name=>{
      const seen=g.records.traits[name]
      const count=cats.filter(c=>c.talent===name).length
      return '<div class="entry">'+row('<b class="'+(seen?'lit':'')+'">'+(fresh.includes(name)?newTag+' ':seen?'✓ ':'○ ')+name+'</b><small>'+
        (seen?'已收集 · 持有 '+count+' 只':'未收集')+'</small>')+'<p>'+config.talents[name]+'</p></div>'
    }).join('')
  })
  sheet('天赋说明 · '+traitCount(),
    '<small>收服即点亮，放走或遣散后仍保留记录。</small>'+collectionPanel('traits',received)+groups.join(''),g.pending?'pendingTag':'close',pendingTag)
}
function street(){
  const spots=pool.map((c,i)=>!c?'<div class="walk"><small>空位 · 待刷新</small></div>':'<div class="walk" style="animation-delay:-'+i*.8+'s">'+
    btn(face(c)+'<br>'+c.name+' · '+c.grade+'<small class="badge">'+(g.captureInfo(c,region).direct?'👑 ':'')+c.talent+'</small><small>血 '+c.hp+'　攻 '+c.atk+'</small>','meet',i,c.grade==='中级'?'rare':'')+'</div>')
  spots.splice(2,0,'<div class="walk">'+face(hero)+'<br><b>阿橘 · 我</b><br>Lv.'+hero.level+'</div>')
  return regionBar()+'<div id="events">'+eventStrip()+'</div>'+row('<h2>街头寻猫</h2><small><span id="seconds">'+countdown(Date.now())+'</span> 后刷新</small>')+
    (pool.some(c=>c?.grade==='中级')?'<b>★ 稀有中级猫出现！点金色猫查看专长。</b>':'')+
    '<div id="map">'+spots.join('')+'</div>'+
    books()+
    row('<small>'+(g.firstMediumDue()?'首只中级猫保底中':g.batchesLeft(region)!==null?'中级基础概率 · 每只 '+g.rarePercent()+'%':'首次占地必出中级猫')+'</small>'+btn('▶ 模拟广告刷新','ad'))+
    '<p>'+(g.firstMediumDue()?'首次收服前，每批固定有 1 只中级猫，失败立即换一只。':g.batchesLeft(region)===null?'首次占地前，凑不齐 3 只就免费补普通猫。打赢头领后刷新中级猫！':g.batchesLeft(region)===1?'下批必出 1 只中级猫':'再刷新 '+g.batchesLeft(region)+' 批内必出中级猫')+'</p>'+
    (!g.firstMediumDue()&&g.batchesLeft(region)!==null?'<small>初始 2%，每多一块地盘 +4 个百分点，每 10 级 +2 个百分点，最高 20%。</small>':'')+
    prestigePanel()+card('<b>出战顺序</b><p>'+lineup()+'</p><small>阿橘 '+stats(hero)+' · 最后出场</small>')
}
function leadership(open=false){
  const {title,limit,goals}=g.authority()
  const next=goals.find(x=>!x.done)
  const hint=next?'下次扩容 · '+next.name+' '+next.value+'/'+next.need+'　+'+next.bonus:'扩容已完成'
  return '<details data-preview="capacity" '+(open?'open':'')+'><summary>'+title+' · 统治力 '+cats.length+'/'+limit+'<small>'+hint+'</small></summary>'+
    '<p>每只占 1 点，同品种最多 3 只。累计收服含放走，达标自动扩容。</p>'+
    goals.map(x=>'<div>'+(x.done?'✓ ':'○ ')+x.name+' '+x.value+'/'+x.need+'　+'+x.bonus+'</div>').join('')+'</details>'
}
let rosterTag='全部', pendingTag='全部', pendingSummary=''
function role(x){
  return squad.includes(x)?'上阵 #'+(squad.indexOf(x)+1):lands.find(l=>l.worker===x)?.name||'闲置'
}
function profile(c){
  return '<b>'+label(c)+' · '+c.grade+'</b><p>'+stats(c)+'</p>'+skillInfo(c)
}
function peers(c){
  const list=cats.filter(x=>x!==c&&x.name===c.name)
  return '<h3>已有同品种 · '+list.length+' 只</h3>'+list.map(x=>
    '<div>'+label(x)+' · '+x.grade+' · '+role(x)+'<br>'+stats(x)+' · '+x.talent+'</div>').join('')
}
function tagged(list,tag,cmd,draw){
  const tags=['全部',...new Set(list.map(x=>x.talent))]
  if(!tags.includes(tag))tag='全部'
  const visible=list.filter(x=>tag==='全部'||x.talent===tag)
  return '<div class="tags">'+tags.map(t=>btn(t,cmd,t,t===tag?'dark':'')).join('')+'</div>'+
    (tag==='全部'?'':'<small class="trait">'+tag+' · '+config.talents[tag]+'</small>')+
    visible.map(draw).join('')
}
function decide(summary='',tag='全部'){
  pendingSummary=summary
  pendingTag=tag
  const c=g.pending, same=g.count(c.name)>=config.cap
  const options=g.candidates().sort((a,b)=>Number(b.name===c.name)-Number(a.name===c.name))
  popup(summary+'<h2>'+(same?c.name+' 已有 3 只':'统治力已满')+'</h2>'+
    '新伙伴 · '+profile(c)+peers(c)+leadership()+traitButton()+
    btn('放走新伙伴 +'+config.refund,'release','','full')+
    '<h3>选择替换对象</h3>'+tagged(options,tag,'pendingTag',x=>
      card(role(x)+' · '+profile(x)+btn('对比 '+label(x),'compare',x.id,'full dark'))))
}
function compare(old){
  const c=g.pending
  const delta=n=>n>0?'+'+n:String(n)
  popup('<h2>替换对比</h2>'+card('原有 · '+role(old)+'<br>'+profile(old))+
    card('新伙伴 · '+profile(c))+'<b>生命 '+delta(c.hp-old.hp)+'　攻击 '+delta(c.atk-old.atk)+'</b>'+
    '<p>新伙伴继承原位置。放走 '+label(old)+'，返还 '+config.refund+' 小鱼干，无法撤销。</p>'+
    row(btn('返回选择','pendingTag',pendingTag)+btn('确认替换','replace',old.id,'cta')))
}
function teamButton(){
  return btn('一键上阵','autoTeam','','full cta',!squad.length&&!cats.some(g.idle))
}
function synergies(){
  const effects=[]
  const team=[...squad,hero]
  squad.forEach((c,i)=>{
    const next=team[i+1]
    const rate=({传功:60,倾囊相授:100})[c.talent]||0
    if(rate || c.pass)effects.push(label(c)+' 退场 → '+label(next)+' 攻击 +'+(Math.ceil(next.atk*rate/100)+(c.pass||0)))
    if(c.talent==='接棒')effects.push(label(c)+(i?' 接棒 · 攻击 +'+Math.ceil(c.atk*.8):' 首发无法接棒，试试后移'))
    if(c.talent==='护主')effects.push(label(c)+' 退场 → 阿橘护盾 +'+Math.ceil(hero.hp*.3))
    if(c.talent==='破甲')effects.push(label(c)+' 退场 → 留场对手承伤 +60%')
  })
  return effects.length?'<small class="trait">接力联动<br>'+effects.join('<br>')+'</small>':''
}
function roster(){
  const team=squad.map((c,i)=>'<div class="teamSlot">'+
    '<details data-preview="member'+c.id+'"><summary><b>'+(i+1)+'　'+label(c)+'</b> · '+c.talent+
    '<small>'+stats(c)+'</small></summary>'+skillInfo(c)+'</details>'+
    btn('前移','up',i,'',!i)+btn('下阵','out',i)+'</div>').join('')
  const retry=rematchTarget?btn('再战 · '+rematchTarget.name,'rematch','','full cta'):''
  const recruit=btn('去街头招募','go',0,'full cta')
  const advice='<details data-preview="rosterHelp"><summary>招募与成长规则</summary>'+
    '<p>收服后可上阵、派遣或遣散。同品种最多 3 只。升级阿橘会让普通 / 中级街猫至少达到其血攻的 70% / 85%。高级猫保底 85%，再按所属地盘立威等级加成。</p></details>'
  if(!cats.length)return retry+card('<h2>阿橘还缺三个伙伴</h2><p>点街猫赢下单挑，收服后就能上阵。</p>'+recruit)+leadership()+books()+advice
  return retry+row('<h2>上阵 '+squad.length+'/3 · 阿橘压轴</h2>'+teamButton())+
    team+synergies()+leadership()+books()+advice+
    '<h2>未上阵 · 天赋筛选</h2>'+tagged(cats.filter(c=>!squad.includes(c)),rosterTag,'rosterTag',c=>{
      const land=lands.find(l=>l.worker===c)
      return card(face(c)+'　<b>'+label(c)+' · '+c.grade+' '+g.count(c.name)+'/3</b><p>'+stats(c)+'</p>'+
        skillInfo(c)+(land?btn(land.name+' 经营中 · 去召回','go',2):row(btn('上阵','join',c.id,'dark',squad.length>=3)+btn('遣散 +'+config.refund,'drop',c.id))))
    })+btn('去街头招募','go',0,'full')
}
function skillInfo(c){
  const trait=c.talent? '<small class="trait">'+traitType(c.talent)+' · '+c.talent+' · '+config.talents[c.talent]+'</small>':''
  const a=config.bosses[c.name]
  const rare=c.grade==='中级'?'<small>中级接力专长 · '+config.rareSkills[g.specialty(c)]+'</small>':''
  return rare+trait+(a?'<small>战 · '+a[0]+'　'+a[1]+'<br>营 · '+a[2]+'　'+a[3]+'</small>':'')
}
function replayLabel(l){
  const wait=Math.ceil(((l.replayAt||0)-Date.now())/1000)
  return wait>0?'练习 '+wait+'s':'复战 +'+g.payout(l,'fight',Date.now())
}
function territory(){
  const priority=l=>l.raid?0:l.owned?2:1
  const order=lands.map((l,i)=>i).filter(i=>lands[i].region===region)
    .sort((a,b)=>priority(lands[a])-priority(lands[b]))
  const raids=lands.map((l,i)=>l.raid&&l.region!==region?btn('! '+l.name+' · '+l.raid+' ›','locateRaid',i):'').filter(Boolean)
  return regionBar()+row('<h2>全城地盘 '+lands.filter(l=>l.owned).length+'/9</h2>'+teamButton())+
    '<details data-preview="formation"><summary>出战 '+squad.length+'/3 · 查看阵容与装备</summary><p>'+lineup()+'</p><small>阿橘装备 · '+(hero.equipped.map(skillName).join('、')||'暂无，前往成长页装备')+'</small>'+synergies()+'</details>'+
    (raids.length?'<details><summary>其他区域有 '+raids.length+' 处入侵</summary>'+raids.join('')+'</details>':'')+
    order.map(i=>{
      const l=lands[i]
      const fixed=g.permanent(l)
      const boss=g.enemies(l,l.owned&&!fixed?'rank':'fight').at(-1)
      if(!l.owned)return card('<h2>'+l.name+'</h2><p>'+l.guards.length+' 名守卫 → '+boss.name+' · '+stats(boss)+'</p>'+
        '<p>'+['首战 · 上阵 '+squad.length+'/3。少于 3 只必败，满编必胜！首次占地免费刷新街头，首只中级猫收服前每批必出。','黑仔换敌首击很强，试试截击或护主。','刀哥击杀后变强，试试破甲配合重爪。','花姐能吸血，集中爆发。','先破盾再接重爪。','在第二击前击败闪电。','破甲可抵消铁壁。','别让白虎在半血下久战。','独眼能再起，留强力队员压轴。'][i]+'</p>'+btn('首胜 +'+g.payout(l,'fight')+' · 挑战 '+l.name,'fight',i,'full dark')+
        '<details data-preview="boss'+i+'"><summary>头领能力</summary>'+skillInfo(boss)+'</details>')
      const raid=l.raid?'<div class="alert"><b>'+l.raid+' 来袭 · '+({黑爪帮:'攻击 +25%',鱼骨帮:'生命 +25%',夜市帮:'多一名打手'}[l.raid])+'</b><p>威望受损，击退得 24 小鱼干，威望回满</p>'+btn('迎战入侵','raid',i,'full cta')+'</div>':''
      return card(row('<h2>'+l.name+'</h2><b>'+(fixed?'永久统治':'立威 '+l.rank+' / 5')+'</b>')+
        raid+'<div>威望 '+Math.floor(l.fame)+' / 100　<small>'+(fixed?'免受入侵':'每小时 −'+g.decay(l))+'</small><progress max="100" value="'+l.fame+'"></progress></div>'+
        '<p>'+(l.worker?label(l.worker)+' · 每 10 秒 +'+g.revenue(l)+' 小鱼干':'未派遣 · 暂无收入')+'</p>'+
        (fixed?'':'<small>下次立威 · '+boss.name+'　'+stats(boss)+'</small>')+
        row((fixed?'':btn('立威 +'+g.payout(l,'rank'),'rank',i,'dark'))+btn(replayLabel(l),'fight',i)+
          (l.worker?btn('召回','recall',i):btn('派遣','assign',i,'cta')))+
        (l.worker?skillInfo(l.worker):'')+
        '<small>每日 · '+l.boss.name+' '+stats(g.enemies(l,'daily').at(-1))+' · 再胜 '+(config.pity-(l.misses||0))+' 次内必得 · 失败消耗今日次数</small>'+
        btn(g.available(l)?'头领挑战 · '+l.boss.name:'头领挑战 · 明日再来','daily',i,'full',!g.available(l)))
    }).join('')+
    '<details data-preview="landRules"><summary>收服、每日挑战与立威规则</summary>首胜、立威 3 / 5 级必得头领，击退入侵有 5% 机会。每日挑战敌方血攻为首战的 1.6 倍，胜利 20% 收服，每地最多 5 胜必得。每地每天挑战一次，失败消耗次数。每次立威提升 20% 基础收益，对应头领血攻加成增加 3 个百分点，五级永久统治。</details>'+
    '<details><summary>威望与收益</summary>离线按驻守收益的 50% 结算，最多 8 小时，威望自然流失速度降至 25%，每地至多积压一次入侵。威望 100 / 80 / 50 / 30 / 1 / 0 对应收益 150% / 120% / 100% / 75% / 50% / 20%。入侵每 10～20 分钟随机出现，可先立威再迎战。各地复战每 30 秒可领奖一次，冷却中可免费练习。</details>'+
    (lands.some(l=>l.owned&&!g.permanent(l))?'<details><summary>试玩工具</summary>'+btn('推进威望与入侵 1 小时','advance')+'</details>':'')
}
function awakeningBox(id){
  const a=g.awakening(id)
  if(!a)return ''
  return '<div class="awaken"><b>'+a.name+' · '+(a.active?'已觉醒':'觉醒')+'</b><p>'+a.desc+'</p>'+
    (a.active?'':a.ready?btn('觉醒 '+a.name,'awaken',id,'full cta'):
    '<small>技能满级 · '+a.goals.map(([title,value,need])=>title+' '+value+'/'+need).join(' · ')+'</small>')+'</div>'
}
const skillName=id=>config.skills.find(s=>s[0]===id)[1]
function loadout(){
  const ids=hero.equipped
  const lines=[]
  if(ids.includes('revenge')&&!ids.includes('life'))lines.push('背水一战需要同时装备九条命。')
  if(ids.includes('feast')&&!ids.some(x=>['leech','chain'].includes(x)))lines.push('鲜血盛宴需要偷吃鱼干或乘胜追击提供治疗。')
  return card('<h2>技能槽 '+ids.length+' / '+g.slots()+'</h2><small>点击技能卸下 · 占地 3、6 块各加一格</small>'+
    '<div class="sockets">'+ids.map(id=>btn((hero.awake?.[id]?'★ ':'')+skillName(id),'remove',id,'dark')).join('')+
    '<span>空槽</span>'.repeat(g.slots()-ids.length)+'</div>'+lines.map(line=>'<small class="warn">'+line+'</small>').join(''))
}
function wearButton(id){
  return hero.equipped.includes(id)?btn('已装备 · 卸下','remove',id,'full'):
    btn(hero.equipped.length<g.slots()?'装备 '+skillName(id):'替换上阵 · '+skillName(id),'equip',id,'full dark')
}
let filter='全部'
function growth(){
  const gain=g.gains()
  const groups=[[],[],[],[]]
  for(const skill of config.skills){
    const t=g.tier(skill)
    const available=t.ready||g.awakening(t.id).ready
    if(filter==='已学'&&!t.level || filter==='可提升'&&!available)continue
    const group=hero.equipped.includes(t.id)?0:available?1:t.level?2:3
    groups[group].push(t)
  }
  function skillCard({id,name,level,max,current,next,conditions,ready,cost}){
      const badge=hero.awake?.[id]?'已觉醒':level===max?'Lv.3 · 已满级':level?'Lv.'+level:'未解锁'
      const action=(cost?'花 '+cost+' 小鱼干':'')+(level?'升级':'解锁')+' '+name
      return card(row('<b>'+name+'</b><b class="badge">'+badge+'</b>')+
        (level?'<p>'+current+'</p>'+wearButton(id):'')+
        (next?'<p class="preview">Lv.'+(level+1)+' · '+next+'</p>':'')+
        conditions.map(({title,value,need})=>'<div>'+row('<small>'+title+'</small><small>'+value+' / '+need+'</small>')+
          '<progress max="'+need+'" value="'+Math.min(value,need)+'"></progress></div>').join('')+
        (ready?btn(action,'unlock',id,'full cta'):'')+(level===max?awakeningBox(id):'<details data-preview="'+id+'"><summary>觉醒预览 · '+config.awaken[id].name+'</summary>'+awakeningBox(id)+'</details>'))
  }
  const titles=['已装备','可学习或提升','已学 · 可装备','未解锁']
  const sections=groups.map((items,i)=>{
    if(!items.length)return ''
    const title=titles[i]+' · '+items.length
    const cards=items.map(skillCard).join('')
    return i===3?'<details id="lockedSkills" data-preview="locked"><summary>'+title+' · 查看条件</summary>'+cards+'</details>':
      '<h3>'+title+'</h3>'+cards
  }).join('')
  return card('<h2>'+face(hero)+' 阿橘 Lv.'+hero.level+'</h2><p>'+stats(hero)+'</p>'+
    btn('升级 · '+g.price()+' 小鱼干　血 +'+gain.hp+' / 攻 +'+gain.atk,'train','','full cta',g.fish<g.price()))+
    loadout()+growthLinks()+'<h2>主角技能 · 已解锁 '+hero.skills.length+' / '+config.skills.length+'</h2><details data-preview="skillHelp"><summary>技能与收服规则</summary><small>初始 1 格，最多 3 格。觉醒随装备生效。每项最高 3 级。仅重爪扣小鱼干，其他条件累计，遣散不扣。收服时装备重爪，时限 +10/20/30%，围堵多 1 堵墙，完美奖金 +25/50/75%。觉醒多一次补救，奖金翻倍。首胜、立威 3 和 5 级必得头领。每日挑战有独立保底。</small></details>'+
    row(['全部','已学','可提升'].map(x=>btn(x,'filter',x,filter===x?'dark':'')).join(''))+
    (sections||'<p>暂无匹配技能，切换到「全部」查看解锁条件。</p>')+prestigePanel()
}
function offlineTotal(){
  return Math.round(Object.values(g.bank.items).reduce((a,b)=>a+b,0))
}
let returnNotice=!!g.bank
function showOffline(){
  if(!g.bank || busy || g.pending || hiddenAt!==null)return
  if(modal.open && !modal.querySelector('[data-cmd=claim]'))return
  returnNotice=false
  const entries=Object.entries(g.bank.items)
  const total=offlineTotal()
  const raids=lands.filter(l=>l.raid).map(l=>l.name)
  const minutes=Math.floor(g.bank.duration/60000)
  popup('<h2>离线收益</h2><p>离线计收益 '+(minutes?minutes+' 分钟':'不足 1 分钟')+' · 驻守收入 50% · 最多 8 小时</p>'+
    entries.map(([name,value])=>row('<b>'+name+'</b> +'+value/100+' 小鱼干')).join('')+
    (raids.length?'<p>等待迎战 · '+raids.join('、')+'</p>':'')+
    btn('领取 '+total/100,'claim','','full dark')+btn('模拟广告双倍领取 '+total*2/100,'double','','full cta')+btn('稍后领取','close','','full'))
}
function ad(double=false){
  busy=true
  popup('<h2>模拟激励广告</h2><p>'+(double?'完整观看双倍领取，提前关闭可重新选择。':'完整观看后刷新街头，提前关闭不刷新。')+'</p><progress class="full" max="3" value="0"></progress><button id="cancelAd">提前关闭</button>')
  const start=performance.now()
  function stop(){
    clearInterval(timer)
    busy=false
    modal.close()
    render()
    if(double && g.bank)showOffline()
  }
  const timer=setInterval(()=>{
    const ms=performance.now()-start
    $('dialog progress').value=ms/1000
    if(ms>=config.adMs){
      if(double)feedback('双倍收益 +'+g.claim(true)+' 小鱼干')
      else spawnBatch()
      stop()
    }
  },100)
  $('#cancelAd').onclick=stop
}
function prestigePanel(){
  const {level,normal,owned}=g.prestige()
  const steps=['收服 10 只普通猫 · 普通猫多一次补救','收服 30 只普通猫 · 降低普通猫难度','统一老街区 · 压制普通猫可直接收服','统一繁华区 · 普通猫全部臣服','统一全城 · 压制中级猫可直接收服','击败初代猫王 · 全部臣服，直接拿完美奖励']
  return '<details><summary>猫王威慑 · '+config.capture.titles[level]+'　'+level+'/6</summary>'+
    '<p>累计收服普通猫 '+normal+' 只 · 地盘 '+owned+'/9</p>'+
    steps.map((text,j)=>'<p>'+(level>j?'✓ ':'○ ')+config.capture.titles[j+1]+' · '+text+'</p>').join('')+
    '<small>达成高阶段自动包含前面特权。攻击降低操作难度，生命增加容错，等级延长时限。对手挑战难度按区域封顶，实力达到两倍可压制。</small></details>'
}
function showMeet(i){
  const c=pool[i],x=g.captureInfo(c,region)
  popup('<h2>'+face(c)+' '+c.name+' · '+c.grade+'</h2><p>'+stats(c)+'</p>'+skillInfo(c)+
    '<p>持有同品种 '+g.count(c.name)+'/3 · 满员可替换</p>'+
    '<div class="preview">收服 +'+x.base+' · 完美 +'+x.perfect+' 小鱼干<br>补救 '+x.saves+' 次'+(x.easier?' · 难度降低':'')+(x.punch?' · 重爪 Lv.'+x.punch:'')+'</div>'+
    '<p>一局定胜负，失败会逃走。'+(x.rare&&g.noMediumOwned()?'当前没有中级猫，逃走立即补位。':g.batchesLeft(region)===null?'凑不齐 3 只时免费补普通猫。':'空位等下批刷新。')+'</p>'+
    (x.direct?'<div class="royal">👑 '+config.capture.titles[x.level]+' · 老大，我跟你混！</div>'+btn('直接收服 +'+(x.level===6?x.perfect:x.base),'direct',i,'full cta'):'')+
    row(btn('返回','close')+btn(x.direct?'亲自挑战':'开始单挑','duel',i,x.direct?'dark':'cta')))
}
function bars(pair){
  $('#arena').innerHTML=pair.map(c=>c.endless?
    '<div>'+face(c)+'<br><b>'+c.name+'</b><br>累计伤害 '+c.damageTaken+'<br><small>纪录 '+g.records.endlessBest+'</small></div>':
    '<div>'+face(c)+'<br><b>'+label(c)+'</b><progress max="'+c.max+'" value="'+c.hp+'"></progress>'+c.hp+' / '+c.max+(c.shield?' · 盾 '+c.shield:'')+'</div>').join('')
}
let busy=false
function mediumGuide(cat){
  if(cat?.grade!=='中级'||!cats.includes(cat)||g.records.mediumGuided)return ''
  g.records.mediumGuided=true
  const title='<b>首只中级猫 · '+label(cat)+'</b>'
  if(!g.idle(cat))return card(title+'<p>已继承原位置 · '+role(cat)+'</p>')
  const old=g.mediumSwap(cat)
  if(!old&&squad.length===3)return card(title+'<p>现有阵容估分更高或相当，建议先保留。可到小弟页试试不同接力顺序。</p>')
  const delta=n=>n>0?'+'+n:String(n)
  const hint=old?'建议换下第 '+(squad.indexOf(old)+1)+' 位 '+label(old)+'（'+old.talent+'）。<br>生命 '+delta(cat.hp-old.hp)+' · 攻击 '+delta(cat.atk-old.atk)+
    '<br>计入天赋和接力专长后估分更高。换下的小弟回到闲置，其他位置不变。':'队伍还有空位，让它上阵试试接力专长。'
  return card(title+'<p>'+hint+'</p>'+btn(old?'换上 '+cat.name:'立即上阵','mediumJoin',cat.id,'full cta'))
}
function finish(settle,result,history='',retry='',report=''){
  g.collect(Date.now())
  const oldLevel=g.prestige().level
  const receipt=settle(result)
  const {reward,recruit,refreshStreet,firstBatch}=receipt
  const level=g.prestige().level
  const notice=(receipt.notice||'')+(level>oldLevel?' · 解锁猫王威慑「'+config.capture.titles[level]+'」'+
    (level===6?'，全城街猫直接臣服并获得完美奖励！':'，到成长页查看特权。'):'')
  const guide=mediumGuide(recruit)
  if(firstBatch)spawnBatch(firstBatch)
  busy=false
  render()
  if(g.pending)return decide('<b>胜利 · +'+reward+' 小鱼干</b>'+furGain+'<p>'+notice+'</p>'+report+history)
  const next=guide?btn('查看阵容','go',1):refreshStreet?btn("看新街猫","go",0,"cta"):recruit && squad.length<3?btn('立即上阵','join',recruit.id,'cta'):
    recruit?btn('调整阵容','go',1,'cta'):retry
  popup('<h2>'+(receipt.headline||['落败','平局','胜利'][result+1])+' · +'+reward+' 小鱼干</h2>'+furGain+
    (notice?'<p>'+notice+'</p>':'')+
    report+
    (recruit?'<p>'+face(recruit)+' 收服'+recruit.grade+'小弟 <b>'+label(recruit)+'</b></p><p>'+stats(recruit)+'</p>'+skillInfo(recruit)+guide+peers(recruit):'')+
    '<p>余额 '+g.fish+' · '+(g.fish<g.price()?'升级还差 '+Number((g.price()-g.fish).toFixed(2)):'可以升级')+'</p>'+
    row(btn('返回','close')+btn('成长','go',3)+next)+history)
}
function duel(i,direct=false){
  const d=g.startCapture(pool,i,region,direct)
  if(!d)return
  if(direct){
    const result=g.captureMove(pool,'direct')
    return finish(()=>result.receipt,1)
  }
  save()
  showCapture()
}
let noteAudio
function playNote(index){
  if(!noteAudio||noteAudio.state!=='running'||document.hidden)return
  const osc=noteAudio.createOscillator(),gain=noteAudio.createGain(),t=noteAudio.currentTime
  osc.frequency.value=[392,494,587,784][index]
  gain.gain.setValueAtTime(.045,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.14)
  osc.connect(gain).connect(noteAudio.destination)
  osc.start(t)
  osc.stop(t+.15)
}
const pawNames=['左上','右上','左下','右下']
function recapGrid(size,cell){
  return '<div class="recap-grid" style="grid-template-columns:repeat('+size+',1fr)">'+
    Array.from({length:size*size},(_,i)=>'<span>'+cell(i)+'</span>').join('')+'</div>'
}
function captureRecap(recap,retry=false){
  if(!recap)return ''
  const {mode,round:r,choice}=recap
  let detail,hint,visual=''
  if(mode==='guess'){
    const moves=config.capture.moves,next=moves[(r.answer+1)%3]
    detail='对手下一招是「'+next+'」，'+(choice===null?'你没来得及出招。':'你出了「'+moves[choice]+'」。')
    visual='<small>'+r.sequence.map(i=>moves[i]).join(' → ')+' → <b>'+next+'</b></small>'
    hint='先找循环，再用「'+moves[r.answer]+'」克制「'+next+'」。'
  }else if(mode==='hide'){
    const found=r.picked.filter(i=>r.targets.includes(i)).length
    detail='找到 '+found+'/'+r.targets.length+' 只，误点 '+(r.picked.length-found)+' 次。'
    visual=recapGrid(r.size,i=>r.targets.includes(i)?r.picked.includes(i)?'✓':'🐱':r.picked.includes(i)?'✕':'·')+
      '<small>✓ 找到　✕ 误点　🐱 漏找</small>'
    hint='一行一行记位置，先点最确定的格子。'
  }else if(mode==='memory'){
    detail=choice===null?'完成 '+r.count+'/'+r.sequence.length+' 步，下一格是'+pawNames[r.sequence[r.count]]+'。':
      '第 '+(r.count+1)+' 步应点'+pawNames[r.sequence[r.count]]+'，你点了'+pawNames[choice]+'。'
    const sequence=r.sequence.map(i=>pawNames[i])
    visual='<small>正确顺序 · '+sequence.join(' → ')+'</small>'+
      (choice===null?'':'<small>你的顺序 · '+[...sequence.slice(0,r.count),pawNames[choice]].join(' → ')+'</small>')+
      recapGrid(2,i=>pawNames[i])+'<button class="full">回放上一题</button>'
    hint='同一格连亮几次，就要连点几次。'
  }else if(mode==='trap'){
    const b=r.board,path=b.lost?r.trail:escapePath(b)
    detail='用了 '+r.used+'/'+r.budget+' 堵墙。'+(b.lost?'小弟从亮起的出口跑了。':'墙用完了，还留着一条路。')
    visual=recapGrid(b.size,i=>b.walls.includes(i)?'🧱':i===b.cat&&!b.lost?'🐱':
      b.exits.includes(i)?path.includes(i)?'<b>🚩</b>':'🚩':path.includes(i)?'🐾':'·')+
      '<small>🐾 '+(b.lost?'走过的路线':'仍可走的路线')+'　🚩 出口</small>'
    hint='出口不能堵，先封住'+(b.exits.length>1?'两条路线共用的通道。':'通往旗子的窄路。')
  }else if(mode==='lure'){
    if(r.count){
      detail='连点 '+r.count+'/'+r.need+' 次，还差 '+(r.need-r.count)+' 次。'
      hint='收杆也算第一次，接着在 '+r.pull/1000+' 秒内连续点满。'
    }else{
      detail=choice===null?'错过了 '+r.limit/1000+' 秒的收杆窗口。':'提前收杆了，小弟还没咬球。'
      hint='试探时别点，看到「咬住了」立即收杆。'
    }
  }
  return '<section class="recap"><b>'+(retry?'上一题复盘':'本局复盘')+'</b><p>'+detail+'</p>'+visual+'<p>'+hint+'</p></section>'
}
function bindReplay(recap){
  if(recap?.mode!=='memory')return
  const button=modal.querySelector('.recap button')
  const cells=modal.querySelectorAll('.recap-grid span')
  button.onclick=()=>{
    button.disabled=true
    button.textContent='已回放一次'
    recap.round.sequence.forEach((i,step)=>{
      cells[i].animate([{background:'#ffcb45',color:'#442400'},{background:'#ffcb45',color:'#442400'}],
        {delay:step*650,duration:480})
    })
  }
}
function showCapture(){
  const d=g.records.capture,{mode,info,round:r}=d
  const moves=config.capture.moves,cat=pool[d.index]
  const sec=(n=0)=>Number((n/1000).toFixed(2))+' 秒'
  const goal={
    guess:'按循环规律预测下一招，再选克制它的招式。出爪克扑咬，扑咬克闪避，闪避克出爪。',
    hide:'先记住小弟的位置，藏好后找出全部 '+(r.targets?.length||0)+' 只。允许点错 1 格。',
    memory:'按亮起顺序点击猫爪，共 '+(r.sequence?.length||0)+' 次。同一格可能连续亮起。',
    trap:'点空格放墙，封住通往所有出口的路。每放一堵墙，小弟沿最短路走一格，不能直接堵出口。',
    lure:'试探时别点！等咬住再收杆，首次点击也算，随后在 '+sec(r.pull)+' 内点满 '+r.need+' 次。'
  }[mode]
  const perfect={guess:'2 秒内答对',hide:'零误点且用时不超过一半',memory:'用时不超过一半',
    trap:r.optimal+' 步围住',lure:'0.35 秒内收杆并提前拉满'}[mode]
  busy=true
  popup('<h2>'+config.capture.names[mode]+' · '+cat.name+'</h2><p>'+goal+'</p>'+
    '<div id="challenge"></div><small id="bonusLine"></small><button id="giveUp" class="full">放弃 · 小弟会逃走</button>')
  const area=$('#challenge')
  $('#bonusLine').textContent='收服 +'+info.base+' 条'+(d.misses?' · 补救中，不计完美':' · '+perfect+'，完美共 '+info.perfect+' 条')
  function input(choice){
    if(g.records.capture?.round!==r||!area.isConnected)return
    const out=g.captureMove(pool,choice)
    if(!out)return
    if(out.receipt){
      finish(()=>out.receipt,out.win?1:-1,'','',captureRecap(out.receipt.recap))
      return bindReplay(out.receipt.recap)
    }
    save()
    if(d.round!==r||choice==='ready')return showCapture()
    if(mode==='memory'){
      playNote(choice)
      const tile=area.querySelectorAll('.tiles button')[choice]
      tile.animate?.([{background:'#ffcd55'},{background:'#fffdf6'}],160)
    }
    paint()
  }
  $('#giveUp').onclick=()=>{if(confirm('放弃会算作失败，确定让它逃走？'))input('quit')}
  if(r.readyAt===null){
    const time=mode==='trap'?r.budget+' 堵墙 · 不限时':mode==='lure'?'咬住后 '+sec(r.limit)+' 内收杆':
      (r.delay?'观察 '+sec(r.delay)+' · ':'')+'操作 '+sec(r.limit)
    area.innerHTML=(d.feedback?'<p class="warn">'+d.feedback+'</p>':'')+
      captureRecap(d.recap,true)+'<b>'+time+'</b><p>剩余补救 '+(info.saves-d.misses)+' 次</p><button class="full cta">准备好了</button>'
    bindReplay(d.recap)
    area.querySelector('.cta').onclick=()=>{
      if(mode==='memory'&&window.AudioContext){
        try{noteAudio??=new AudioContext();noteAudio.resume().catch(()=>{})}catch{}
      }
      input('ready')
    }
    return
  }
  area.innerHTML='<b id="cue"></b><progress id="clock"></progress><div id="puzzle"></div>'
  const cue=$('#cue'),clock=$('#clock'),board=$('#puzzle')
  const grid=(n,count)=>{board.className='tiles';board.style.gridTemplateColumns='repeat('+n+',1fr)'
    return Array.from({length:count},(_,j)=>{
      const el=document.createElement('button')
      el.onclick=()=>input(j)
      board.append(el)
      return el
    })
  }
  let draw
  if(mode==='guess'){
    const tiles=grid(3,3)
    tiles.forEach((el,j)=>el.textContent=moves[j])
    draw=()=>{cue.textContent=r.sequence.map(i=>moves[i]).join(' → ')+' → ？'}
  }else if(mode==='hide'){
    const tiles=grid(r.size,r.size**2)
    draw=f=>{
      const n=r.picked.filter(j=>r.targets.includes(j)).length
      cue.textContent=f.time<0?'记住它们的位置':'找到 '+n+' / '+r.targets.length+(r.wrong?' · 再错就失败':' · 可以错 1 次')
      tiles.forEach((el,j)=>{
        const picked=r.picked.includes(j),visible=f.time<0||picked
        el.disabled=f.time<0||picked
        el.textContent=visible?(r.targets.includes(j)?'🐱':picked?'×':'·'):'📦'
        el.className=picked?'picked':''
      })
    }
  }else if(mode==='memory'){
    const tiles=grid(2,4)
    tiles.forEach((el,j)=>{el.textContent='🐾';el.setAttribute('aria-label',pawNames[j])})
    let lastNote=-1
    draw=f=>{
      if(lastNote!==f.flash&&f.flash>=0)playNote(f.flash)
      lastNote=f.flash
      cue.textContent=f.time<0?'记住顺序 · '+Math.max(0,1+Math.floor((f.elapsed-300)/r.beat))+' / '+r.sequence.length:'轮到你了 · '+r.count+' / '+r.sequence.length
      tiles.forEach((el,j)=>{el.disabled=f.time<0;el.classList.toggle('litTile',f.flash===j)})
    }
  }else if(mode==='trap'){
    const tiles=grid(r.board.size,r.board.size**2)
    clock.hidden=true
    draw=()=>{
      const b=r.board,next=(!info.rare||info.easier)?escapePath(b)[1]:-1
      cue.textContent='剩余 '+(r.budget-r.used)+' 堵墙 · 旗为出口'+(next>=0?' · 爪印为预计下一步':'')
      tiles.forEach((el,j)=>{
        const wall=b.walls.includes(j),exit=b.exits.includes(j)
        el.disabled=wall||exit||j===b.cat
        el.className=wall?'wall':exit?'exit':''
        el.textContent=wall?'🧱':exit?'🚩':b.cat===j?'🐱':j===next?'🐾':'＋'
      })
    }
  }else{
    board.innerHTML='<div class="wand"><span>🐱</span><i>🧶</i></div><button class="full">收杆</button>'
    const tap=board.querySelector('button')
    tap.onclick=()=>input(0)
    draw=f=>{
      const bite=f.time>=0
      cue.textContent=r.count?'用力拉！ '+r.count+' / '+r.need:bite?'咬住了！快收杆！':f.fake?'试探…别动':'等小弟咬球'
      cue.classList.toggle('bite-now',bite&&!r.count)
      board.firstChild.className='wand '+(bite?'bite':f.fake?'feint':'')
      tap.className=bite?'full cta':'full'
      tap.textContent=r.count?'拉！ '+r.count+' / '+r.need:bite?'快收杆！':'收杆'
    }
  }
  let last=''
  function paint(){
    if(!area.isConnected||g.records.capture?.round!==r)return
    const f=g.captureFrame(Date.now())
    if(!f.left)return input(null)
    if(r.limit){
      clock.max=f.time<0?r.delay:r.limit
      clock.value=f.time<0?-f.time:f.left
      clock.style.visibility=mode==='lure'&&f.time<0?'hidden':'visible'
    }
    const key=[f.time<0,f.flash,f.fake,r.picked?.length,r.used,r.count].join('/')
    if(key!==last){last=key;draw(f)}
  }
  function loop(){
    paint()
    if(area.isConnected&&r.limit)requestAnimationFrame(loop)
  }
  loop()
}
function throne(floor=g.kingFloor()){
  const {kingCleared,kingBest,crowned,solo}=g.records
  const count=config.monarchs.length,unlocked=kingCleared===count
  const endless=floor==='endless',king=endless?config.endless:config.monarchs[floor-1]
  if(endless?!unlocked:!king||floor>g.kingFloor())return
  const best=kingBest[floor]||0,cleared=floor<=kingCleared
  const tabs=config.monarchs.map((_,i)=>{
    const n=i+1,locked=n>g.kingFloor()
    const status=locked?'未开':n<=kingCleared?'已过':'挑战'
    return btn(n+'<br><span>'+status+'</span>','floor',n,n===floor?'dark':'',locked)
  }).join('')+btn('∞<br><span>无尽</span>','infiniteFloor','',endless?'dark':'',!unlocked)
  const next=config.monarchs[floor]
  const challenge=endless?
    '<div class="royal">'+face(king)+'<h2>无尽猫王</h2><p>生命 ∞ · 攻 '+king.atk+'</p>'+
    '<h2>最高伤害 '+g.records.endlessBest+'</h2><small>目标 ≥ '+(g.records.endlessBest+1)+'</small></div>'+
    '<p>'+lineup()+'</p><small>打到全队退场或满 60 拍。每次刷新单场伤害纪录，固定奖励 '+config.economy.record+' 条小鱼干。追平不发奖。</small>'+
    btn('开始无尽挑战','endless','','full cta'):
    '<div class="royal">'+face(king)+'<h2>'+king.name+' · 第 '+floor+' 层</h2><p>'+stats(king)+'</p>'+
    '<progress max="'+king.hp+'" value="'+best+'"></progress><p>最佳伤害 '+best+' / '+king.hp+'</p>'+
    (kingCleared===count?'<b>全部通关 · 无尽已开放</b>':next?'<small>下一层 · '+stats(next)+'</small>':'<b>首通解锁无尽挑战</b>')+'</div>'+
    '<p>'+lineup()+'</p><small>'+(cleared?'首通奖励已领，复战可对比战报。':'首通 +'+g.kingReward(floor)+' 小鱼干。落败不扣资源，可反复挑战。')+
    (!crowned?'第一层获胜即加冕，解锁单猫挑战。':'')+'</small>'+
    btn((cleared?'复战':'挑战')+'第 '+floor+' 层','monarch',floor,'full cta')
  sheet('猫王殿 · 已通关 '+kingCleared+' / '+count,
    '<div class="floors">'+tabs+'</div>'+challenge+
    (crowned?'<small>单猫挑战 · 阿橘独自迎战老街三位头领，胜者保留余血。</small>'+btn(solo?'再战 · 一猫镇全城':'一猫镇全城','solo','','full dark'):''))
}
function royalBattle(solo,floor=g.kingFloor()){
  const report=g.trial(solo,floor)
  if(!report)return
  const key=solo?'solo':floor===1?'monarch':'monarch:'+floor
  const advance=!solo&&floor>g.records.kingCleared&&floor<config.monarchs.length
  const after=report.result!==1?btn('再次挑战',solo?'solo':'monarch',floor,'cta'):
    advance?btn('下一层','floor',floor+1,'cta'):
    !solo&&floor===config.monarchs.length?btn('无尽层','infiniteFloor','','cta'):btn('猫王殿','throne')
  playBattle(solo?'一猫镇全城':'初代猫王 · 第 '+floor+' 层',report,report.settle,after,key)
}
function endlessBattle(){
  const report=g.endlessTrial()
  if(report)playBattle('无尽猫王',report,report.settle,btn('再挑战','endless','','cta'),'endless')
}
function endlessPanel({current,previous}){
  return '<section class="battle-summary"><small>无尽猫王 · 本次伤害</small><h2>'+current.score+'</h2>'+
    '<p>此前最高 '+g.records.endlessBest+(previous?' · 上次 '+previous.score:'')+'</p>'+
    battleChanges(previous,current)+'</section>'+btn('调整阵容','adjust','endless','full dark')
}
function fight(i,action){
  const l=lands[i],settle=g.encounter(l,action)
  const report=battle([...squad,hero],g.enemies(l,action))
  const title=l.name+({daily:' · 头领挑战',rank:' · 立威',raid:' · 迎战',fight:l.owned?' · 复战':' · 争夺'}[action])
  const key=action+':'+i+(action==='raid'?':'+l.raid:'')
  // 每日挑战次数、战报与奖励一起保存。跳过或刷新不能再次结算。
  if(action==='daily'){
    const summary=g.recordBattle(key,report)
    const receipt=settle(report.result)
    save()
    return playBattle(title,report,()=>receipt,btn('返回地盘','go',2),key,summary)
  }
  const after=report.result===1?btn('返回地盘','go',2):btn('原阵再战',action,i,'cta')
  playBattle(title,report,settle,after,key)
}
function battleAdvice({frames,result},key){
  if(result===1)return ''
  const last=frames.at(-1).pair[1]
  const talent=name=>'【天赋】-「'+name+'」'
  const skillTag=name=>'【技能】-「'+name+'」'
  if(key==='solo')return '<p>单猫挑战仅阿橘出战。可在成长页查看'+skillTag('九条命')+'的复活效果。</p>'
  const donor=squad.find(c=>['传功','倾囊相授'].includes(c.talent))
  const receiver=squad.find(c=>c.talent==='接棒')
  const available=name=>cats.find(c=>c.talent===name&&(g.idle(c)||squad.includes(c)))
  const shield=available('护主'),block=available('截击'),breaker=available('破甲')
  const advice=frames.some(f=>f.notes.some(n=>n.includes('以大欺小')))||key==='fight:0'&&!lands[0].owned&&squad.length<3?'纸箱巷首战需要 3 只小弟，满编再来。':
    !squad.length?'阿橘独自上阵，先带上小弟分担伤害。':
    donor&&receiver&&squad.indexOf(donor)+1!==squad.indexOf(receiver)?
      '把'+label(donor)+'的'+talent(donor.talent)+'排在'+label(receiver)+'的'+talent('接棒')+'前一位，叠加攻击。':
    squad[0]?.talent==='接棒'?'首发无法触发'+talent('接棒')+'，把'+label(squad[0])+'往后移一位。':
    block&&frames.some(f=>f.notes.some(n=>n.includes('偷袭')))?'黑仔换敌时会偷袭，试试用'+label(block)+'的'+talent('截击')+'挡住首击。':
    shield&&last.hp<=hero.atk?'对手只剩少量生命，可用'+label(shield)+'的'+talent('护主')+'为阿橘加盾。':
    breaker?'让'+label(breaker)+'用'+talent('破甲')+'削弱对手，再由后手追击。':
    donor&&receiver?'已经排好'+talent(donor.talent)+'和'+talent('接棒')+'，可再提升阿橘的攻击。':
    donor?'把'+label(donor)+'排在主力前一位，用'+talent(donor.talent)+'提高后手攻击。':
    g.fish>=g.price()?'小鱼干足够升级阿橘，提升血量和攻击后再战。':'到街头收服新伙伴，或积攒小鱼干升级阿橘。'
  const skill=config.skills.find(k=>g.tier(k).ready)
  return '<p class="advice">'+advice+(skill?' 成长页可'+(hero.skills.includes(skill[0])?'提升':'学习')+skillTag(skill[1])+'。':'')+'</p>'+
    btn('调整阵容','adjust',key,'full dark')
}
function battleSkills(s){
  return s.equipped.map(({id,rank,awake})=>skillName(id)+(awake?'★':' Lv.'+rank)).join('、')||'未装备技能'
}
function battleChanges(previous,current){
  if(!previous)return ''
  const changes=[]
  const before=previous.formation,after=current.formation
  if(before.join()!==after.join()){
    const same=[...before].sort().join()===[...after].sort().join()
    changes.push(same?'调整出场顺序':'调整出战成员')
  }
  if(previous.level!==current.level)changes.push('阿橘 Lv.'+previous.level+' → '+current.level)
  if(battleSkills(previous)!==battleSkills(current))changes.push(battleSkills(previous)+' → '+battleSkills(current))
  return changes.length?'<small>本次变化 · '+changes.join('，')+'</small>':''
}
function battlePanel(title,{frames,result},{current,previous,damage,total}){
  const outcome=s=>['落败','平局','胜利'][s.result+1]
  const health=s=>s.heroHp===null?'未出场':s.heroHp+'/'+s.heroMax
  const metric=(name,get)=>'<tr><th>'+name+'</th>'+(previous?'<td>'+get(previous)+'</td>':'')+'<td>'+get(current)+'</td></tr>'
  const highlight=previous&&result===1&&previous.result!==1?'翻盘成功':
    result===1&&current.heroHp===null?'小弟打穿全队':
    previous&&current.defeated>previous.defeated?'多击败 '+(current.defeated-previous.defeated)+' 名对手':'接力战报'
  const top=damage.reduce((a,b)=>a.lost>=b.lost?a:b)
  const effects=[...new Set(frames.flatMap(f=>f.effects))]
  const keyEffects=effects.filter(s=>/传功|倾囊相授|接棒|护主|破甲|截击 挡下|九条命|背水一战|重爪|兄弟撑腰/.test(s))
  const highlights=keyEffects.length?keyEffects:effects
  const show=highlights.length>3?[highlights[0],...highlights.slice(-2)]:highlights
  const last=frames.at(-1).pair[1]
  return '<section class="battle-summary"><small>'+title+'</small><h2>'+highlight+'</h2>'+
    battleChanges(previous,current)+
    '<table><thead><tr><th>战况</th>'+(previous?'<th>上次</th>':'')+'<th>本次</th></tr></thead><tbody>'+
    metric('结果',outcome)+metric('击败',s=>s.defeated+'/'+total)+metric('敌方总余血',s=>s.foeHp)+
    metric('小弟出场',s=>s.used+' 只')+metric('阿橘余血',health)+'</tbody></table>'+
    (last.hp?'<p>'+last.name+' 仍在场 · 剩 '+last.hp+'/'+last.max+' 血</p>':'')+
    (top.lost?'<p>输出最高 · '+label(top)+' 打掉 '+top.lost+' 血</p>':'')+
    (show.length?'<div class="relay"><b>关键联动</b><br>'+show.join('<br>')+'</div>':'')+'</section>'
}
function battleLog({frames},{current,previous,damage},log){
  const setup=s=>s.formation.join(' → ')+'<br>阿橘 Lv.'+s.level+' · '+battleSkills(s)
  return '<details class="battle-log"><summary>阵容与逐拍战报 · '+frames.length+' 拍</summary>'+
    (previous?'<p>上次 · '+setup(previous)+'</p>':'')+'<p>本次 · '+setup(current)+'</p>'+
    '<b>实际扣血</b>'+damage.map(c=>'<div>'+label(c)+' · '+c.lost+'</div>').join('')+
    '<ol>'+log.map((line,i)=>'<li>'+line+(frames[i].effects.length?'<small>'+frames[i].effects.join('，')+'</small>':'')+'</li>').join('')+'</ol></details>'
}
function playBattle(title,report,settle,after,key,savedSummary){
  const {frames,result,formation}=report
  rematchTarget=null
  busy=true
  popup('<h2>'+title+' · 自动接力</h2><p>'+formation.join(' → ')+'</p><div class="row" id="arena"></div><div id="msg"></div><button class="full" id="skip">跳过演出</button>')
  const log=frames.map(f=>f.pair.map(c=>label(c)+' −'+c.lost).join(' / ')+' '+f.notes.join('，'))
  let n=0,done=false
  function end(){
    if(done)return
    done=true
    clearInterval(timer)
    const summary=savedSummary??g.recordBattle(key,report)
    const panel=key==='endless'?endlessPanel(summary):battlePanel(title,report,summary)+battleAdvice(report,key)
    finish(settle,result,battleLog(report,summary,log),after,panel)
  }
  function step(){
    if(n===frames.length)return end()
    const frame=frames[n]
    bars(frame.pair)
    $('#msg').textContent=frame.effects.length?frame.effects.join('，'):log[n]
    $('#msg').classList.toggle('relay',frame.effects.length>0)
    n++
  }
  const timer=setInterval(step,550)
  $('#skip').onclick=end
  step()
}
document.addEventListener('toggle',e=>{
  const el=e.target
  if(el.open&&el.dataset.preview==='growthLinks'){
    g.viewHints('growth')
    updateTips()
    save()
  }
},true)
modal.oncancel=e=>{if(busy||g.pending)e.preventDefault()}
$('#reset').onclick=()=>resetSave(false)
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cmd]')
  if(!b || busy) return
  const {cmd,arg}=b.dataset
  const i=Number(arg), c=cats.find(cat=>cat.id===i), l=lands[i]
  feedback()
  modal.close()
  switch(cmd){
    case 'furBox':return showBox()
    case 'knit':{
      const made=g.knit()
      render()
      return showBox(made?'织好了一件毛衣！':'')
    }
    case 'exchange':{
      const amount=g.exchange()
      render()
      return showBox(amount?'已兑换 +'+amount+' 小鱼干 · 余额 '+g.fish:'')
    }
    case 'tips':$('#preferences').hidePopover();return explainTips()
    case 'locateRaid':
      if(!l?.raid)return render()
      switchRegion(l.region)
      render(2)
      return $('main [data-cmd=raid][data-arg="'+i+'"]').closest('.card').scrollIntoView({block:'center'})
    case 'locate':{
      filter='全部'
      render(3)
      const selector=arg==='slots'?'.sockets':'main [data-arg="'+arg+'"][data-cmd=unlock], main [data-arg="'+arg+'"][data-cmd=awaken]'
      return $(selector)?.closest('.card')?.scrollIntoView({block:'center'})
    }
    case 'event':return openEvent(i)
    case 'startEvent':return runEvent(i)
    case 'playEvent':{
      const [id,choice]=arg.split(',').map(Number)
      const result=g.playEvent(id,choice)
      if(result)return eventResult(result)
      return render()
    }
    case 'collection':{
      const amount=g.claimCollection(arg)
      render()
      return arg==='album'?album(amount):showTraits(amount)
    }
    case 'traits':return showTraits()
    case 'album':return album()
    case 'region':switchRegion(i);return render()
    case 'chapters':return chapters()
    case 'claimTask':return receiveTask(arg)
    case 'navigate':return navigate(arg)
    case 'throne': return throne()
    case 'floor':return throne(i)
    case 'infiniteFloor':return throne('endless')
    case 'endless':return endlessBattle()
    case 'monarch': return royalBattle(false,i)
    case 'solo': return royalBattle(true)
    case 'awaken':
      if(g.awaken(arg)){
        render()
        const a=g.awakening(arg)
        return popup('<h2>觉醒 · '+a.name+'</h2>'+furGain+'<p>'+a.desc+'</p>'+row(btn('收下','close')+btn('猫王殿','throne','','cta')))
      }
      break
    case 'adjust':{
      const [action,index]=arg.split(':')
      const name=action==='endless'?'无尽猫王':action==='monarch'?'猫王第 '+(index||1)+' 层':lands[index]?.name
      rematchTarget=action==='daily'?null:{action,index,name}
      return render(1)
    }
    case 'rematch':{
      if(!rematchTarget)return
      const {action,index}=rematchTarget
      rematchTarget=null
      if(action==='endless')return endlessBattle()
      if(action==='monarch')return royalBattle(false,Number(index||1))
      render(2)
      return fight(Number(index),action)
    }
    case 'go':{
      if(i===2&&page!==2&&b.closest('nav')){
        const target=lands.find(l=>l.region===region&&l.raid)||lands.find(l=>l.raid)||lands.find(l=>!l.owned)
        if(target&&g.unlocked(target.region))switchRegion(target.region)
      }
      const tab=b.closest('nav')
      if(tab&&i===page)window.scrollTo(0,0)
      return render(i,tab&&!(i===2&&lands.some(l=>l.raid)))
    }
    case 'offline':return showOffline()
    case 'claim':feedback('离线收益 +'+g.claim()+' 小鱼干');break
    case 'double':return ad(true)
    case 'ad': return ad()
    case 'advance':
      if(confirm('推进 1 小时威望与入侵，不发放快进收益，确认？')){
        for(const land of lands) if(land.owned && !g.permanent(land)){land.next-=3600000;land.updated-=3600000}
        g.collect(Date.now())
      }
      break
    case 'meet': return showMeet(i)
    case 'duel': return duel(i)
    case 'direct': return duel(i,true)
    case 'autoTeam':g.formTeam();rosterTag='全部';feedback('已编队 · 上阵 '+squad.length+'/3');break
    case 'rosterTag':rosterTag=arg;break
    case 'pendingTag':return decide(pendingSummary,arg)
    case 'compare':return compare(c)
    case 'replace':
    case 'release':{
      const old=cmd==='replace'?c:null
      if(!old&&!confirm('确认放走 '+label(g.pending)+'？无法撤销。'))return decide(pendingSummary,pendingTag)
      const incoming=g.pending
      if(!g.resolve(old))return decide()
      const guide=mediumGuide(incoming)
      if(guide){
        render(1)
        return popup(guide+skillInfo(incoming)+btn('返回','close'))
      }
      return render(1)
    }
    case 'daily':
      if(!g.available(l))return render()
      if(!confirm('每天仅一次，落败消耗次数，保底进度不变。挑战 '+l.boss.name+' 和守卫？'))return
      return fight(i,cmd)
    case 'rank': case 'raid': case 'fight': return fight(i,cmd)
    case 'mediumJoin':
      if(g.acceptMedium(c)){feedback(label(c)+' 已上阵');return render(1)}
      break
    case 'join': if(g.idle(c) && squad.length<3){squad.push(c);feedback(label(c)+' 已上阵')} break
    case 'out': feedback(label(squad.splice(i,1)[0])+' 已下阵'); break
    case 'up': squad.splice(i-1,0,squad.splice(i,1)[0]);feedback(label(squad[i-1])+' 移至第 '+i+' 位'); break
    case 'drop':
      if(g.idle(c) && confirm('确定遣散 '+label(c)+'？'+stats(c)+'。无法撤销。')){
        if(g.dismiss(c))feedback('已遣散 '+label(c)+' · +'+config.refund+' 小鱼干')
        if(!lands.some(l=>l.owned))g.restoreStreet(pool,region)
      }
      break
    case 'assign':
      return popup('<h2>派往'+l.name+'</h2><p>每 10 秒自动入账。召回后才可上阵。</p>'+
        (g.workers(l).map(({cat,fit})=>btn((fit?'★ 推荐 · ':'')+label(cat)+' · '+cat.talent+' · '+stats(cat),'work',i+','+cat.id,fit?'full dark':'full')).join('')||
        '<p>没有闲置小弟。可先去小弟页下阵。</p>')+btn('返回','close'))
    case 'work':{
      const [land,id]=arg.split(',').map(Number)
      const worker=cats.find(cat=>cat.id===id)
      if(g.assign(lands[land],worker,Date.now()))feedback(label(worker)+' 已派往'+lands[land].name)
      break
    }
    case 'recall': feedback('已召回 '+label(l.worker));g.recall(l,Date.now()); break
    case 'filter':filter=arg;break
    case 'remove':if(g.remove(arg))feedback('已卸下 '+skillName(arg));break
    case 'equip':
      if(g.equip(arg)){feedback('已装备 '+skillName(arg));break}
      return popup('<h2>装备 '+skillName(arg)+'</h2><p>选择要换下的技能，保留等级和觉醒。</p>'+
        hero.equipped.map(id=>btn('换下 '+skillName(id),'swap',arg+','+id,'full dark')).join('')+btn('取消','close','','full'))
    case 'swap':{
      const [next,old]=arg.split(',')
      if(g.equip(next,old))feedback(skillName(old)+' → '+skillName(next))
      break
    }
    case 'unlock':
      if(g.unlock(arg)){
        render()
        const skill=config.skills.find(s=>s[0]===arg)
        const t=g.tier(skill)
        return popup('<h2>'+t.name+' · Lv.'+t.level+'</h2>'+furGain+'<p>'+t.current+'</p>'+
          (t.next?'<small>下一级 · '+t.next+'</small>':'<b>已满级</b>')+(hero.equipped.includes(arg)?'<small>当前已装备</small>':wearButton(arg))+btn('收下','close','','full cta'))
      }
      break
    case 'train':if(g.train())feedback('阿橘升至 Lv.'+hero.level+' · '+stats(hero)+' · 猫毛 +1');break
  }
  render()
})
function pause(){
  if(blocked||leaving||hiddenAt!==null)return
  hiddenAt=Date.now()
  g.collect(hiddenAt)
  save()
}
function resume(){
  if(blocked||leaving||hiddenAt===null)return
  g.offline(hiddenAt,Date.now())
  hiddenAt=null
  g.tickEvents(Date.now())
  if(modal.open&&modal.querySelector('[data-cmd=knit]'))showBox()
  returnNotice=!!g.bank
  render()
  if(returnNotice)showOffline()
}
document.addEventListener('visibilitychange',()=>document.hidden?pause():resume())
window.addEventListener('storage',e=>{
  if(!leaving&&(e.key===saveKey||e.key===null)&&e.storageArea===localStorage)currentSave()
})
window.addEventListener('pagehide',()=>{
  pause()
  leaving=true
  releaseLock?.()
})
window.addEventListener('pageshow',e=>{
  if(e.persisted)location.reload()
  else resume()
})
setInterval(()=>{
  if(blocked||leaving||hiddenAt!==null)return
  if(boxDay!==g.knitted()){
    updateBox()
    if(modal.open&&modal.querySelector('[data-cmd=knit]'))showBox()
  }
  if(returnNotice)showOffline()
  const before=g.fish, now=Date.now()
  if(g.tickEvents(now)){
    save()
    if($('#events'))$('#events').innerHTML=eventStrip()
    else $('nav [data-arg="0"]').textContent='街头 ✦'
  }
  if(page===2)document.querySelectorAll('main [data-cmd="fight"]').forEach(b=>{
    const l=lands[Number(b.dataset.arg)]
    if(l.owned)b.textContent=replayLabel(l)
  })
  if(page===2)document.querySelectorAll('main [data-cmd="daily"]').forEach(b=>{
    const l=lands[Number(b.dataset.arg)]
    if(b.disabled && g.available(l))render()
  })
  const changed=g.collect(now)
  if(changed || before!==g.fish){
    save()
    balance()
    if(changed || (page===3 && !modal.open)) render()
    else updateTips()
  }
  if(!modal.open && now>=refresh){
    spawnBatch()
    if(page===0) render()
    else save()
  }
  if($('#seconds')) $('#seconds').textContent=countdown(now)
},500)
// 首屏和待处理事件都能恢复后才允许第一次写入。
function startGame(){
  if(g.records.capture&&pool?.[g.records.capture.index]?.id!==g.records.capture.id)delete g.records.capture
  if(!pool || (!g.records.capture&&Date.now()>=refresh)) spawnBatch()
  else g.restoreStreet(pool,region)
  g.tickEvents(Date.now())
  render()
  if(g.records.capture)showCapture()
  else if(g.pending)decide()
  else if(returnNotice)showOffline()
}
function enableSave(){
  if(blocked||leaving)return
  writable=true
  save()
}
if(!blocked){
  try{startGame()}
  catch(error){
    if(baseline===null)throw error
    console.error(error)
    guard('存档恢复失败，原始数据已保留。可重试，或备份后从头开始。',true)
  }
}
// 支持 Web Locks 时只允许一个活动写入页。旧浏览器仍逐次比对原文。
if(!blocked&&navigator.locks){
  navigator.locks.request(saveKey,{ifAvailable:true},lock=>{
    if(leaving||blocked)return
    if(!lock)return conflict()
    enableSave()
    return new Promise(resolve=>{releaseLock=resolve})
  }).catch(()=>guard('无法锁定本机存档，请关闭其他页面后重试。'))
}else enableSave()
