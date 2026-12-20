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
  function collect(now){
    for(const l of lands){
      if(!l.worker) continue
      const ticks=Math.floor((now-l.since)/cfg.incomeMs)
      if(ticks>0){
        state.fish+=ticks*l.rate
        l.since+=ticks*cfg.incomeMs
      }
    }
  }
  function recall(l,now){
    collect(now)
    l.worker=null
  }
  // 每次开战创建一次结算函数，跳过演出和正常结束共用。
  function encounter(target){
    let done=false
    return result=>{
      if(done) return
      done=true
      const land=lands.includes(target)
      const win=result===1
      const reward=win?(land?12:8):2
      state.fish+=reward
      let recruit
      if(win && land && !target.owned){
        target.owned=true
        recruit={...target.boss,id:++serial}
      }else if(win && !land && !cats.includes(target)) recruit=target
      if(recruit) cats.push(recruit)
      return {reward,recruit}
    }
  }
  return Object.assign(state,{spawn,train,idle,assign,collect,recall,encounter})
}
function strike(me,foe,delay,limit){
  const ok=hit(delay,limit)
  const victim=ok?foe:me
  const damage=ok?me.atk:foe.atk
  victim.hp=Math.max(0,victim.hp-damage)
  return {ok,damage,result:!me.hp?-1:!foe.hp?1:0}
}
if(typeof module!=='undefined') module.exports={battle,hit,createGame,strike}
