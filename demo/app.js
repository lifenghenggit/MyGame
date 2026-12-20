const el = id => document.getElementById(id)
const {cats,levels,upgrade,windowMs} = config
const action = el('action')
const team = ['花姐','黑仔','刀哥','阿橘']
const roster = team.slice(0,3)
const wins = new Set()
let level = '门口', strong = false
const names = {门口:'守门战',小巷:'支线小巷',街头:'头目战'}
const ally = name => ({name,...cats[name],...(strong && name==='阿橘' ? upgrade : {})})
const enemy = name => ({name,...cats[name]})

function button(parent,text,fn,disabled=false) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = fn
  b.disabled = disabled
  el(parent).append(b)
}
function display(pair,hits) {
  el('arena').innerHTML = pair.map((c,i)=>{
    const max = (i ? enemy : ally)(c.name).hp
    return '<div>'+(i?'对方':'我方')+' · <b>'+c.name+'</b><progress max="'+max+'" value="'+c.hp+'"></progress>'+c.hp+'/'+max+' 血 · '+(hits ? '打出 '+hits[i] : '攻 '+c.atk)+'</div>'
  }).join('')
}
function render(message='') {
  const cleared = roster.includes('肥彪')
  el('hint').textContent = cleared ? '称霸猫街！试试让肥彪打头阵。' :
    wins.has('街头') ? '单挑肥彪，赢下两轮即可收服。' :
    !wins.has('小巷') ? '先试守门战。打不过就去支线小巷收服小白。' :
    !strong ? '小白已加入！突破后再挑战守门战。' :
    !wins.has('门口') ? '阿橘已突破，回门口试试身手。' : '守门战已过，去挑战头目肥彪。'
  el('levels').replaceChildren()
  for(const key in levels) button('levels',names[key]+(wins.has(key)?' ✓':''),()=>{
    level=key
    render()
  }, key==='街头' && !wins.has('门口'))
  display([ally(team[0]),enemy(levels[level][0])])
  el('log').textContent = message || '敌方顺序 · '+levels[level].join(' → ')
  action.textContent = '开战 · '+names[level]
  action.onclick = fight
  el('special').replaceChildren()
  if(wins.has('小巷') && !strong) button('special','突破阿橘 · 生命 36 / 攻击 13',()=>{
    strong=true
    level='门口'
    render('突破成功！生命 10 → 36，攻击 4 → 13')
  })
  if(wins.has('街头') && !cleared) button('special','单挑肥彪 · 三局两胜',duel)
  el('team').replaceChildren()
  team.forEach((name,i)=>{
    const c=ally(name)
    const row=document.createElement('div')
    row.className='row'
    row.innerHTML='<b>'+(i+1)+'</b>'+(i===3 ? '<b>阿橘 · 压轴</b>' :
      '<select aria-label="第'+(i+1)+'位">'+roster.map(n=>'<option>'+n+'</option>').join('')+'</select>')+
      '<small>血 '+c.hp+' · 攻 '+c.atk+'<br>'+(c.pass?'退场给下位加攻 '+c.pass:c.burst?'首击额外伤害 '+c.burst:i===3?(strong?'已突破':'待突破'):'持续攻击')+'</small>'
    const select=row.querySelector('select')
    if(select){
      select.value=name
      select.onchange=()=>{
        const j=team.indexOf(select.value)
        if(j>=0) team[j]=name
        team[i]=select.value
        render()
      }
    }
    el('team').append(row)
  })
}
function lock(){
  document.querySelectorAll('nav, #team, #special').forEach(n=>n.inert=true)
}
function unlock(){
  document.querySelectorAll('[inert]').forEach(n=>n.inert=false)
}
function fight(){
  lock()
  const {frames,result}=battle(team.map(ally),levels[level].map(enemy))
  let i=0
  el('history').replaceChildren()
  function step(){
    const f=frames[i++]
    display(f.pair,f.hits)
    const msg=i+' · '+f.pair.map(c=>c.name+' 剩 '+c.hp).join(' / ')+' '+f.notes.join('，')
    el('log').textContent=msg
    const item=document.createElement('li')
    item.textContent=msg
    el('history').append(item)
  }
  function finish(){
    clearInterval(timer)
    while(i<frames.length) step()
    if(result===1){
      if(level==='小巷' && !wins.has(level)) roster.push('小白')
      wins.add(level)
    }
    unlock()
    render(['落败','平局','胜利'][result+1]+' · '+i+' 拍 · '+el('history').lastChild.textContent)
    display(frames.at(-1).pair,frames.at(-1).hits)
  }
  const timer=setInterval(()=>i===frames.length?finish():step(),450)
  action.textContent='跳过演出'
  action.onclick=finish
  step()
}
function duel(){
  lock()
  display([ally('阿橘'),enemy('肥彪')])
  let a=0,b=0
  function round(){
    let signal=null
    action.disabled=false
    action.className='wait'
    action.textContent='等待信号…'
    el('log').textContent='阿橘 '+a+' ∶ '+b+' 肥彪 · 看到「出爪」后 '+windowMs+' 毫秒内点击，抢按判负。'
    let timer=setTimeout(()=>{
      action.className=''
      action.textContent='出爪！'
      signal=performance.now()
      timer=setTimeout(()=>score(false),windowMs+1)
    },1200+Math.random()*1400)
    action.onclick=()=>score(signal!==null && hit(performance.now()-signal,windowMs))
    function score(ok){
      clearTimeout(timer)
      action.onclick=null
      action.disabled=true
      action.className=''
      if(ok) a++
      else b++
      action.textContent=(ok?'命中':'失手')+' · '+a+' ∶ '+b
      setTimeout(()=>{
        if(Math.max(a,b)<2) return round()
        if(a===2) roster.push('肥彪')
        unlock()
        action.disabled=false
        render(a===2?'收服肥彪！可在下方换上阵。':'单挑失败，可以直接重试。')
      },750)
    }
  }
  round()
}
el('reset').onclick=()=>location.reload()
render()
