const skillPowers=Object.fromEntries(
  (typeof module==='undefined'?config:require('./config')).skills.map(s=>[s[0],s[6]])
)
function skillLevel(cat,id){
  return cat.skills?.includes(id)?(cat.ranks?.[id]||1):0
}
function power(cat,id){
  return skillPowers[id][skillLevel(cat,id)-1]||0
}
function percent(value,rate){
  return Math.ceil(value*rate/100)
}
function battle(left,right) {
  const teams=[left,right].map(team=>team.map(c=>({
    ...c,max:c.hp,base:c.atk,turn:0,kills:0,skills:c.skills||[],shield:0
  })))
  const sizes=teams.map(t=>t.length)
  const royal=teams.map(t=>Math.max(0,...t.map(c=>power(c,'king'))))
  const frames=[]
  for(let tick=1;tick<=60;tick++){
    const pair=teams.map(t=>t[0]), notes=[]
    const hits=pair.map((c,i)=>{
      const first=!c.turn++
      const foe=pair[1-i]
      let damage=c.atk
      const note=s=>notes.push(c.name+' · '+s)
      if(first && c.skills.includes('guard')){
        c.shield=percent(c.max*(sizes[i]-teams[i].length),power(c,'guard'))
        if(c.shield) note('兄弟撑腰 护盾 +'+c.shield)
      }
      if(first && c.burst){damage+=c.burst;note('首击 +'+c.burst)}
      if(first && c.skills.includes('punch')){damage=percent(damage,power(c,'punch'));note('重爪')}
      if(c.name==='黑仔' && c.lastFoe!==foe){
        damage=Math.ceil(damage*2.5)
        note('偷袭')
      }
      if(c.skills.includes('shadow') && c.lastFoe!==foe){
        damage+=percent(c.base,power(c,'shadow'))
        note('影袭')
      }
      c.lastFoe=foe
      if(c.skills.includes('rage') && c.hp*2<=c.max){
        damage=percent(damage,100+power(c,'rage'))
        note('老大震怒')
      }
      if(royal[1-i]){
        damage=percent(damage,100-royal[1-i])
        notes.push('猫王威压')
      }
      return damage
    })
    // 双方先结算伤害与复活，再判定击杀和回复。
    pair.forEach((c,i)=>{
      const block=Math.min(c.shield,hits[1-i])
      c.shield-=block
      c.hp=Math.max(0,c.hp-hits[1-i]+block)
      if(!c.hp && c.skills.includes('life') && !c.revived){
        c.revived=true
        c.hp=percent(c.max,power(c,'life'))
        notes.push('九条命 · 复活')
      }
    })
    pair.forEach((c,i)=>{
      if(!c.hp){
        teams[i].shift()
        notes.push(c.name+' 退场')
        if(c.pass && teams[i].length) teams[i][0].atk+=c.pass
        return
      }
      const heal=(n,title)=>{
        const amount=Math.min(c.max-c.hp,Math.ceil(n))
        c.hp+=amount
        if(amount) notes.push(c.name+' · '+title+' +'+amount)
      }
      if(c.name==='肥彪' && c.turn%3===0) heal(c.max*.2,'干饭时间')
      if(c.skills.includes('leech')) heal(percent(hits[i],power(c,'leech')),'偷吃鱼干')
      if(!pair[1-i].hp){
        if(c.name==='刀哥'){
          c.atk=c.base+Math.ceil(c.base*.4*++c.kills)
          notes.push('越战越勇 · 攻 '+c.atk)
          heal(c.max*.25,'回血')
        }
        if(c.skills.includes('chain')) heal(percent(c.max,power(c,'chain')),'乘胜追击')
      }
    })
    frames.push({pair:pair.map(({lastFoe,...c})=>c),hits,notes})
    if(teams.some(t=>!t.length))break
  }
  return {frames,result:Number(!!teams[0].length)-Number(!!teams[1].length)}
}
function hit(delay,limit) {
  return delay >= 0 && delay <= limit
}

