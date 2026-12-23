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
    ...c,max:c.hp,base:c.atk,turn:0,kills:0,skills:c.equipped??c.skills??[],
    awake:Object.fromEntries(Object.entries(c.awake||{}).filter(([k])=>(c.equipped??c.skills??[]).includes(k))),
    extra:[],shield:c.name==='大福'?percent(c.hp,40):c.entryShield||0
  })))
  const sizes=teams.map(t=>t.length)
  const leaders=teams.map(t=>t.at(-1))
  const royal=teams.map(t=>Math.max(0,...t.map(c=>power(c,'king'))))
  // 教学只改变纸箱巷首战。按开战编队判定，退场不会丢失满编加成。
  const tutorial=right.some(c=>c.tutorial)
  const full=sizes[0]===4
  const fighterName=c=>c.name+(c.id?' #'+c.id:'')
  const frames=[]
  for(let tick=1;tick<=60;tick++){
    const pair=teams.map(t=>t[0]), notes=[], effects=[]
    const effect=(c,text)=>effects.push(fighterName(c)+' · '+text)
    // 先手、追击、反击和连爪单独结算，不推进普通攻击次数。
    const actor=pair[0],enemy=pair[1]
    if(actor.seen!==enemy){
      actor.seen=enemy
      if(actor.awake.shadow)actor.extra.push('暗影突袭')
    }
    const extra=actor.extra.shift()
    const hits=pair.map((c,i)=>{
      if(extra && i)return 0
      const first=!extra && !c.turn++
      const foe=pair[1-i]
      if(tutorial && (c.tutorial || foe.tutorial)){
        if(i===0)notes.push(full?'猫多势众 · 满编压制肥彪':'以大欺小 · 缺少上阵小弟')
        if(!full)return i===0?0:foe.hp+foe.shield
        if(i===1)return 0
      }
      let damage=c.atk
      const note=s=>notes.push(c.name+' · '+s)
      if(extra){
        damage=extra==='疾风连爪'?percent(c.base,50):c.base
        note(extra)
      }else{
        if(first && c.awake.guard)c.atk+=percent(c.base,10*(sizes[i]-teams[i].length))
        if(first && c.awake.will)c.kills=Math.min(5,sizes[1-i]-teams[1-i].length)
        damage=c.atk+percent(c.base,Math.min(5,c.kills)*power(c,'will'))
        if(first && c.talent==='接棒' && teams[i].length<sizes[i]){
          const gain=percent(c.base,80)
          c.atk+=gain
          effect(c,'接棒 攻击 +'+gain+'，现为 '+c.atk)
          damage=c.atk
          note('接棒 · 攻击 '+c.atk)
        }
        if(first && c.skills.includes('guard')){
          const gain=percent(c.max*(sizes[i]-teams[i].length),power(c,'guard'))
          c.shield+=gain
          if(gain){
            note('兄弟撑腰 护盾 +'+gain)
            effect(c,'兄弟撑腰 护盾 +'+gain+'，合计 '+c.shield)
          }
        }
        if(first && c.burst){damage+=c.burst;note('首击 +'+c.burst)}
        if(first && c.talent==='截击'){effect(c,'截击 首击 +'+damage);damage*=2;note('截击')}
        if((first || (c.awake?.punch && c.lastFoe!==foe)) && c.skills.includes('punch')){
          const boosted=percent(damage,power(c,'punch'))
          const title=c.awake.punch?'连环重爪':'重爪'
          effect(c,title+' 攻击 +'+(boosted-damage)+'（减伤前）')
          note(title)
          damage=boosted
        }
        if(c.name==='黑仔' && c.lastFoe!==foe){
          damage=Math.ceil(damage*2.5)
          note('偷袭')
        }
        if(c.skills.includes('shadow') && c.lastFoe!==foe){
          damage+=percent(c.base,power(c,'shadow'))
          note('影袭')
        }
        c.lastFoe=foe
        if(c.boost){
          const boosted=percent(damage,100+c.boost)
          effect(c,'背水一战 攻击 +'+(boosted-damage)+'（复活后）')
          damage=boosted
          c.boost=0
          note('背水一战')
        }
        if(c.awake.rage){
          c.fury=Math.max(c.fury||0,Math.floor(100*(1-c.hp/c.max)),c.hp*2<=c.max?80:0)
          damage=percent(damage,100+c.fury)
          note('无尽怒火')
        }else if(c.skills.includes('rage') && c.hp*2<=c.max){
          damage=percent(damage,100+power(c,'rage'))
          note('老大震怒')
        }
        if(c.name==='闪电' && c.turn%2===0){damage*=2;note('连爪')}
        if(c.name==='白虎' && c.hp*2<=c.max){damage*=2;note('狂啸')}
      }
      const leader=leaders[1-i]
      if(leader.awake.domain || leader===foe && power(leader,'domain')){
        damage=percent(damage,100-power(leader,'domain'));notes.push('王者领域')
      }
      if(leader.awake.king && first){damage=percent(damage,70);notes.push('王者降临')}
      if(foe.exposed){
        const boosted=percent(damage,160)
        effect(c,'破甲增伤 +'+(boosted-damage)+'（减伤前）')
        damage=boosted
        note('破甲增伤')
      }
      if(royal[1-i]){
        damage=percent(damage,100-royal[1-i])
        notes.push('猫王威压')
      }
      if(foe.name==='公爵'){damage=percent(damage,75);notes.push('公爵 · 铁壁')}
      if(power(foe,'wall') && damage>percent(foe.max,power(foe,'wall'))){
        damage=percent(foe.max,power(foe,'wall'));notes.push('铜墙铁壁')
      }
      if(foe.talent==='截击' && !foe.blocked){
        foe.blocked=true
        effect(foe,'截击 挡下 '+damage+' 点攻击')
        notes.push(foe.name+' · 截击格挡')
        return 0
      }
      return tutorial && full && foe.tutorial ? Math.max(damage,Math.ceil(foe.max/3)) : damage
    })
    // 双方先结算伤害与复活，再判定击杀和回复。
    pair.forEach((c,i)=>{
      // 无尽猫王始终在场。按每拍实际伤害计分，不受剩余生命截断。
      if(c.endless){
        c.lost=hits[1-i]
        c.block=0
        c.damageTaken=(c.damageTaken||0)+c.lost
        return
      }
      c.lost=Math.min(c.hp,Math.max(0,hits[1-i]-c.shield))
      const block=Math.min(c.shield,hits[1-i])
      c.block=block
      c.shield-=block
      c.hp=Math.max(0,c.hp-hits[1-i]+block)
      if(!c.hp && c.awake.wall && !c.endured){
        c.endured=true;c.hp=1;notes.push('绝境坚守')
      }
      if(!c.hp && c.name==='独眼' && !c.revived){
        c.revived=1
        c.hp=percent(c.max,40)
        c.atk=percent(c.atk,130)
        notes.push('独眼 · 再起')
      }
      if(!c.hp && c.skills.includes('life') && (c.revived||0)<(c.awake?.life?2:1)){
        c.revived=(c.revived||0)+1
        c.hp=percent(c.max,power(c,'life'))
        if(c.awake.rage)c.fury=100
        c.boost=power(c,'revenge')
        if(c.awake.revenge)c.extra.push('绝地反击')
        effect(c,'九条命 第 '+c.revived+' 次复活，恢复 '+c.hp+' 血')
        notes.push('九条命 · 第 '+c.revived+' 次复活')
      }
    })
    pair.forEach((c,i)=>{
      if(!c.hp){
        teams[i].shift()
        notes.push(c.name+' 退场')
        const next=teams[i][0],leader=teams[i].at(-1)
        if(next && c.pass){
          next.atk+=c.pass
          effect(c,'退场传攻 → '+fighterName(next)+' 攻击 +'+c.pass)
        }
        if(next && ['传功','倾囊相授'].includes(c.talent)){
          const gain=percent(next.base,c.talent==='传功'?60:100)
          next.atk+=gain
          effect(c,c.talent+' → '+fighterName(next)+' 攻击 +'+gain)
          notes.push(c.talent+' → '+next.name+' 攻击 '+next.atk)
        }
        if(leader && c.talent==='护主'){
          const bonus=percent(leader.max,30)
          leader.shield+=bonus
          effect(c,'护主 → '+fighterName(leader)+' 护盾 +'+bonus)
          notes.push('护主 → '+leader.name+' 护盾 +'+bonus)
        }
        if(c.talent==='破甲' && pair[1-i].hp){
          pair[1-i].exposed=true
          effect(c,'破甲 → '+fighterName(pair[1-i])+' 承伤 +60%')
          notes.push('破甲 → '+pair[1-i].name)
        }
        return
      }
      if(extra && i)return
      const heal=(n,title)=>{
        const amount=Math.min(c.max-c.hp,Math.ceil(n))
        if(power(c,'feast') && n>amount){
          const converted=percent(n-amount,c.awake.feast?100:power(c,'feast'))
          const gain=Math.min(converted,Math.max(0,percent(c.max,c.awake.feast?100:50)-c.shield))
          c.shield+=gain
          if(gain)notes.push('鲜血盛宴 护盾 +'+gain)
        }
        c.hp+=amount
        if(amount) notes.push(c.name+' · '+title+' +'+amount)
      }
      if(c.name==='花姐')heal(percent(pair[1-i].lost,25),'偷心爪')
      if(c.name==='肥彪' && c.turn%3===0) heal(c.max*.2,'干饭时间')
      if(c.skills.includes('leech')) heal(percent(pair[1-i].lost+(c.awake.leech?pair[1-i].block:0),power(c,'leech')),'偷吃鱼干')
      if(!extra && pair[1-i].hp && power(c,'wind') && (c.awake.wind||c.turn%power(c,'wind')===0))c.extra.push('疾风连爪')
      if(!pair[1-i].hp){
        if(power(c,'will')){c.kills=Math.min(5,c.kills+1);notes.push('战意不灭 ×'+c.kills)}
        if(c.awake.chain)c.extra.push('势不可挡')
        if(c.name==='刀哥'){
          c.atk=c.base+Math.ceil(c.base*.4*++c.kills)
          notes.push('越战越勇 · 攻 '+c.atk)
          heal(c.max*.25,'回血')
        }
        if(c.skills.includes('chain')) heal(percent(c.max,power(c,'chain')),'乘胜追击')
      }
    })
    frames.push({pair:pair.map(({lastFoe,seen,extra,...c})=>c),hits,notes,effects})
    if(teams.some(t=>!t.length))break
  }
  // 固定开战时的阵容，避免结算后收服头领或立威影响复盘。
  const opponents=right.map(c=>[c.name,c.hp,c.atk,!!c.tutorial])
  const formation=left.map(fighterName)
  const hero=left.at(-1)
  const equipped=(hero.equipped??hero.skills??[]).map(id=>({id,rank:hero.ranks?.[id]||1,awake:!!hero.awake?.[id]}))
  return {frames,result:Number(!!teams[0].length)-Number(!!teams[1].length),
    opponents,formation,equipped,level:hero.level||1}
}
// 出口不可直接封堵。预览、移动和最短解使用相同的寻路顺序。
function escapePath(board){
  const {size,cat,walls,exits}=board
  const seen=new Set([...walls,cat]),queue=[[cat]]
  for(const path of queue){
    const i=path.at(-1)
    if(exits.includes(i))return path
    for(const j of [i-size,i+size,i-1,i+1]){
      if(j<0||j>=size*size||seen.has(j)||Math.abs(j%size-i%size)>1)continue
      seen.add(j)
      queue.push([...path,j])
    }
  }
  return []
}
function blockStep(board,i){
  if(!Number.isInteger(i)||i<0||i>=board.size**2||i===board.cat||board.walls.includes(i)||board.exits.includes(i))return null
  const next={...board,walls:[...board.walls,i]}
  const path=escapePath(next)
  if(!path.length)return {...next,won:true}
  return {...next,cat:path[1],lost:path.length===2}
}
function trapSolution(board,max){
  let states=[{board,steps:[]}]
  for(let depth=1;depth<=max;depth++){
    const layer=[]
    for(const state of states){
      for(let i=0;i<board.size**2;i++){
        const next=blockStep(state.board,i)
        if(!next||next.lost)continue
        const steps=[...state.steps,i]
        if(next.won)return steps
        if(depth<max)layer.push({board:next,steps})
      }
    }
    states=layer
  }
  return null
}

