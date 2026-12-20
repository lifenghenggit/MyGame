function battle(left, right) {
  const teams = [left,right].map(team => team.map(cat => ({...cat, fresh:true})))
  const frames = []
  for (let tick=1; tick<=60; tick++) {
    const pair = teams.map(team => team[0])
    const hits = pair.map(c => c.atk + (c.fresh ? c.burst || 0 : 0))
    const notes = []
    pair.forEach((c,i) => {
      const label = (i ? '敌方' : '我方') + c.name
      if (c.fresh && c.burst) notes.push(label+' 首击 +'+c.burst)
      c.fresh = false
      c.hp = Math.max(0,c.hp-hits[1-i])
      if (!c.hp) {
        teams[i].shift()
        notes.push(label+' 退场')
        if (c.pass && teams[i].length) {
          teams[i][0].atk += c.pass
          notes.push(teams[i][0].name+' 攻击 +'+c.pass)
        }
      }
    })
    frames.push({pair:pair.map(c=>({...c})), hits, notes})
    if (teams.some(t=>!t.length)) break
  }
  return {frames, result: Number(!!teams[0].length)-Number(!!teams[1].length)}
}
function hit(delay,limit) {
  return delay >= 0 && delay <= limit
}

function createGame(cfg, random=Math.random) {
  let serial=0
  const hero={...cfg.hero,level:1}
  const cats=[], squad=[]
  const lands=cfg.streets.map(([name,boss,hp,atk,count,rate],i)=>({
    name,rate,owned:false,worker:null,
    boss:{name:boss,hp,atk,grade:'高级',pass:4+i*4,color:['#ffbe74','#899db0','#e99e82'][i]},
    guards:Array.from({length:count},()=>({name:'守卫',hp:Math.round(hp*.45),atk:Math.ceil(atk*.72)}))
  }))
  const state={hero,cats,squad,lands,fish:0}
  function spawn(){
    const [name,color]=cfg.breeds[Math.floor(random()*cfg.breeds.length)]
    const rare=random()<cfg.rare
    const roll=()=>.65+random()*.35+(rare ? .18 : 0)
    return {name,color,id:++serial,grade:rare?'中级':'普通',
      hp:Math.round(hero.hp*roll()),atk:Math.round(hero.atk*roll()),burst:rare?5:0}
  }
  function train(key){
    const cost=cfg.prices[key]
    if(!cost || state.fish<cost || (key==='boost' && hero.boost)) return false
    state.fish-=cost
    hero.level++
    if(key==='boost'){
      hero.boost=true
      hero.hp*=2
      hero.atk*=2
    }else if(key==='attack') hero.atk+=3
    else hero.hp+=10
    return true
  }
  function idle(c){
    return cats.includes(c) && !squad.includes(c) && !lands.some(l=>l.worker===c)
  }
  function assign(l,c,now){
    if(!l.owned || l.worker || !idle(c)) return false
    l.worker=c
    l.since=now
    return true
  }
  const count=name=>cats.filter(c=>c.name===name).length
  function enemies(l){
    const wave=l.unstable?l.wave:0
    return [...l.guards,l.boss].map((c,i)=>({
      ...c,name:wave?(i===l.guards.length?'新老大':'新打手'):c.name,
      hp:Math.ceil(c.hp*(1+wave*.25)),atk:Math.ceil(c.atk*(1+wave*.25))
    }))
  }
  function collect(now){
    let changed=false

    for(const l of lands){
      if(l.owned && now>=l.next){
        const waves=1+Math.floor((now-l.next)/cfg.cycle)
        l.wave+=waves
        l.next+=waves*cfg.cycle
        l.unstable=true
        changed=true
      }
      if(!l.worker) continue
      const ticks=Math.floor((now-l.since)/cfg.incomeMs)
      if(ticks>0){
        state.fish+=ticks*l.rate*(l.unstable ? .5 : 1)
        l.since+=ticks*cfg.incomeMs
      }
    }
    return changed
  }
  function recall(l,now){
    collect(now)
    l.worker=null
  }
  // 每次开战创建一次结算函数，跳过演出和正常结束共用。
  function encounter(target){
    let done=false
    const challenged=target.unstable && target.wave
    return (result,now=Date.now())=>{
      if(done) return
      done=true
      const land=lands.includes(target)
      const win=result===1
      const reward=win?(land?12:8):2
      state.fish+=reward
      let recruit,secured=false
      if(land && win && challenged && challenged===target.wave && target.unstable){
        secured=true
        target.unstable=false
      }
      if(win && land && !target.owned){
        Object.assign(target,{owned:true,wave:0,next:now+cfg.cycle,unstable:false})
        recruit={...target.boss,id:++serial}
      }else if(win && !land && !cats.includes(target) && count(target.name)<cfg.cap) recruit=target
      if(recruit) cats.push(recruit)
      return {reward,recruit,secured}
    }
  }
  function snapshot(){
    return {hero,cats,serial,fish:state.fish,squad:squad.map(c=>c.id),
      lands:lands.map(({owned,wave,next,unstable,worker})=>({owned,wave,next,unstable,worker:worker?.id}))}
  }
  function restore(data,now){
    Object.assign(hero,data.hero)
    cats.push(...data.cats)
    const find=id=>cats.find(c=>c.id===id)
    squad.push(...data.squad.map(find))
    serial=data.serial
    state.fish=data.fish
    data.lands.forEach((l,i)=>Object.assign(lands[i],l,{worker:find(l.worker),since:now}))
    collect(now)
  }
  return Object.assign(state,{snapshot,restore,count,enemies,spawn,train,idle,assign,collect,recall,encounter})
}
function strike(me,foe,delay,limit){
  const ok=hit(delay,limit)
  const victim=ok?foe:me
  const damage=ok?me.atk:foe.atk
  victim.hp=Math.max(0,victim.hp-damage)
  return {ok,damage,result:!me.hp?-1:!foe.hp?1:0}
}
if(typeof module!=='undefined') module.exports={battle,hit,createGame,strike}