function createGame(cfg, random=Math.random) {
  let serial=0
  const hero={...cfg.hero,level:1,skills:[]}
  const totals={}
  const cats=[], squad=[]
  const lands=cfg.streets.map(([name,boss,hp,atk,count,rate],i)=>({
    name,rate,owned:false,worker:null,
    boss:{name:boss,hp,atk,grade:'高级',color:['#ffbe74','#899db0','#e99e82'][i]},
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
    if(!cost || state.fish<cost) return false
    state.fish=Math.round((state.fish-cost)*100)/100
    hero.level++
    if(key==='attack') hero.atk+=3
    else hero.hp+=10
    return true
  }
  function idle(c){
    return cats.includes(c) && !squad.includes(c) && !lands.some(l=>l.worker===c)
  }
  function assign(l,c,now){
    if(!l.owned || l.worker || !idle(c)) return false
    collect(now)
    l.worker=c
    if(c.name==="刀哥") l.fame=Math.max(20,l.fame)
    l.since=now
    return true
  }
  const count=name=>cats.filter(c=>c.name===name).length
  function progress([,,,key]){
    if(key==='fish') return state.fish
    if(key==='land') return lands.filter(l=>l.owned).length
    return totals[key]||0
  }
  function tier(skill){
    const [id,name,template,key,needs,source,effects,extra]=skill
    const level=skillLevel(hero,id)
    const max=effects.length
    const describe=n=>n?template.replace('#',effects[n-1]+'%'):'未解锁'
    const conditions=[]
    if(level<max){
      conditions.push({title:source,value:progress(skill),need:needs[level]})
      if(extra?.[level+1]){
        const place=extra[0]
        const value=lands.reduce((sum,l)=>sum+(place==='全街'||l.name===place?l.rank||0:0),0)
        conditions.push({title:place==='全街'?'全街立威等级之和':place+'立威等级',value,need:extra[level+1]})
      }
    }
    const ready=level<max && conditions.every(c=>c.value>=c.need)
    return {id,name,level,max,conditions,ready,current:describe(level),
      next:level<max?describe(level+1):'',cost:key==='fish'?needs[level]:0}
  }
  function unlock(id){
    const skill=cfg.skills.find(s=>s[0]===id)
    if(!skill)return false
    const {ready,cost,level}=tier(skill)
    if(!ready)return false
    state.fish=Math.round(100*(state.fish-cost))/100
    if(!level)hero.skills.push(id)
    hero.ranks??={}
    hero.ranks[id]=level+1
    return true
  }
  const permanent=l=>l.rank>=cfg.maxRank
  function schedule(l,now){
    l.next=now+60000*Math.floor(cfg.raidMin+random()*(cfg.raidMax-cfg.raidMin+1))
  }
  function enemies(l,action='fight'){
    const power=action==='rank'?1+.35*(l.rank+1):action==='raid'?1+.2*l.rank:1
    const raid=action==='raid'
    const attack=raid && l.raid==='黑爪帮'?1.25:1
    const health=raid && l.raid==='鱼骨帮'?1.25:1
    const guards=raid && l.raid==='夜市帮'?[...l.guards,l.guards[0]]:l.guards
    return [...guards,l.boss].map((c,i)=>({
      ...c,name:action==='raid'?(i===guards.length?l.raid:'打手'):c.name,
      hp:Math.ceil(c.hp*power*health),atk:Math.ceil(c.atk*power*attack)
    }))
  }
  function decay(l){
    const worker=l.worker
    if(permanent(l))return 0
    if(!worker)return 30
    return ({普通:20,中级:10,高级:5}[worker.grade]||20)*(worker.name==='黑仔'?.5:1)
  }
  function revenue(l){
    if(!l.worker)return 0
    const p=l.fame
    const factor=p>=100?1.5:p>=80?1.2:p>=50?1:p>=30?.75:p>0?.5:.2
    return Math.round(100*l.rate*factor*(1+l.rank*.2)*(l.worker.name==='肥彪'?1.3:1))/100
  }
  function update(l,now){
    if(!l.owned || permanent(l))return false
    const old=Math.floor(l.fame)
    const elapsed=Math.floor(Math.max(0,now-l.updated)/60000)*60000
    l.updated+=elapsed
    const floor=l.worker?.name==='刀哥'?20:0
    l.fame=Math.max(floor,l.fame-decay(l)*elapsed/3600000)
    if(!l.raid && now>=l.next){
      l.raid=['黑爪帮','夜市帮','鱼骨帮'][Math.floor(random()*3)]
      l.fame=Math.max(floor,l.fame-25)
      return true
    }
    return old!==Math.floor(l.fame)
  }
  function collect(now){
    let changed=false
    for(const l of lands){
      if(update(l,now))changed=true
      if(!l.worker)continue
      const ticks=Math.floor((now-l.since)/cfg.incomeMs)
      if(ticks>0){
        state.fish=Math.round(100*(state.fish+ticks*revenue(l)))/100
        l.since+=ticks*cfg.incomeMs
      }
    }
    return changed
  }
  function recall(l,now){
    collect(now)
    l.worker=null
  }
  function encounter(target,action='fight'){
    let done=false
    return (result,now=Date.now())=>{
      if(done)return
      done=true
      const land=lands.includes(target),win=result===1
      const reward=win?(land?(action==='raid'?24:12):8):2
      state.fish=Math.round(100*(state.fish+reward))/100
      let recruit,notice=''
      if(win && land && !target.owned){
        Object.assign(target,{owned:true,rank:0,fame:100,updated:now,raid:null})
        schedule(target,now)
        recruit={...target.boss,id:++serial}
      }else if(win && land && action==='raid' && target.raid){
        target.raid=null
        target.fame=100
        schedule(target,now)
        notice='入侵已击退，威望回满！'
      }else if(win && land && action==='rank' && !permanent(target)){
        target.rank++
        if(target.rank===3 && count(target.boss.name)<cfg.cap){
          recruit={...target.boss,id:++serial}
        }
        target.fame=100
        if(permanent(target))target.raid=null
        notice=permanent(target)?'永久统治！威望锁定，免受入侵。':'立威成功 · 等级 '+target.rank+'，威望回满！'
      }else if(win && !land && !cats.includes(target) && count(target.name)<cfg.cap)recruit=target
      if(recruit){
        cats.push(recruit)
        for(const key of [land?'boss':'street',recruit.name])totals[key]=(totals[key]||0)+1
      }
      return {reward,recruit,notice}
    }
  }
  function snapshot(){
    return {hero,cats,serial,totals,fish:state.fish,squad:squad.map(c=>c.id),
      lands:lands.map(({owned,rank,fame,updated,next,raid,worker})=>({owned,rank,fame,updated,next,raid,worker:worker?.id}))}
  }
  function restore(data,now){
    Object.assign(hero,data.hero)
    Object.assign(totals,data.totals)
    cats.push(...data.cats)
    const find=id=>cats.find(c=>c.id===id)
    squad.push(...data.squad.map(find))
    serial=data.serial
    state.fish=data.fish
    data.lands.forEach((l,i)=>Object.assign(lands[i],l,{worker:find(l.worker),since:now}))
    collect(now)
  }
  return Object.assign(state,{snapshot,restore,count,enemies,spawn,train,idle,assign,collect,recall,encounter,
    permanent,progress,tier,unlock,revenue,decay})
}
function strike(me,foe,delay,limit){
  const ok=hit(delay,limit)
  const victim=ok?foe:me
  const punch=ok && !me.hitOnce && me.skills?.includes('punch')
  if(ok) me.hitOnce=true
  const damage=ok?percent(me.atk,punch?power(me,'punch'):100):foe.atk
  victim.hp=Math.max(0,victim.hp-damage)
  return {ok,damage,punch,result:!me.hp?-1:!foe.hp?1:0}
}
if(typeof module!=='undefined') module.exports={battle,hit,createGame,strike}