function createGame(cfg, random=Math.random) {
  let serial=0
  const hero={...cfg.hero,level:1,skills:[],equipped:[]}
  const totals={}
  const cats=[], squad=[]
  const lands=cfg.streets.map(([name,boss,hp,atk,count,rate],i)=>({
    name,rate,region:Math.floor(i/3),owned:false,worker:null,
    boss:{name:boss,hp,atk,grade:'高级',color:['#ffbe74','#899db0','#e99e82'][i%3]},
    guards:Array.from({length:count},()=>({name:'守卫',hp:Math.round(hp*.45),atk:Math.ceil(atk*.72)}))
  }))
  const economy=cfg.economy
  const records={fur:0,sweaters:0,knitDay:null,seen:{},quests:{},traits:{},album:{},kingBest:{},kingCleared:0,endlessBest:0,crowned:false,solo:false,lossAt:0}
  const state={hero,cats,squad,lands,fish:0,records}
  const talents=Object.keys(cfg.talents)
  const common=talents.filter(t=>!cfg.exclusive.includes(t))
  function rollTalent(ordinary=false){
    const pool=ordinary?talents:common
    return pool[Math.floor(random()*pool.length)]
  }
  function authority(){
    const values={all:(totals.street||0)+(totals.boss||0),land:lands.filter(l=>l.owned).length,
      rank:lands.reduce((n,l)=>n+(l.rank||0),0),fixed:lands.filter(permanent).length,crown:+records.crowned}
    let limit=3
    const goals=cfg.goals.map(([name,key,need,bonus])=>{
      const value=values[key],done=value>=need
      if(done)limit+=bonus
      return {name,value,need,bonus,done}
    })
    return {limit,goals,title:cfg.titles[[3,4,5,6,7,8,9,10,12,15].filter(n=>limit>=n).length-1]}
  }
  function trackTasks(){
    const q=records.quests
    q.team=Math.max(q.team||0,squad.length,lands[0].owned?3:0)
    if(lands.some(l=>l.worker))q.work=1
    if(hero.equipped.length)q.wear=1
  }
  function missions(){
    trackTasks()
    const values={...records.quests,street:totals.street||0,all:(totals.street||0)+(totals.boss||0),
      level:hero.level,alley:+lands[0].owned,land:lands.filter(l=>l.owned).length,
      medium:totals.medium||0,rank:lands.reduce((sum,l)=>sum+(l.rank||0),0),
      crown:+records.crowned,solo:+records.solo}
    return cfg.chapters.flatMap(([title,medal,tasks],chapter)=>tasks.map(([id,name,hint,key,need,fish,to],index)=>{
      const value=Math.min(need,values[key]||0)
      return {id,name,hint,value,need,fish,to,chapter,title,index,size:tasks.length,
        medal:index===tasks.length-1?medal:null,done:value===need,claimed:!!records.quests.claimed?.[id]}
    }))
  }
  function claimTask(id){
    const task=missions().find(t=>!t.claimed)
    if(!task?.done || task.id!==id || state.pending)return false
    records.quests.claimed??={}
    records.quests.claimed[id]=true
    state.fish=Math.round((state.fish+task.fish)*100)/100
    return task
  }
  // 奖励和入侵跟随实际状态，只有一次性提示需要存已读记录。
  function growthHints(){
    const seen=records.seen
    const growth=[]
    const add=(key,text,id)=>growth.push({key,text,id,fresh:!seen[key]})
    if(slots()>1)add('slot:'+slots(),'已开放第 '+slots()+' 个技能槽','slots')
    for(const skill of cfg.skills){
      const {id,name,ready,level}=tier(skill)
      if(ready&&!level)add('learn:'+id,'可学习 · '+name,id)
      if(awakening(id)?.ready)add('awake:'+id,'可觉醒 · '+name,id)
    }
    return growth
  }
  function bookHint(kind){
    const fresh=Object.keys(records[kind]).filter(key=>records[kind][key]&&!records.seen[kind+':'+key])
    return {fresh,due:collection(kind).due}
  }
  function hints(){
    const growth=growthHints()
    const areas=cfg.regions.map((name,i)=>({
      name,fresh:i>0&&unlocked(i)&&!records.seen['area:'+i],
      raids:lands.filter(l=>l.region===i&&l.raid).map(l=>l.name)
    }))
    const books={album:bookHint('album'),traits:bookHint('traits')}
    return {growth,areas,books,offline:!!state.bank,task:missions().find(t=>!t.claimed)?.done||false}
  }
  function viewHints(kind,region){
    const seen=records.seen??={}
    if(kind==='growth')for(const h of growthHints())seen[h.key]=true
    if(kind==='area'&&unlocked(region))seen['area:'+region]=true
    if(kind==='album'||kind==='traits'){
      for(const key of Object.keys(records[kind]))if(records[kind][key])seen[kind+':'+key]=true
    }
  }
  const districtKeys=[cfg.breeds,...cfg.visitors].map((breeds,i)=>[
    ...breeds.flatMap(([name])=>['普通'+name,'中级'+name]),
    ...lands.filter(l=>l.region===i).map(l=>'高级'+l.boss.name)
  ])
  function albumDistricts(){
    return districtKeys.map((keys,i)=>{
      const value=keys.filter(key=>records.album[key]).length
      return {name:cfg.regions[i],keys,value,need:keys.length,done:value===keys.length,fish:cfg.collection.album.district}
    })
  }
  function collection(kind){
    const {each,goals}=cfg.collection[kind]
    const keys=Object.keys(records[kind]).filter(key=>records[kind][key])
    const milestones=goals.map(([name,group,need,fish])=>{
      const value=group==='all'?keys.length:keys.filter(k=>k.startsWith(group)).length
      return {name,value,need,fish,done:value>=need}
    })
    // 旧档已领金额不变，新增的整区奖励通过差额补领。
    if(kind==='album')milestones.push(...albumDistricts())
    const total=keys.length*each+milestones.reduce((n,m)=>n+(m.done?m.fish:0),0)
    const paid=records.collected?.[kind]||0
    return {each,milestones,total,paid,due:Math.max(0,total-paid)}
  }
  function claimCollection(kind){
    if(!['album','traits'].includes(kind)||state.pending)return 0
    const {due,total}=collection(kind)
    if(!due)return 0
    records.collected??={}
    records.collected[kind]=total
    state.fish=Math.round((state.fish+due)*100)/100
    return due
  }
  // 全城共用队列，与街猫批次、单挑和离线收益分开结算。
  const events=cfg.encounters
  const draw=(low,high)=>low+Math.floor(random()*(high-low+1))
  function tickEvents(now){
    const queue=records.events??={items:[],serial:0,next:now+draw(events.minMs,events.maxMs)}
    const before=queue.items.length
    while(queue.items.length<events.limit && now>=queue.next){
      const types=Object.keys(events.types).filter(k=>k!=='market'||lands.some(l=>l.worker))
      const kind=types[draw(0,types.length-1)]
      const [,,low,high]=events.types[kind]
      const bonus=Math.floor(price()*events.trainingShare)
      const rewards=Array.from({length:kind==='box'?3:1},()=>draw(low,high)+bonus)
      queue.items.push({id:++queue.serial,kind,rewards,bonus,slot:draw(0,2)})
      queue.next+=draw(events.minMs,events.maxMs)
    }
    return queue.items.length!==before
  }
  function startEvent(id,now=Date.now()){
    const e=records.events?.items.find(x=>x.id===id)
    if(!e||state.pending||e.kind==='box')return null
    if(e.game)return e.game
    const game=e.game={start:now}
    if(e.kind==='mouse'){
      game.moves=[]
      let at=e.slot
      for(let i=0;i<events.shuffle.steps;i++){
        const a=i===0||random()<.6?at:draw(0,2)
        const b=(a+draw(1,2))%3
        game.moves.push([a,b])
        if(at===a)at=b
        else if(at===b)at=a
      }
      game.answer=at
    }else if(e.kind==='fish'){
      const cells=Array.from({length:events.hunt.cells},(_,i)=>i)
      game.targets=Array.from({length:events.hunt.count},()=>cells.splice(draw(0,cells.length-1),1)[0])
      game.picked=[]
      game.end=now+events.hunt.limit
    }else{
      game.targets=Array.from({length:events.sale.rounds},()=>draw(30,80))
      game.scores=[]
      game.base=Math.max(e.rewards[0],Math.round(lands.reduce((n,l)=>n+revenue(l),0)*events.marketTicks))
    }
    return game
  }
  function eventFrame(e,now){
    const game=e.game, elapsed=Math.max(0,now-game.start)
    const {shuffle,sale}=events
    if(e.kind==='mouse'){
      const step=(elapsed-shuffle.show-shuffle.cover)/shuffle.step
      return {show:elapsed<shuffle.show,step,ready:step>=game.moves.length}
    }
    if(e.kind==='fish')return {left:Math.max(0,game.end-now),found:game.picked.filter(i=>game.targets.includes(i)).length}
    const round=Math.floor(elapsed/sale.roundMs)
    return {round,pos:100*(elapsed%sale.roundMs)/sale.roundMs,done:round>=sale.rounds}
  }
  function playEvent(id,choice,now=Date.now()){
    const queue=records.events
    const event=queue?.items.find(e=>e.id===id)
    if(!event||state.pending)return null
    const {kind,rewards,game}=event
    let reward=rewards[0],message=''
    if(kind==='box'){
      if(!Number.isInteger(choice)||!rewards[choice])return null
      reward=rewards[choice]
    }else{
      if(!game||now<game.start)return null
      const f=eventFrame(event,now)
      if(kind==='mouse'){
        if(!f.ready||![0,1,2].includes(choice))return null
        const correct=choice===game.answer
        message=(correct?'猜对了！':'猜错了。')+'鱼干在 '+(game.answer+1)+' 号盒子。'
        if(!correct)reward=Math.floor(reward/3)
      }else if(kind==='fish'){
        if(f.left>0){
          if(!Number.isInteger(choice)||choice<0||choice>=events.hunt.cells||game.picked.includes(choice))return null
          game.picked.push(choice)
          if(!game.targets.includes(choice))game.end-=events.hunt.penalty
        }
        const {left,found}=eventFrame(event,now)
        if(left>0&&found<game.targets.length)return {more:true}
        message=(found===game.targets.length?'全部找到！':'时间到！')+'找到了 '+found+' / '+game.targets.length+' 条。'
        reward=Math.max(1,Math.floor(reward*found/game.targets.length))
      }else{
        if(!f.done){
          if(choice!==f.round||game.scores[f.round]!=null)return null
          const gap=Math.abs(f.pos-game.targets[f.round])
          game.scores[f.round]=gap<=events.sale.perfect?2:gap<=events.sale.hit?1:0
          return {more:true}
        }
        const hits=game.scores.filter(n=>n>0).length
        const perfect=game.scores.filter(n=>n===2).length
        message='成交 '+hits+' / '+events.sale.rounds+' 单，其中完美 '+perfect+' 单。'
        reward=Math.round(game.base*(.5+(hits*.5+perfect*.25)/events.sale.rounds))
      }
    }
    if(queue.items.length===events.limit)queue.next=now+draw(events.minMs,events.maxMs)
    queue.items.splice(queue.items.indexOf(event),1)
    records.fur++
    state.fish=Math.round((state.fish+reward)*100)/100
    return {reward,message}
  }
  function candidates(){
    const c=state.pending
    if(!c)return []
    return count(c.name)>=cfg.cap?cats.filter(x=>x.name===c.name):cats.slice()
  }
  function refund(){
    state.fish=Math.round((state.fish+cfg.refund)*100)/100
  }
  function dismiss(cat){
    if(!idle(cat))return false
    cats.splice(cats.indexOf(cat),1)
    refund()
    return true
  }
  function resolve(old=null,now=Date.now()){
    const c=state.pending
    if(!c || (old && !candidates().includes(old)))return false
    if(old){
      collect(now)
      const l=lands.find(x=>x.worker===old)
      if(l)recall(l,now)
      cats[cats.indexOf(old)]=c
      if(l)assign(l,c,now)
      const i=squad.indexOf(old)
      if(i>=0)squad[i]=c
      mentor()
    }
    state.pending=null
    refund()
    return true
  }
  const day=now=>new Date(now).toDateString()
  const knitted=(now=Date.now())=>records.knitDay===day(now)
  function knit(now=Date.now()){
    if(knitted(now)||records.fur<cfg.knitting.cost)return false
    records.fur-=cfg.knitting.cost
    records.knitDay=day(now)
    records.sweaters++
    return true
  }
  function exchange(){
    if(!records.sweaters)return 0
    records.sweaters--
    const amount=cfg.knitting.reward
    state.fish=Math.round((state.fish+amount)*100)/100
    return amount
  }
  const available=(l,now=Date.now())=>l.owned && l.daily!==day(now)
  function price(){return economy.base+(hero.level-1)*economy.step+Math.floor(economy.curve*Math.max(0,hero.level-5)**2)}
  function slots(){
    return Math.min(3,1+Math.floor(lands.filter(l=>l.owned).length/3))
  }
  function equip(id,replace){
    const list=hero.equipped
    if(!hero.skills.includes(id)||list.includes(id))return false
    if(replace!==undefined){
      if(!list.includes(replace))return false
      list[list.indexOf(replace)]=id
    }else if(list.length<slots())list.push(id)
    else return false
    return true
  }
  function remove(id){
    trackTasks()
    const i=hero.equipped.indexOf(id)
    if(i<0)return false
    hero.equipped.splice(i,1)
    return true
  }
  function awakening(id){
    const def=cfg.awaken[id]
    if(!def)return null
    const total=lands.reduce((n,l)=>n+(l.rank||0),0)
    const active=!!hero.awake?.[id]
    const goals=[['全街立威',total,def.rank]]
    const place=cfg.skills.find(s=>s[0]===id)[7]?.[0]
    if(def.album)goals.push(['图鉴',Object.keys(records.album).length,def.album])
    if(def.medium)goals.push(['累计中级猫',totals.medium||0,def.medium])
    if(def.album||def.medium)goals.push([place+'立威',lands.find(l=>l.name===place).rank||0,5])
    return {...def,total,goals,active,ready:!active && skillLevel(hero,id)===3 && goals.every(([,v,n])=>v>=n)}
  }
  function awaken(id){
    if(!awakening(id)?.ready)return false
    hero.awake??={}
    hero.awake[id]=true
    records.fur++
    return true
  }
  function recordBattle(key,{frames,result,opponents,formation,equipped,level}){
    const output=new Map()
    let defeated=0,heroHp=null,heroMax=null
    for(const {pair:[ally,foe]} of frames){
      if(!foe.hp)defeated++
      if(!ally.id){heroHp=ally.hp;heroMax=ally.max}
      if(!output.has(ally.id))output.set(ally.id,{name:ally.name,id:ally.id,lost:0})
      output.get(ally.id).lost+=foe.lost
    }
    const damage=[...output.values()]
    const last=frames.at(-1).pair[1]
    const unseen=opponents.slice(defeated+Number(last.hp>0))
    const foeHp=unseen.reduce((sum,c)=>sum+c[1],last.hp)
    const current={result,defeated,foeHp,used:damage.filter(c=>c.id).length,heroHp,heroMax,formation,equipped,level}
    if(last.endless)current.score=last.damageTaken
    const history=records.battles??={}
    const signature=JSON.stringify(opponents)
    const previous=history[key]?.signature===signature?history[key].current:undefined
    history[key]={signature,current}
    return {current,previous,damage,total:opponents.length}
  }
  function endlessTrial(){
    if(records.kingCleared<cfg.monarchs.length)return null
    const report=battle([...squad,hero],[cfg.endless])
    const score=report.frames.at(-1).pair[1].damageTaken
    let done=false
    function settle(){
      if(done)return
      done=true
      records.fur++
      const best=records.endlessBest
      if(score<=best)return {reward:0,headline:score===best?'追平纪录':'挑战结束',notice:'超过 '+best+' 点伤害即可再次领奖。'}
      records.endlessBest=score
      const reward=economy.record
      state.fish=Math.round((state.fish+reward)*100)/100
      return {reward,headline:'新纪录',notice:'历史最佳 '+best+' → '+score+'，突破奖励已到账。'}
    }
    return {...report,score,settle}
  }
  const kingReward=floor=>economy.crown*floor
  function kingFloor(){
    return Math.min(records.kingCleared+1,cfg.monarchs.length)
  }
  function trial(solo=false,floor=kingFloor()){
    if(solo && !records.crowned)return null
    if(!solo&&(!Number.isInteger(floor)||floor<1||floor>kingFloor()))return null
    const king=cfg.monarchs[floor-1]
    const enemies=solo?lands.slice(0,3).map(l=>l.boss):[king]
    const report=battle(solo?[hero]:[...squad,hero],enemies)
    let done=false
    function settle(){
      if(done)return
      done=true
      records.fur++
      const win=report.result===1
      if(solo){
        if(win) records.solo=true
        return {reward:0,notice:win?'一猫镇全城！阿橘独自击败老街三位头领。':'挑战失败，试试觉醒【技能】-「重爪」。'}
      }
      const remaining=report.frames.at(-1).pair[1].hp
      const damage=king.hp-remaining
      const best=records.kingBest[floor]=Math.max(records.kingBest[floor]||0,damage)
      if(!win)return {reward:0,notice:'第 '+floor+' 层 · 猫王剩余 '+remaining+' 血，本层最佳伤害 '+best+'。'}
      if(floor<=records.kingCleared)return {reward:0,notice:'第 '+floor+' 层复战胜利，首通奖励已领取。'}
      records.kingCleared=floor
      records.crowned=true
      const reward=kingReward(floor)
      state.fish+=reward
      const crown=floor===1?'加冕猫街 King！解锁「一猫镇全城」。':''
      const next=floor===cfg.monarchs.length?'已解锁无尽挑战！':'第 '+(floor+1)+' 层已开放！'
      return {reward,notice:crown+'第 '+floor+' 层首通，'+next}
    }
    return {...report,settle}
  }
  function unlocked(r){
    return Number.isInteger(r) && r>=0 && r<cfg.regions.length && lands.slice(0,r*3).every(l=>l.owned)
  }
  const hasLand=()=>lands.some(l=>l.owned)
  const firstMediumDue=()=>hasLand()&&!totals.medium
  const noMediumOwned=()=>!cats.some(c=>c.grade==='中级')
  function fillStarter(pool,region){
    if(hasLand()||region!==0)return 0
    const need=3-cats.length-pool.filter(Boolean).length
    let added=0
    for(let i=0;i<pool.length && added<need;i++){
      if(pool[i])continue
      pool[i]=streetCat(false,region)
      added++
    }
    return added
  }
  function restoreStreet(pool,region){
    fillStarter(pool,region)
    if(!firstMediumDue())return
    records['dry'+region]=0
    const first=pool.findIndex(c=>c?.grade==='中级')
    if(first<0){
      const empty=pool.indexOf(null)
      pool[empty<0?Math.floor(random()*pool.length):empty]=streetCat(true,region)
    }else{
      for(let i=first+1;i<pool.length;i++){
        if(pool[i]?.grade==='中级')pool[i]=streetCat(false,region)
      }
    }
  }
  function rarePercent(){
    if(!hasLand())return 0
    const r=cfg.rare
    return Math.min(r.max,r.base+(lands.filter(l=>l.owned).length-1)*r.perLand+
      Math.floor(hero.level/r.levels)*r.perStep)
  }

  function batchesLeft(region=0){
    if(!hasLand())return null
    if(firstMediumDue())return 1
    return cfg.rare.pity-(records['dry'+region]||0)
  }
  function oneRareBatch(region=0){
    const slot=Math.floor(random()*5)
    records['dry'+region]=0
    return Array.from({length:5},(_,i)=>streetCat(i===slot,region))
  }
  function streetBatch(region=0){
    if(!unlocked(region))return []
    const left=batchesLeft(region)
    if(left===1)return oneRareBatch(region)
    const batch=Array.from({length:5},()=>streetCat(undefined,region))
    if(left!==null)records['dry'+region]=batch.some(c=>c.grade==='中级')?0:(records['dry'+region]||0)+1
    return batch
  }
  function spawn(){return streetCat()}
  function prestige(){
    const normal=(totals.street||0)-(totals.medium||0)
    const owned=lands.filter(l=>l.owned).length
    const level=records.crowned?6:owned===9?5:owned>=6?4:owned>=3?3:normal>=30?2:normal>=10?1:0
    return {level,normal,owned}
  }
  function captureInfo(cat,region=0){
    const {level,normal}=prestige(),rare=cat.grade==='中级'
    const cap=cfg.capture.caps[region]
    const scale=rare?1.25:1
    const atk=hero.atk/Math.min(cat.atk,cap[0]*scale)
    const hp=hero.hp/Math.min(cat.hp,cap[1]*scale)
    const ratio=(atk+hp)/2
    const crush=ratio>=2
    const direct=rare?level===6||level>=5&&crush:level>=4||level>=3&&crush
    const punch=hero.equipped.includes('punch')?skillLevel(hero,'punch'):0
    const awake=!!(punch&&hero.awake?.punch)
    const base=rare?cfg.economy.medium:cfg.economy.street
    const perfect=base+Math.round(base/2*(1+(awake?1:punch*.25)))
    const easier=Math.min(2,Number(atk>=1.5)+Number(crush)+Number(!rare&&level>=2))
    const saves=Number(hp>=1.8)+Number(!rare&&level>=1)+Number(awake)
    return {level,normal,rare,crush,direct,base,perfect,punch,awake,easier,saves,
      duration:1+punch*.1+Math.min(.2,Math.floor((hero.level-1)/10)*.05)}
  }
  function pickMode(info){
    const last=records.recentModes||[]
    if(!info.rare&&!records.firstNormal&&!totals.street&&!last.length)return 'hide'
    const weights=cfg.capture.weights[+info.rare]
    const list=cfg.capture.modes.filter(m=>last.length!==2||last[0]!==m||last[1]!==m)
    let roll=random()*list.reduce((n,m)=>n+weights[m],0)
    return list.find(m=>(roll-=weights[m])<0)||list.at(-1)
  }
  function newRound(d){
    const {rare,easier,punch}=d.info
    const sample=(n,k)=>{
      const list=Array.from({length:n},(_,i)=>i)
      return Array.from({length:k},()=>list.splice(draw(0,list.length-1),1)[0])
    }
    const ms=n=>Math.round(n*d.info.duration)
    const base={readyAt:null,limit:0,delay:0}
    switch(d.mode){
      case 'guess':{
        const cycle=sample(3,rare&&!easier?3:2)
        const sequence=[...cycle,...cycle.slice(0,2)]
        return {...base,sequence,answer:(cycle[sequence.length%cycle.length]+2)%3,limit:ms(8000)}
      }
      case 'hide':{
        const size=rare?4:3
        return {...base,size,targets:sample(size*size,Math.max(2,(rare?5:3)-easier)),picked:[],delay:ms(3000),limit:ms(rare?6000:5000)}
      }
      case 'memory':{
        const sequence=Array.from({length:Math.max(2,(rare?5:3)-easier)},()=>draw(0,3))
        const beat=ms(rare?450:500)
        return {...base,sequence,beat,delay:sequence.length*beat+300,count:0,limit:ms(rare?7000:5000)}
      }
      case 'trap':{
        const boards=cfg.capture.boards[+rare],source=boards[draw(0,boards.length-1)]
        const size=source.size,spin=draw(0,3),flip=draw(0,1)
        function transform(i){
          let x=i%size,y=Math.floor(i/size)
          if(flip)x=size-1-x
          for(let j=0;j<spin;j++)[x,y]=[size-1-y,x]
          return y*size+x
        }
        const board={size,cat:transform(source.cat),walls:source.walls.map(transform),exits:source.exits.map(transform)}
        const solution=trapSolution(board,size-2)
        if(!solution)return {...base,board:source,optimal:trapSolution(source,size-2).length,used:0,budget:size-1+easier+Number(punch>0)}
        return {...base,board,optimal:solution.length,used:0,budget:size-1+easier+Number(punch>0)}
      }
      case 'lure':{
        const delay=draw(1000,rare?3000:2500)
        const fakes=rare?draw(1,3):draw(0,1)
        return {...base,delay,fakes,limit:ms(rare?700:1000),pull:ms(2000),count:0,need:Math.max(3,(rare?8:5)-easier*2)}
      }
    }
  }
  function startCapture(pool,index,region,direct=false){
    const cat=pool[index]
    if(!cat||state.pending||records.capture)return null
    const info=captureInfo(cat,region)
    if(direct&&!info.direct)return null
    const d={index,region,id:cat.id,info,mode:direct?'direct':pickMode(info),misses:0}
    if(!direct){
      records.recentModes=[...(records.recentModes||[]),d.mode].slice(-2)
      if(!info.rare)records.firstNormal=true
      d.round=newRound(d)
    }
    records.capture=d
    return d
  }
  function captureFrame(now){
    const d=records.capture,r=d.round
    const elapsed=now-r.readyAt
    const time=elapsed-r.delay
    const left=r.limit?Math.max(0,r.limit-time):Infinity
    const step=d.mode==='memory'?Math.floor((elapsed-300)/r.beat):-1
    const flash=step>=0&&time<0&&(elapsed-300)%r.beat<r.beat*.8?r.sequence[step]:-1
    const fake=d.mode==='lure'&&time<0&&Array.from({length:r.fakes},(_,j)=>Math.abs(elapsed-r.delay*(j+1)/(r.fakes+1))<105).some(Boolean)
    return {elapsed,time,left,flash,fake}
  }
  function captureMove(pool,choice,now=Date.now()){
    const d=records.capture
    if(!d||state.pending||pool[d.index]?.id!==d.id)return null
    const {info,mode,round:r}=d,cat=pool[d.index]
    function end(win,perfect,reason){
      perfect=win&&perfect&&!d.misses
      delete records.capture
      const before=prestige().level
      const receipt=encounter(cat,perfect?'perfect':'fight')(win?1:-1,now)
      const replace=!win&&info.rare&&noMediumOwned()
      pool[d.index]=replace?streetCat(true,d.region):null
      const added=!win&&!info.rare&&fillStarter(pool,d.region)
      const level=prestige().level
      receipt.notice=win?((mode==='direct'?'主动臣服 · ':'')+(perfect?'完美收服！额外 +'+(receipt.reward-info.base)+' 小鱼干':'收服成功')+
        (level>before?' · 威慑提升至 '+cfg.capture.titles[level]:'')):
        reason+'，'+cat.name+' 逃走了。'+(replace?'新的中级猫已补位。':added?'已免费补充 '+added+' 只普通猫，继续凑齐 3 只！':'下次刷新补位。')+(receipt.reward?'':'失败奖励冷却中。')
      return {receipt,win,perfect}
    }
    if(mode==='direct')return end(true,info.level===6)
    if(choice==='quit')return end(false,false,'放弃挑战')
    if(r.readyAt===null){
      if(choice!=='ready')return null
      delete d.recap
      delete d.feedback
      r.readyAt=now
      return {more:true}
    }
    const f=captureFrame(now)
    function miss(reason){
      // 旧题至此停止变化。补救准备页可重载，超时不把迟到的点击算作答案。
      const recap={mode,round:r,choice:f.left?choice:null}
      if(d.misses++<info.saves){
        d.feedback=reason+'，获得补救机会'
        d.recap=recap
        d.round=newRound(d)
        return {more:true}
      }
      const result=end(false,false,reason)
      result.receipt.recap=recap
      return result
    }
    if(!f.left){
      if(mode==='lure')return miss(r.count?'连点次数不足':'错过收杆时机')
      return miss('时间到')
    }
    if(!Number.isInteger(choice)||choice<0)return null
    if(f.time<0)return mode==='lure'?miss('收杆太早'):null
    if(mode==='guess'){
      if(choice>2)return null
      if(choice!==r.answer)return miss('没有克制对手')
      return end(true,f.time<=2000)
    }
    if(mode==='hide'){
      if(choice>=r.size**2||r.picked.includes(choice))return null
      r.picked.push(choice)
      if(!r.targets.includes(choice)){
        if(r.wrong)return miss('两次找错位置')
        r.wrong=true
      }
      if(r.targets.every(n=>r.picked.includes(n)))return end(true,!r.wrong&&f.time<=r.limit/2)
    }
    if(mode==='memory'){
      if(choice>3)return null
      if(choice!==r.sequence[r.count])return miss('顺序有误')
      if(++r.count===r.sequence.length)return end(true,f.time<=r.limit/2)
    }
    if(mode==='trap'){
      const next=blockStep(r.board,choice)
      if(!next)return null
      r.trail??=[r.board.cat]
      r.trail.push(next.cat)
      r.board=next
      r.used++
      if(next.won)return end(true,r.used===r.optimal)
      if(next.lost||r.used>=r.budget)return miss(next.lost?'小弟跑到了出口':'障碍物用完了')
    }
    if(mode==='lure'){
      if(!r.count){
        r.quick=f.time<=350
        r.readyAt=now
        r.delay=0
        r.limit=r.pull
      }
      if(++r.count===r.need)return end(true,r.quick&&f.time<r.pull)
    }
    return {more:true}
  }
  function streetCat(guaranteed,region=0){
    const breeds=region?cfg.visitors[region-1]:cfg.breeds
    const [name,color]=breeds[Math.floor(random()*breeds.length)]
    const rare=guaranteed ?? (random()<rarePercent()/100)
    const roll=()=>rare?1.1+random()*.3:.65+random()*.35
    const hp=Math.round(hero.hp*roll()),atk=Math.round(hero.atk*roll())
    const cat={name,color,id:++serial,grade:rare?'中级':'普通',hp,atk,talent:rollTalent(!rare)}
    rareSkill(cat)
    return cat
  }
  function specialty(c){
    const group=cfg.visitors.find(list=>list.some(([name])=>name===c.name))
    return group?cfg.breeds[group.findIndex(([name])=>name===c.name)][0]:c.name
  }
  function rareSkill(c){
    if(c.grade!=='中级')return
    c.burst=percent(c.atk,({狸花:80,灰仔:30,三花:40})[specialty(c)]||0)
    c.pass=percent(c.atk,({奶牛:40,三花:20})[specialty(c)]||0)
    c.entryShield=percent(c.hp,({小白:35,灰仔:20})[specialty(c)]||0)
  }
  // 训练时补齐老街猫的属性下限，不覆盖更好的随机值。
  function mentor(list=cats){
    for(const cat of list){
      if(cat.grade==='高级'){
        const land=lands.find(l=>l.boss.name===cat.name)
        const rate=100+(land.rank||0)*cfg.bossStep
        for(const stat of ['hp','atk']){
          cat[stat]=percent(Math.max(land.boss[stat],percent(hero[stat],cfg.bossFloor)),rate)
        }
        continue
      }
      const floor=cfg.streetFloor[cat.grade]??cfg.streetFloor.普通
      cat.hp=Math.max(cat.hp,percent(hero.hp,floor))
      cat.atk=Math.max(cat.atk,percent(hero.atk,floor))
      rareSkill(cat)
    }
  }
  function gains(){
    return {hp:5,atk:hero.level%2?2:1}
  }
  function train(){
    const cost=price()
    if(state.fish<cost)return false
    const gain=gains()
    state.fish=Math.round((state.fish-cost)*100)/100
    hero.hp+=gain.hp
    hero.atk+=gain.atk
    hero.level++
    records.fur++
    mentor()
    return true
  }
  // 换人与一键上阵共用估分，不读取敌方或模拟战斗。
  const score=c=>(c.hp+(c.entryShield||0)+4*c.atk+(c.burst||0)+(c.pass||0))*
      (({截击:1.35,接棒:1.3,倾囊相授:1.3,传功:1.2,护主:1.15,破甲:1.2})[c.talent]||1)
  function mediumSwap(cat){
    if(cat?.grade!=='中级'||!idle(cat)||squad.length<3)return null
    const weakest=squad.reduce((a,b)=>score(a)<=score(b)?a:b)
    return score(cat)>score(weakest)?weakest:null
  }
  function acceptMedium(cat){
    if(cat?.grade!=='中级'||!idle(cat))return false
    if(squad.length<3)squad.push(cat)
    else{
      const old=mediumSwap(cat)
      if(!old)return false
      squad[squad.indexOf(old)]=cat
    }
    trackTasks()
    return true
  }
  function formTeam(){
    const order=c=>({截击:-2,破甲:-1,倾囊相授:1,传功:1,接棒:2})[c.talent]||0
    const team=cats.filter(c=>idle(c)||squad.includes(c)).sort((a,b)=>score(b)-score(a)).slice(0,3)
    team.sort((a,b)=>order(a)-order(b))
    squad.splice(0,squad.length,...team)
    trackTasks()
  }
  function workers(l){
    const rented=lands.some(x=>x.worker?.talent==='包租公')
    return cats.filter(idle).map(cat=>{
      const local={...l,worker:cat}
      if(['刀哥','白虎'].includes(cat.name))local.fame=Math.max(20,l.fame)
      const extra=!rented&&cat.talent==='包租公'
      const income=revenue(local)+(extra ? .1*lands.reduce((n,x)=>n+revenue(x),0):0)
      const fit=!!cfg.bosses[cat.name]||['招财','守财奴'].includes(cat.talent)||extra||
        (!permanent(l)&&(['威慑','地头蛇'].includes(cat.talent)||cat.grade==='中级'))
      return {cat,fit,income,loss:decay(local)}
    }).sort((a,b)=>b.fit-a.fit||b.income-a.income||a.loss-b.loss)
  }
  function idle(c){
    return cats.includes(c) && !squad.includes(c) && !lands.some(l=>l.worker===c)
  }
  function assign(l,c,now){
    if(!l.owned || l.worker || !idle(c)) return false
    collect(now)
    if(c.talent==="威慑" && !l.raid && !permanent(l))l.next=now+(l.next-now)*1.5
    l.worker=c
    if(['刀哥','白虎'].includes(c.name)) l.fame=Math.max(20,l.fame)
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
    const describe=n=>n?template.replace('#',effects[n-1]+(id==='wind'?'':'%')):'未解锁'
    const conditions=[]
    if(level<max){
      conditions.push({title:source,value:progress(skill),need:needs[level]})
      if(id==='wind' && level===2)conditions.push({title:'已点亮图鉴',value:Object.keys(records.album).length,need:18})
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
    records.fur++
    return true
  }
  const permanent=l=>l.rank>=cfg.maxRank
  function schedule(l,now){
    l.next=now+60000*(l.worker?.talent==='威慑'?1.5:1)*Math.floor(cfg.raidMin+random()*(cfg.raidMax-cfg.raidMin+1))
  }
  function enemies(l,action='fight'){
    const scale=cfg.defenseScale[lands.indexOf(l)]??1
    // 立威从本地守军强度逐级过渡到原五级上限，避免后期重复放大。
    const power=action==='rank'?scale+(1+.35*cfg.maxRank-scale)*(l.rank+1)/cfg.maxRank:
      scale*(action==='daily'?cfg.dailyPower:action==='raid'?1+.2*l.rank:1)
    const raid=action==='raid'
    const attack=raid && l.raid==='黑爪帮'?1.25:1
    const health=raid && l.raid==='鱼骨帮'?1.25:1
    const guards=raid && l.raid==='夜市帮'?[...l.guards,l.guards[0]]:l.guards
    return [...guards,l.boss].map((c,i)=>({
      ...c,tutorial:l===lands[0] && !l.owned && action==='fight' && c===l.boss,
      name:action==='raid'?(i===guards.length?l.raid:'打手'):c.name,
      hp:Math.ceil(c.hp*power*health),atk:Math.ceil(c.atk*power*attack)
    }))
  }
  function decay(l){
    const worker=l.worker
    if(permanent(l))return 0
    if(!worker)return 30
    return ({普通:20,中级:10,高级:5}[worker.grade]||20)*(['黑仔','大福','公爵'].includes(worker.name)?.5:1)*(worker.talent==='地头蛇'?.5:1)
  }
  function revenue(l){
    if(!l.worker)return 0
    const p=l.fame
    const factor=p>=100?1.5:p>=80?1.2:p>=50?1:p>=30?.75:p>0?.5:.2
    const bonus=(l.worker.talent==='包租公'||lands.some(x=>x.worker?.talent==='包租公'))?1.1:1
    const local=({招财:1.5,守财奴:1.8})[l.worker.talent]||1
    const manage=({肥彪:1.3,花姐:1.25,闪电:1.3,独眼:1.4})[l.worker.name]||1
    return Math.round(100*economy.incomeFactor*bonus*local*l.rate*factor*(1+l.rank*.2)*manage)/100
  }
  function update(l,now,scale=1){
    if(!l.owned || permanent(l))return false
    const old=Math.floor(l.fame)
    const elapsed=Math.floor(Math.max(0,now-l.updated)/60000)*60000
    l.updated+=elapsed
    const floor=['刀哥','白虎'].includes(l.worker?.name)?20:0
    l.fame=Math.max(floor,l.fame-scale*decay(l)*elapsed/3600000)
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
    trackTasks()
    collect(now)
    if(l.worker?.talent==="威慑" && !l.raid && !permanent(l))l.next=now+(l.next-now)/1.5
    l.worker=null
  }
  function payout(target,action,now){
    const i=lands.indexOf(target)
    if(action==='daily')return 0
    if(i<0){
      const info=captureInfo(target)
      return action==='perfect'?info.perfect:info.base
    }
    if(!target.owned)return economy.first[i]
    if(action==='rank')return permanent(target)?0:economy.rank[i]
    if(action==='raid')return target.raid?economy.raid:0
    return now<(target.replayAt||0)?0:economy.replay[i]
  }
  function encounter(target,action='fight'){
    let done=false
    return (result,now=Date.now())=>{
      if(done)return
      done=true
      const land=lands.includes(target),win=result===1
      if(land && !unlocked(target.region))return {reward:0,notice:"请先占领前区全部地盘。"}
      if(state.pending || (action==='daily' && !available(target,now)))return {reward:0,notice:'请先处理新伙伴或检查挑战次数。'}
      if(action==='daily')target.daily=day(now)
      records.fur++
      const reward=action==='daily'?0:win?payout(target,action,now):now>=records.lossAt?economy.loss:0
      if(!win && reward) records.lossAt=now+economy.cooldown
      if(win && land && target.owned && action==='fight' && reward)target.replayAt=now+economy.cooldown
      state.fish=Math.round(100*(state.fish+reward))/100
      const refreshStreet=win && land && !hasLand() && action==='fight'
      let recruit,notice=reward?'':win?'复战奖励冷却中，可继续练习。':'保底冷却中，30 秒内仅发一次。'
      if(action==='daily'){
        notice='今日挑战已用完，明天可再挑战。'
        if(win){
          target.misses=(target.misses||0)+1
          if(target.misses>=cfg.pity || random()<cfg.dailyDrop){
            recruit=target.boss
            target.misses=0
          }else notice='挑战胜利，本次未收服。再胜 '+(cfg.pity-target.misses)+' 次内必得 '+target.boss.name+'。'
        }
      }else if(win && land && !target.owned){
        Object.assign(target,{owned:true,rank:0,fame:100,updated:now,raid:null})
        schedule(target,now)
        recruit=target.boss
        if(unlocked(target.region+1))notice="新区开放 · "+cfg.regions[target.region+1]
      }else if(win && land && action==='raid' && target.raid){
        if(random()<cfg.raidDrop)recruit=target.boss
        target.raid=null
        target.fame=100
        schedule(target,now)
        notice='入侵已击退，威望回满！'
      }else if(win && land && action==='rank' && !permanent(target)){
        target.rank++
        mentor()
        if([3,5].includes(target.rank)){
          recruit=target.boss
        }
        target.fame=100
        if(permanent(target))target.raid=null
        notice=permanent(target)?'永久统治！威望锁定，免受入侵。':'立威成功 · 等级 '+target.rank+'，威望回满！'
      }else if(win && !land && !cats.includes(target))recruit=target
      if(recruit){
        if(land)recruit={...recruit,id:++serial,talent:rollTalent()}
        if(recruit.grade==='中级')totals.medium=(totals.medium||0)+1
        if(recruit.talent)records.traits[recruit.talent]=true
        records.album[recruit.grade+recruit.name]=true
        for(const key of [land?'boss':'street',recruit.name])totals[key]=(totals[key]||0)+1
        if(land)mentor([recruit])
        if(count(recruit.name)>=cfg.cap || cats.length>=authority().limit)state.pending=recruit
        else {cats.push(recruit);mentor()}
      }
      if(!win && target===lands[0] && !target.owned)notice='以大欺小 · 上阵不足 3 只，肥彪压制了队伍。'
      let firstBatch
      if(refreshStreet){
        firstBatch=oneRareBatch()
        notice+=' 街头已免费刷新！首次收服前，每批固定有 1 只金色中级猫。'
      }
      return {reward,recruit,notice,refreshStreet,firstBatch}
    }
  }
  function offline(from,now){
    if(!Number.isFinite(from) || now<=from)return
    const duration=Math.min(now-from,Math.max(0,cfg.offline.hours*3600000-(state.bank?.duration||0)))
    const bank=state.bank??{duration:0,items:{}}
    let earned=false
    for(const l of lands){
      if(!l.owned)continue
      if(l.worker){
        let amount=0
        for(let t=from+cfg.incomeMs;t<=from+duration;t+=cfg.incomeMs){
          update(l,t,cfg.offline.decay)
          amount+=Math.round(100*revenue(l))*cfg.offline.rate
        }
        if(amount>0){
          earned=true
          bank.items[l.name]=(bank.items[l.name]||0)+amount
        }
        l.since=now
      }
      update(l,now,cfg.offline.decay)
    }
    if(earned){
      bank.duration+=duration
      state.bank=bank
    }
  }
  function claim(double=false){
    if(!state.bank)return 0
    const cents=Object.values(state.bank.items).reduce((a,b)=>a+b,0)
    const reward=Math.round(cents)*(double?2:1)/100
    state.bank=null
    state.fish=Math.round((state.fish+reward)*100)/100
    return reward
  }
  function snapshot(savedAt=Date.now()){
    trackTasks()
    return {savedAt,bank:state.bank,hero,cats,serial,totals,records,pending:state.pending,fish:state.fish,squad:squad.map(c=>c.id),
      lands:lands.map(({owned,rank,fame,updated,next,raid,replayAt,daily,misses,worker})=>({owned,rank,fame,updated,next,raid,replayAt,daily,misses,worker:worker?.id}))}
  }
  function restore(data,now){
    Object.assign(hero,data.hero)
    Object.assign(records,data.records)
    // 旧版加冕只对应第一层，迁移不发奖励，未加冕的最佳伤害也保留。
    if(!data.records.kingBest){
      records.kingCleared=records.crowned?1:0
      records.kingBest={1:records.crowned?cfg.monarchs[0].hp:records.best||0}
      delete records.best
    }
    Object.assign(totals,data.totals)
    cats.push(...data.cats)
    if(!noMediumOwned())records.mediumGuided=true
    for(const c of cats)if(c.grade!=='高级' && !c.talent)c.talent=talents[c.id%talents.length]
    const find=id=>cats.find(c=>c.id===id)
    squad.push(...data.squad.map(find))
    serial=data.serial
    state.pending=data.pending
    for(const c of [...cats,state.pending])if(c?.talent)records.traits[c.talent]=true
    if(!data.records.seen){
      // 旧档已收集的条目不集中报新，未领取奖励仍保留。
      viewHints('album')
      viewHints('traits')
    }
    state.fish=data.fish
    data.lands.forEach((l,i)=>Object.assign(lands[i],l,{worker:find(l.worker),since:now}))
    hero.equipped=hero.equipped.slice(0,slots())
    trackTasks()
    mentor()
    state.bank=data.bank
    if(!hasLand())records.dry0=0
    offline(data.savedAt,now)
    collect(now)
  }
  return Object.assign(state,{knitted,knit,exchange,albumDistricts,prestige,captureInfo,startCapture,captureMove,captureFrame,bookHint,growthHints,hints,viewHints,collection,claimCollection,tickEvents,startEvent,eventFrame,playEvent,noMediumOwned,firstMediumDue,restoreStreet,missions,claimTask,gains,formTeam,mediumSwap,acceptMedium,workers,slots,equip,remove,specialty,unlocked,offline,claim,streetBatch,batchesLeft,rarePercent,authority,candidates,resolve,dismiss,available,snapshot,restore,count,enemies,spawn,train,idle,assign,collect,recall,encounter,
    price,payout,awakening,awaken,recordBattle,kingFloor,kingReward,trial,endlessTrial,permanent,progress,tier,unlock,revenue,decay})
}
if(typeof module!=='undefined') module.exports={battle,createGame,escapePath,blockStep,trapSolution}
