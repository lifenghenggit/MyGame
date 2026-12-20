const $=s=>document.querySelector(s)
const g=createGame(config)
const {hero,cats,squad,lands}=g
const modal=$('dialog')
const tabs=['街头','小弟','地盘','成长']
const saveKey='catstreet-v3'
let page=0,pool,refresh
try{
  const saved=JSON.parse(localStorage.getItem(saveKey))
  if(saved){
    g.restore(saved.game,Date.now())
    pool=saved.pool
    refresh=saved.refresh
  }
}catch{ $('#saveState').textContent='本机存档不可用' }
function save(){
  try{localStorage.setItem(saveKey,JSON.stringify({game:g.snapshot(),pool,refresh}))}
  catch{$('#saveState').textContent='本机存档不可用'}
}
function spawnBatch(){
  pool=Array.from({length:5},g.spawn)
  refresh=Date.now()+config.refreshMs
}
if(!pool || Date.now()>=refresh) spawnBatch()
const face=c=>'<span aria-hidden="true" class="cat" style="--fur:'+(c.color||'#baa693')+'">ˋᴥˊ</span>'
const label=c=>c.name+(c.id?' #'+c.id:'')
const stats=c=>'血 '+c.hp+' · 攻 '+c.atk+(c.pass?' · 退场传攻 +'+c.pass:c.burst?' · 首击 +'+c.burst:'')
const lineup=()=>[...squad,hero].map(label).join(' → ')
const row=body=>'<div class="row">'+body+'</div>'
const card=body=>'<section class="card">'+body+'</section>'
function btn(title,cmd,arg='',style='',disabled=false){
  return '<button data-cmd="'+cmd+'" data-arg="'+arg+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+title+'</button>'
}
function popup(html){
  modal.innerHTML=html
  if(!modal.open) modal.showModal()
  modal.scrollTop=0
}
function balance(){
  $('#money').textContent='小鱼干 '+g.fish
}
function goal(){
  if(lands.some(l=>l.unstable)) return '新势力来袭！去地盘立威，恢复全额收入。'
  if(lands.every(l=>l.owned)) return '全街称王！换套阵容再战旧敌。'
  if(!cats.length) return '点一只猫，单挑收下首位小弟。'
  if(!squad.length && cats.some(g.idle)) return '去「小弟」选一只上阵，让它替你打头阵。'
  if(!lands.some(l=>l.owned)) return '去「地盘」挑战纸箱巷，赢下第一块地盘。'
  if(!lands.some(l=>l.worker)) return '去「地盘」派闲置小弟经营，持续赚小鱼干。'
  if(!hero.boost) return '攒够 32 小鱼干，去「成长」突破，血攻翻倍！'
  return '带队拿下剩余地盘，称霸猫街！'
}
function render(next=page){
  if(next!==page) window.scrollTo(0,0)
  page=next
  save()
  balance()
  $('#guide').innerHTML='<b>下一步</b>　'+goal()
  $('nav').innerHTML=tabs.map((n,i)=>btn(n,'go',i,i===page?'active':'')).join('')
  $('main').innerHTML=[street,roster,territory,growth][page]()
}
function countdown(now){
  const seconds=Math.max(0,Math.ceil((refresh-now)/1000))
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function street(){
  const spots=pool.map((c,i)=>!c?'<div class="walk"><small>已收服 · 待刷新</small></div>':'<div class="walk" style="animation-delay:-'+i*.8+'s">'+
    btn(face(c)+'<br>'+c.name+' · '+c.grade+'<small>血 '+c.hp+'　攻 '+c.atk+'</small>','meet',i,c.burst?'rare':'')+'</div>')
  spots.splice(2,0,'<div class="walk">'+face(hero)+'<br><b>阿橘 · 我</b><br>Lv.'+hero.level+'</div>')
  return row('<h2>街头寻猫</h2><small><span id="seconds">'+countdown(Date.now())+'</span> 后刷新</small>')+
    '<div id="map">'+spots.join('')+'</div>'+
    row('<small>金色为中级 · 点猫查看对手</small>'+btn('▶ 模拟广告刷新','ad'))+
    card('<b>出战顺序</b><p>'+lineup()+'</p><small>阿橘 '+stats(hero)+' · 最后出场</small>')
}
function roster(){
  const team=squad.map((c,i)=>card('<b>'+ (i+1)+'　'+label(c)+'</b>　'+stats(c)+
    row(btn('前移','up',i,'',!i)+btn('下阵','out',i)))).join('')
  return '<h2>上阵 '+squad.length+'/3 · 阿橘压轴</h2>'+team+
    '<p>收服后可上阵、派遣或遣散。编号区分同名猫，同品种最多 10 只。</p>'+
    cats.filter(c=>!squad.includes(c)).map(c=>{
      const land=lands.find(l=>l.worker===c)
      return card(face(c)+'　<b>'+label(c)+' · '+c.grade+' '+g.count(c.name)+'/10</b><p>'+stats(c)+'</p>'+
        (land?btn(land.name+' 经营中 · 去召回','go',2):row(btn('上阵','join',c.id,'dark',squad.length>=3)+btn('遣散','drop',c.id))))
    }).join('')+btn('去街头招募','go',0,'full')
}
function territory(){
  return '<h2>地盘 '+lands.filter(l=>l.owned).length+'/3</h2><p>'+lineup()+'</p><small>攻占后每 72 小时出现更强的新势力。立威前收入减半，击退后恢复。</small>'+
    lands.map((l,i)=>{
      const boss=g.enemies(l).at(-1)
      const hours=Math.ceil((l.next-Date.now())/3600000)
      const status=!l.owned?'未占领':l.unstable?'第 '+l.wave+' 波 · 待立威':'稳固 · '+hours+'h 内来袭'
      return card(row('<h2>'+l.name+'</h2><b class="'+(l.unstable?'warn':'')+'">'+status+'</b>')+
        '<p>'+l.guards.length+' 名守卫 → '+boss.name+' · '+stats(boss)+'</p>'+
        (l.owned?'<p>每 10 秒 +'+l.rate*(l.unstable ? .5 : 1)+' 小鱼干 · '+(l.worker?label(l.worker):'空闲')+'</p>':'')+
        row(btn(l.unstable?'立威':l.owned?'复战':'挑战 '+l.name,'fight',i,l.unstable?'cta':'dark')+
          (l.owned?(l.worker?btn('召回','recall',i):btn('派遣','assign',i,'cta')):'')))
    }).join('')+(lands.some(l=>l.owned)?'<details><summary>试玩工具</summary>'+btn('所有已占地盘快进 3 天','advance')+'<p>只推进来袭计时，波次增强会保存。</p></details>':'')
}
function growth(){
  const choices=[['attack','攻击 +3'],['health','生命 +10'],['boost','突破 · 当前生命和攻击翻倍']]
  return card('<h2>'+face(hero)+' 阿橘 Lv.'+hero.level+(hero.boost?' · 街头霸王':'')+'</h2><p>'+stats(hero)+'</p>'+
    '<p>攻击越高，单挑需要命中的次数越少。生命越高，能扛住的失误越多。</p>')+
    choices.map(([key,title])=>{
      if(key==='boost' && hero.boost) return '<p>本轮突破已完成</p>'
      const cost=config.prices[key], gap=cost-g.fish
      return card('<b>'+title+'</b>'+btn(cost+' 小鱼干'+(gap>0?' · 还差 '+gap:' · 确认提升'),'train',key,'full cta',gap>0))
    }).join('')+btn('继续找猫','go',0,'full')
}
function ad(){
  busy=true
  popup('<h2>模拟激励广告</h2><p>完整观看后刷新街头，提前关闭不刷新。</p><progress class="full" max="3" value="0"></progress><button id="cancelAd">提前关闭</button>')
  const start=performance.now()
  function stop(){
    clearInterval(timer)
    busy=false
    modal.close()
    render()
  }
  const timer=setInterval(()=>{
    const ms=performance.now()-start
    $('dialog progress').value=ms/1000
    if(ms>=config.adMs){
      spawnBatch()
      stop()
    }
  },100)
  $('#cancelAd').onclick=stop
}
function showMeet(i){
  const c=pool[i]
  if(g.count(c.name)>=config.cap)return popup('<h2>'+c.name+' 已满 10/10</h2><p>请先遣散一只同品种小弟。</p>'+row(btn('返回','close')+btn('管理小弟','go',1)))
  popup('<h2>'+face(c)+' '+c.name+' · '+c.grade+'</h2><p>'+stats(c)+'</p><p>阿橘 · '+stats(hero)+'</p>'+
    '<p>随机抽取一种单挑玩法。命中按攻击力扣血，失误被反击。持有同品种 '+g.count(c.name)+'/10。</p><p>赢得 8 小鱼干并收服，输得 2 小鱼干。</p>'+
    row(btn('返回','close')+btn('开始单挑','duel',i,'cta')))
}
function bars(pair){
  $('#arena').innerHTML=pair.map(c=>'<div>'+face(c)+'<br><b>'+label(c)+'</b><progress max="'+c.max+'" value="'+c.hp+'"></progress>'+c.hp+' / '+c.max+'</div>').join('')
}
function fighter(c){return {...c,max:c.hp}}
let busy=false
function finish(settle,result,history='',retry=''){
  g.collect(Date.now())
  const {reward,recruit,secured}=settle(result)
  busy=false
  render()
  const next=recruit && squad.length<3?btn('立即上阵','join',recruit.id,'cta'):
    recruit?btn('调整阵容','go',1,'cta'):retry
  popup('<h2>'+['落败','平局','胜利'][result+1]+' · +'+reward+' 小鱼干</h2>'+
    (secured?'<p>立威成功！收入恢复至 100%。</p>':'')+
    (recruit?'<p>'+face(recruit)+' 收服'+recruit.grade+'小弟 <b>'+label(recruit)+'</b></p><p>'+stats(recruit)+'</p>':'')+
    '<p>余额 '+g.fish+' · '+(g.fish<8?'升级还差 '+(8-g.fish):'可以升级')+'</p>'+
    (result!==1?'<p>试试提升攻击、调整出场顺序，或换个对手。</p>':'')+
    row(btn('返回','close')+btn('成长','go',3)+next)+history)
}
function duel(i){
  const target=pool[i], settle=g.encounter(target)
  const me=fighter(hero), foe=fighter(target)
  const mode=Math.floor(Math.random()*config.modes.length)
  const moves=['出爪','扑咬','闪避']
  const tips=['等按钮变黄再点，抢按或超时会被反击。','指针进入绿色区时点击，限时 4 秒。','2 秒内连点 6 次，抢到鱼干即可攻击。','出爪克扑咬，扑咬克闪避，闪避克出爪。先看对方，再点克制它的招式。']
  busy=true
  popup('<h2>'+config.modes[mode]+'</h2><div id="arena" class="row"></div><p>'+tips[mode]+'</p><b id="msg">准备好再开始</b><div id="play"><button class="full cta">准备好了</button></div>')
  bars([me,foe])
  const play=$('#play')
  play.firstChild.onclick=round
  function round(){
    let timer,frame,done=false,clicks=0
    const start=performance.now()
    const elapsed=()=>performance.now()-start
    const say=text=>$('#msg').textContent=text
    function resolve(ok){
      if(done)return
      done=true
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      const {damage,result}=strike(me,foe,ok?0:-1,config.windowMs)
      bars([me,foe])
      say((ok?'命中！对方':'被反击！阿橘')+' −'+damage+' 血')
      play.innerHTML='<button id="tap" class="full" disabled>'+(ok?'命中':'失手')+'</button>'
      setTimeout(()=>{
        if(!result)return round()
        if(result===1)pool[i]=null
        finish(settle,result,'',result===1?'':btn('再来','duel',i,'cta'))
      },550)
    }
    play.innerHTML='<button id="tap" class="full">等待…</button>'
    const tap=$('#tap')
    if(mode===0){
      say('等待黄色信号')
      let signal=null
      timer=setTimeout(()=>{
        tap.textContent='出爪！'
        tap.classList.add('cta')
        signal=elapsed()
        timer=setTimeout(()=>resolve(false),config.windowMs+1)
      },700+Math.random()*900)
      tap.onclick=()=>resolve(signal!==null && hit(elapsed()-signal,config.windowMs))
    }else if(mode===1){
      say('在绿色区域出拳')
      play.insertAdjacentHTML('afterbegin','<div class="track"><div id="needle"></div></div>')
      tap.textContent='出拳'
      const needle=$('#needle')
      let pos=0
      function draw(){
        pos=1-Math.abs(elapsed()%1800/900-1)
        needle.style.left=pos*99+'%'
        frame=requestAnimationFrame(draw)
      }
      draw()
      tap.onclick=()=>resolve(elapsed()<=4000 && pos>=.35 && pos<=.65)
      timer=setTimeout(()=>resolve(false),4000)
    }else if(mode===2){
      say('快点！2 秒内抢回鱼干')
      tap.textContent='拉！ 0 / 6'
      tap.onclick=()=>{
        tap.textContent='拉！ '+(++clicks)+' / 6'
        if(clicks>=6) resolve(elapsed()<=2000)
      }
      timer=setTimeout(()=>resolve(false),2000)
    }else{
      const opponent=Math.floor(Math.random()*3)
      say('对方用「'+moves[opponent]+'」 · 3 秒内反击')
      play.innerHTML=row(moves.map(m=>'<button>'+m+'</button>').join(''))
      play.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>resolve(elapsed()<=3000 && (j+1)%3===opponent))
      timer=setTimeout(()=>resolve(false),3000)
    }
  }
}
function fight(i){
  const l=lands[i], settle=g.encounter(l)
  const {frames,result}=battle([...squad,hero].map(fighter),g.enemies(l).map(fighter))
  busy=true
  popup('<h2>'+l.name+' · 自动接力</h2><p>'+lineup()+'</p><div class="row" id="arena"></div><div id="msg"></div><button class="full" id="skip">跳过演出</button>')
  const log=frames.map(f=>f.pair.map((c,j)=>label(c)+' −'+f.hits[1-j]).join(' / ')+' '+f.notes.join('，'))
  let n=0
  function end(){
    clearInterval(timer)
    finish(settle,result,'<details><summary>战报 · '+frames.length+' 拍</summary><ol>'+log.map(s=>'<li>'+s+'</li>').join('')+'</ol></details>',btn('复战','fight',i))
  }
  function step(){
    if(n===frames.length) return end()
    bars(frames[n].pair)
    $('#msg').textContent=log[n++]
  }
  const timer=setInterval(step,550)
  $('#skip').onclick=end
  step()
}
modal.oncancel=e=>{if(busy)e.preventDefault()}
$('#reset').onclick=()=>{if(confirm('清空本机进度，重新开始？')){try{localStorage.removeItem(saveKey)}catch{}location.reload()}}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-cmd]')
  if(!b || busy) return
  const {cmd,arg}=b.dataset
  const i=Number(arg), c=cats.find(cat=>cat.id===i), l=lands[i]
  modal.close()
  switch(cmd){
    case 'go': return render(i)
    case 'ad': return ad()
    case 'advance':
      if(confirm('所有已占地盘将迎来下一波新势力，确认快进？')){
        for(const land of lands) if(land.owned)land.next-=config.cycle
        g.collect(Date.now())
      }
      break
    case 'meet': return showMeet(i)
    case 'duel': return duel(i)
    case 'fight': return fight(i)
    case 'join': if(g.idle(c) && squad.length<3) squad.push(c); break
    case 'out': squad.splice(i,1); break
    case 'up': squad.splice(i-1,0,squad.splice(i,1)[0]); break
    case 'drop':
      if(g.idle(c) && confirm('确定遣散 '+label(c)+'？'+stats(c)+'。无法撤销。')) cats.splice(cats.indexOf(c),1)
      break
    case 'assign':
      return popup('<h2>派往'+l.name+'</h2><p>每 10 秒自动入账。召回后才可上阵。</p>'+
        (cats.filter(g.idle).map(cat=>btn(label(cat)+' · '+stats(cat),'work',i+','+cat.id,'full')).join('')||
        '<p>没有闲置小弟。可先去小弟页下阵。</p>')+btn('返回','close'))
    case 'work':{
      const [land,id]=arg.split(',').map(Number)
      g.assign(lands[land],cats.find(cat=>cat.id===id),Date.now())
      break
    }
    case 'recall': g.recall(l,Date.now()); break
    case 'train':
      if(g.train(arg)){
        render()
        return popup('<h2>'+(arg==='boost'?'突破成功！血攻翻倍':'升级成功')+'</h2><p>阿橘 · '+stats(hero)+'</p>'+row(btn('继续成长','close')+btn('挑战地盘','go',2,'cta')))
      }
  }
  render()
})
setInterval(()=>{
  const before=g.fish, now=Date.now()
  const changed=g.collect(now)
  if(changed || before!==g.fish){
    save()
    balance()
    if(changed || (page===3 && !modal.open)) render()
  }
  if(!modal.open && now>=refresh){
    spawnBatch()
    if(page===0) render()
    else save()
  }
  if($('#seconds')) $('#seconds').textContent=countdown(now)
},500)
render()
