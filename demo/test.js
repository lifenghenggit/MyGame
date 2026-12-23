const config=require("./config")
const assert = require('node:assert/strict')
const {battle,trapSolution,blockStep,escapePath}=require('./rules')
const c=(hp,atk,pass=0)=>({hp,atk,pass})
const f=c(1,1,4), d=c(3,2), m=c(1,1)
assert.equal(battle([f,d,m],[c(11,2)]).result,1)
assert.equal(battle([d,f,m],[c(11,2)]).result,-1)
assert.equal(battle([d,f,m],[c(10,2)]).result,0)
assert.equal(battle([c(100,1)],[c(100,1)]).result,0)
const sweep=battle([c(10,2),m],[m,m,m,m])
assert.deepEqual(sweep.frames.map(t=>t.pair[0].hp),[9,8,7,6])
assert.equal(sweep.result,1)
const {createGame}=require('./rules')
const g=createGame(config,()=>.5)
assert.equal(g.squad.length,0)
assert.equal(g.train(),false)
const first=g.spawn(),second=g.spawn()
assert.notEqual(first.id,second.id)
assert.equal(first.grade,'普通')
assert.equal(createGame(config,()=>0).spawn().grade,'普通')
const l=g.lands[0]
const fight=()=>battle([...g.squad,g.hero],g.enemies(l)).result
assert.equal(fight(),-1)
for(const target of [first,l]){
  const settle=g.encounter(target)
  settle(-1)
  assert.equal(settle(1),undefined)
}
assert.equal(g.fish,2)
assert.equal(g.cats.length,0)
for(const cat of [first,second]) g.encounter(cat)(1)
g.squad.push(first)
assert.notEqual(fight(),1)
g.squad.push(second)
assert.equal(fight(),-1)
const third=g.spawn()
g.encounter(third)(1)
g.squad.push(third)
assert.equal(fight(),1)
g.squad.splice(1)
g.dismiss(third)
g.encounter(l)(1)
g.encounter(l)(1)
assert.equal(g.cats.length,3)
assert.equal(g.assign(l,first,0),false)
assert.ok(g.assign(l,second,0))
assert.equal(g.idle(second),false)
const before=g.fish
g.collect(10000)
g.recall(l,10000)
g.collect(20000)
assert.equal(g.fish,before+0.15)
assert.ok(g.idle(second))
assert.equal(g.unlock('king'),false)
const balance=g.fish
assert.ok(g.unlock('punch'))
assert.ok(g.equip('punch'))
assert.equal(g.unlock('punch'),false)
assert.equal(g.fish,balance-32)

const sim=createGame(config,()=>.5)
for(let i=0;i<11;i++){sim.encounter(sim.spawn())(1,0);if(sim.pending)sim.resolve(null,0)}
assert.equal(sim.cats.length,3)
for(const cat of [...sim.cats])sim.dismiss(cat)
assert.ok(sim.unlock('guard') && sim.unlock('leech'))
const [home,store,market]=sim.lands
for(const land of sim.lands.slice(0,3))sim.encounter(land)(1,0)
const [fat,black,blade]=sim.cats
assert.ok(sim.unlock('life') && sim.unlock('rage') && sim.unlock('chain') && sim.unlock('king'))
assert.equal(sim.unlock('shadow'),false)
assert.ok(sim.assign(home,fat,0))
assert.equal(sim.revenue(home),0.2)
sim.assign(store,black,0)
assert.equal(sim.decay(store),2.5)
sim.assign(market,blade,0)
sim.collect(14*60000)
assert.ok(!home.raid)
sim.collect(15*60000)
assert.equal(home.raid,'夜市帮')
assert.equal(sim.enemies(home,'raid').length,3)
assert.ok(home.fame<75)
sim.encounter(home,'raid')(-1,900000)
assert.ok(home.raid)
const finish=sim.encounter(home,'raid')
finish(1,900000)
assert.equal(finish(1,900000),undefined)
assert.equal(home.fame,100)
assert.equal(home.raid,null)
for(let i=1;i<=5;i++){
  sim.encounter(store,'rank')(1,900000)
  assert.equal(store.rank,i)
}
assert.equal(sim.count('黑仔'),3)
assert.ok(sim.unlock('shadow'))
sim.collect(100*3600000)
assert.equal(market.fame,20)
assert.equal(store.raid,null)
assert.equal(store.fame,100)
assert.equal(sim.revenue(store),.6)
const loaded=createGame(config)
loaded.restore(JSON.parse(JSON.stringify(sim.snapshot())),100*3600000)
assert.equal(loaded.lands[0].worker,loaded.cats[0])
assert.deepEqual(loaded.hero.skills,sim.hero.skills)
assert.equal(loaded.lands[1].rank,5)
assert.equal(loaded.progress(config.skills.find(s=>s[0]==='leech')),11)

assert.equal(battle([fat],[c(100,3)]).frames[2].pair[0].hp,37)
assert.deepEqual(battle([black],[m,m]).frames.map(t=>t.hits[0]),[120,120])
assert.deepEqual(battle([blade],[m,m,m]).frames.map(t=>t.hits[0]),[90,126,162])
assert.ok(sim.unlock("punch"))
const heroFight=battle([m,{...sim.hero,equipped:sim.hero.skills}],[c(80,20),m])
const notes=heroFight.frames.flatMap(f=>f.notes).join(' ')
for(const skill of ['重爪','猫王威压','九条命','兄弟撑腰','偷吃鱼干','老大震怒','影袭'])assert.ok(notes.includes(skill),skill)
assert.equal(battle([{...c(20,3),skills:['chain']}],[c(1,8)]).frames[0].pair[0].hp,18)
console.log('v0.4 规则通过')

// 用五只首批街猫、派遣和复战验证完整成长路线。
const run=createGame(config,()=>.5)
for(let i=0;i<5;i++){
  const cat=run.spawn()
  run.encounter(cat)(1,0)
  if(run.pending)run.resolve(null,0)
  if(i<3)run.squad.push(cat)
}
function learn(){
  for(const [id] of config.skills)run.unlock(id)
  for(const id of ['life','punch','leech','king','rage','wind'])run.equip(id)
}
let clock=0
function challenge(land,action){
  const result=battle([...run.squad,run.hero],run.enemies(land,action)).result
  run.encounter(land,action)(result,clock)
  if(run.pending)run.resolve(null,clock)
  learn()
  return result
}
learn()
let retries=0
for(const land of run.lands){
  for(const action of ['fight','rank','rank','rank','rank','rank']){
    while(challenge(land,action)!==1){
      assert.ok(++retries<2000)
      clock+=3600000
      run.collect(clock)
      if(run.lands[0].owned)challenge(run.lands[0],'fight')
      while(run.fish>=run.price())run.train()
    }
    if(action==='fight'){
      run.squad.shift()
      run.squad.push(run.cats.filter(run.idle).at(-1))
      assert.ok(run.assign(land,run.cats.find(run.idle),clock))
    }
  }
}
assert.ok(run.lands.every(run.permanent))
assert.equal(run.hero.skills.length,config.skills.length)
console.log('九地永久统治，全技能解锁，重试次数',retries)

// 用真实收服和复战奖励补足三级门槛。
for(let i=0;i<5;i++){run.encounter(run.spawn())(1,clock);if(run.pending)run.resolve(null,clock)}
for(const [name] of [...config.breeds,...config.visitors.flat()]){
  run.encounter({...run.spawn(),name})(1,clock)
  if(run.pending)run.resolve(null,clock)
}
for(let i=0;i<3;i++){clock+=60000;run.collect(clock);learn()}
for(const skill of config.skills){
  const t=run.tier(skill)
  assert.equal(t.level,3,t.name)
  assert.equal(t.ready,false)
  assert.equal(run.unlock(t.id),false)
}
const copy=createGame(config)
copy.restore(JSON.parse(JSON.stringify(run.snapshot())),0)
assert.deepEqual(copy.hero.ranks,run.hero.ranks)
const money=createGame(config)
for(const [i,cost] of [32,64,128].entries()){
  money.fish=cost-1
  assert.equal(money.unlock('punch'),false)
  money.fish++
  assert.ok(money.unlock('punch'))
  assert.equal(money.fish,0)
  if(!i)money.equip('punch')
  const cat={...money.hero}
  assert.equal(money.captureInfo(money.spawn()).perfect,13+i)
  assert.equal(battle([cat],[m]).frames[0].hits[0],[16,20,24][i])
}
const stages=createGame(config)
for(const land of stages.lands.slice(0,3)) stages.encounter(land)(1,0)
assert.ok(stages.unlock('king'))
assert.equal(stages.unlock('king'),false)
const shop=stages.lands[1]
for(let i=0;i<3;i++)stages.encounter(shop,'rank')(1,0)
assert.ok(stages.unlock('shadow'))
assert.equal(stages.unlock('shadow'),false)
stages.encounter(shop,'rank')(1,0)
assert.ok(stages.unlock('shadow'))
assert.equal(stages.unlock('shadow'),false)
for(const level of [1,2,3]){
  const hero=id=>({...c(100,20),skills:[id],ranks:{[id]:level}})
  const i=level-1
  const duel=(id,enemy)=>battle([hero(id)],[enemy]).frames
  assert.equal(duel('king',c(1,100))[0].hits[1],[70,65,60][i])
  assert.equal(duel('life',c(1,100))[0].pair[0].hp,[50,65,80][i])
  assert.equal(duel('chain',c(1,70))[0].pair[0].hp,[60,70,80][i])
  assert.equal(duel('shadow',m)[0].hits[0],[30,35,40][i])
  assert.equal(duel('rage',c(100,50))[1].hits[0],[30,33,36][i])
  assert.equal(duel('leech',c(20,20))[0].pair[0].hp,[84,85,86][i])
  assert.equal(battle([m,hero('guard')],[c(10,30)]).frames[1].pair[0].hp,[85,90,95][i])
}
console.log('v0.5 八项技能三级战斗、满级、存档与门槛通过')

// v0.6: no overkill healing, costs and payouts, talent timing, endgame.
assert.equal(battle([{...c(100,20),skills:['leech']}],[m]).frames[0].pair[0].hp,100)
assert.equal(battle([{...c(100,20),skills:['leech']}],[c(1,20)]).frames[0].pair[0].hp,81)
const econ=createGame(config,()=>.1)
assert.equal(econ.trial(true),null)
assert.equal(econ.trial().result,-1)
assert.equal(econ.awaken('life'),false)
const alley=econ.lands[0]
assert.equal(econ.encounter(alley)(-1,0).reward,2)
assert.equal(econ.encounter(alley)(-1,29999).reward,0)
assert.equal(econ.encounter(alley)(-1,30000).reward,2)
assert.equal(econ.encounter(alley)(1,30001).reward,16)
assert.equal(econ.encounter(alley)(1,30002).reward,2)
assert.equal(econ.encounter(alley)(1,60001).reward,0)
assert.equal(econ.encounter(alley)(1,60002).reward,2)
assert.equal(econ.price(),8)
assert.ok(econ.train())
assert.equal(econ.price(),10)
const earn={...econ.spawn(),talent:'招财'}
econ.encounter(earn)(1,61000)
econ.assign(alley,earn,61000)
assert.equal(econ.revenue(alley),.23)
const relay=(talent)=>battle([{...m,talent},c(10,10)],[c(50,6)]).frames[1]
assert.equal(relay('传功').hits[0],16)
assert.equal(relay('破甲').hits[0],16)
assert.equal(relay('护主').pair[0].hp,7)
const starter={...c(10,10),talent:'接棒'}
assert.equal(battle([m,starter],[c(50,6)]).frames[1].hits[0],18)
assert.equal(battle([starter,m],[c(50,6)]).frames[0].hits[0],10)
assert.deepEqual(battle([{...m,talent:'截击'}],[m]).frames[0].hits,[2,0])
assert.ok(run.awaken('life') && run.awaken('punch'))
assert.equal(run.awaken('punch'),false)
const champ={...c(10,10),skills:['punch','life'],ranks:{punch:3,life:3},awake:run.hero.awake}
assert.deepEqual(battle([champ],[m,m,m]).frames.map(t=>t.hits[0]),[30,30,30])
assert.equal(battle([champ],[c(1000,100)]).frames.length,3)
let waits=0
while(run.trial().result!==1){
  assert.ok(++waits<=2000)
  clock+=3600000
  run.collect(clock)
  while(run.fish>=run.price())run.train()
}
const final=run.trial()
assert.equal(final.settle().reward,100)
assert.equal(final.settle(),undefined)
assert.equal(run.trial(false,1).settle().reward,0)
assert.equal(run.trial(true).result,1)
run.trial(true).settle()
const save=createGame(config)
save.restore(JSON.parse(JSON.stringify(run.snapshot())),clock)
assert.ok(save.records.crowned && save.records.solo && save.hero.awake.punch)
console.log('v0.6 加冕与一猫镇全城通过，额外模拟经营小时',waits)

// V0.7 统治力、跨日、驻守换人、专属天赋
assert.equal(run.authority().limit,15)
assert.equal(relay('倾囊相授').hits[0],20)
const gang=createGame(config,()=>.4)
assert.equal(gang.authority().limit,3)
for(const [i,[name]] of config.breeds.entries()){
  gang.encounter({...gang.spawn(),name})(1,0)
  if(i===2)assert.equal(gang.authority().limit,4)
}
assert.equal(gang.cats.length,4)
assert.equal(gang.candidates().length,4)
assert.ok(gang.resolve(null,0))
assert.equal(gang.resolve(),false)
assert.ok(gang.dismiss(gang.cats[0]))
assert.equal(gang.authority().limit,4)
const daily=createGame(config,()=>.04)
const spot=daily.lands[0]
daily.encounter(spot)(1,0)
daily.assign(spot,daily.cats[0],0)
spot.raid='黑爪帮'
daily.encounter(spot,'raid')(1,0)
assert.equal(daily.count('肥彪'),2)
daily.encounter(spot,'daily')(-1,0)
assert.equal(daily.available(spot,0),false)
daily.encounter(spot,'daily')(1,0)
assert.equal(daily.count('肥彪'),2)
for(let i=0;i<5;i++)daily.encounter(spot,'rank')(1,0)
assert.equal(daily.count('肥彪'),3)
assert.ok(daily.pending)
daily.resolve(spot.worker,0)
assert.equal(spot.worker,daily.cats[0])
assert.ok(daily.available(spot,86400000))
daily.encounter(spot,'daily')(1,86400000)
assert.ok(daily.pending)
assert.ok(!config.exclusive.includes(daily.pending.talent))
assert.ok(!config.exclusive.includes(daily.spawn().talent))
assert.equal(daily.available(spot,86400000),false)
const firm=createGame(config,()=>.4)
for(const land of firm.lands.slice(0,2)){
  firm.encounter(land)(1,0)
  const clerk=firm.spawn()
  assert.equal(clerk.talent,'包租公')
  firm.encounter(clerk)(1,0)
  firm.assign(land,clerk,0)
}
assert.equal(firm.revenue(firm.lands[0]),.17)
console.log('v0.7 统治力、替换、天赋与每日挑战通过')
const office=firm.lands[0]
const staff=office.worker
firm.recall(office,0)
const deadline=office.next
staff.talent='威慑'
firm.assign(office,staff,0)
assert.equal(office.next,deadline*1.5)
firm.recall(office,0)
assert.equal(office.next,deadline)
staff.talent='地头蛇'
firm.assign(office,staff,0)
assert.equal(firm.decay(office),10)
staff.talent='守财奴'
assert.equal(firm.revenue(office),.30)

// v0.8 每地独立累计未掉落的胜场，失败不清零，读档后第五胜必得。
let pity=createGame(config,()=>.8)
for(const land of pity.lands.slice(0,2))pity.encounter(land)(1,0)
for(let i=1;i<=6;i++){
  const today=i*86400000
  const place=pity.lands[0]
  const receipt=pity.encounter(place,'daily')(i===3?-1:1,today)
  assert.equal(!!receipt.recruit,i===6)
  assert.equal(place.misses,[0,1,2,2,3,4,0][i])
  assert.equal(pity.lands[1].misses,undefined)
  const data=JSON.parse(JSON.stringify(pity.snapshot()))
  pity=createGame(config,()=>.8)
  pity.restore(data,today)
  assert.equal(pity.available(pity.lands[0],today),false)
}
assert.equal(pity.count('肥彪'),2)
assert.equal(pity.enemies(pity.lands[0],'daily').at(-1).hp,61)
for(const [i,[name]] of config.breeds.entries()){
  const draws=[(i+.5)/5,.019,.5,.5,0]
  const unlocked=createGame(config,()=>draws.shift())
  unlocked.lands[0].owned=true
  const cat=unlocked.spawn()
  assert.equal(cat.grade,'中级')
  assert.equal(cat.name,name)
  assert.equal(cat.hp,30)
  assert.equal(cat.atk,10)
  assert.equal(cat.entryShield,[11,0,0,6,0][i])
  assert.equal(cat.burst,[0,8,0,3,4][i])
  assert.equal(cat.pass,[0,0,4,0,2][i])
}
assert.equal(createGame(config,()=>.05).spawn().grade,'普通')
console.log('v0.8 稀有边界、品种专长、跨日保底通过')

const intro=createGame(config,()=>0)
const [alley1,store1,market1]=intro.lands
assert.equal(intro.rarePercent(),0)
intro.hero.level=100
store1.owned=true
assert.equal(intro.streetBatch().filter(c=>c.grade==='中级').length,1)
store1.owned=false
intro.hero.level=1
const tutorial=intro.enemies(alley1)
for(let n=0;n<3;n++){
  const party=Array.from({length:n+1},()=>({...c(99999,99999),talent:'截击'}))
  assert.equal(battle(party,tutorial).result,-1)
}
for(const talent of Object.keys(config.talents)){
  const party=Array.from({length:3},()=>({...c(16,5),talent}))
  assert.equal(battle([...party,intro.hero],tutorial).result,1)
}
assert.equal(intro.encounter(alley1)(-1).refreshStreet,false)
assert.ok(intro.encounter(alley1)(1).refreshStreet)
assert.equal(intro.encounter(alley1)(1).refreshStreet,false)
assert.ok(!intro.enemies(alley1).some(x=>x.tutorial))
assert.equal(intro.rarePercent(),2)
assert.equal(intro.spawn().grade,'中级')
intro.hero.level=10
assert.equal(intro.rarePercent(),4)
store1.owned=true
assert.equal(intro.rarePercent(),8)
market1.owned=true
assert.equal(intro.rarePercent(),12)
intro.hero.level=100
assert.equal(intro.rarePercent(),20)
const boundary=createGame(config,()=>.02)
boundary.lands[0].owned=true
assert.equal(boundary.spawn().grade,'普通')
console.log('v0.8.1 满编教学、首占刷新、动态概率通过')

for(const roll of [0,.5,.999]){
  const start=createGame(config,()=>roll)
  const home=start.lands[0]
  assert.equal(start.encounter(home)(-1).firstBatch,undefined)
  const claim=start.encounter(home)
  const batch=claim(1).firstBatch
  assert.equal(batch.length,5)
  assert.equal(batch.filter(x=>x.grade==='中级').length,1)
  assert.equal(batch[Math.floor(roll*5)].grade,'中级')
  assert.equal(claim(1),undefined)
  const back=createGame(config,()=>.5)
  back.restore(JSON.parse(JSON.stringify(start.snapshot())),Date.now())
  assert.equal(back.encounter(back.lands[0])(1).firstBatch,undefined)
  assert.equal(back.spawn().grade,'普通')
}
console.log('v0.8.2 首占保底、其余全普通、复战与读档通过')
let roll83=.5
const make83=()=>createGame(config,()=>roll83)
const t83=make83()
const middle=batch=>batch.filter(c=>c.grade==='中级').length
for(let i=0;i<2;i++)t83.encounter(t83.spawn())(1)
for(let i=0;i<6;i++)assert.equal(middle(t83.streetBatch()),0)
assert.equal(t83.batchesLeft(),null)
t83.encounter(t83.spawn())(1)
for(let i=0;i<10;i++)assert.equal(middle(t83.streetBatch()),0)
assert.equal(t83.batchesLeft(),null)
t83.encounter(t83.lands[0])(1)
for(let i=0;i<8;i++)assert.equal(middle(t83.streetBatch()),1)
const firstRare=t83.streetBatch().find(c=>c.grade==='中级')
t83.encounter(firstRare)(-1)
assert.ok(t83.firstMediumDue())
t83.encounter(firstRare)(1)
if(t83.pending)t83.resolve()
assert.ok(!t83.firstMediumDue())
assert.ok(t83.missions().find(t=>t.id==='rare').done)
for(let i=0;i<4;i++)assert.equal(middle(t83.streetBatch()),0)
const reload83=make83()
reload83.restore(JSON.parse(JSON.stringify(t83.snapshot())),Date.now())
assert.equal(reload83.batchesLeft(),1)
assert.equal(middle(reload83.streetBatch()),1)
assert.equal(reload83.batchesLeft(),5)
reload83.streetBatch()
assert.equal(reload83.encounter(reload83.lands[0])(1).firstBatch,undefined)
assert.equal(reload83.batchesLeft(),4)
for(let i=0;i<4;i++)reload83.streetBatch()
for(let i=0;i<10;i++)assert.equal(middle(reload83.streetBatch()),i%5===4?1:0)
reload83.streetBatch()
roll83=0
assert.equal(middle(reload83.streetBatch()),5)
assert.equal(reload83.batchesLeft(),5)
console.log('v0.8.4 首占解锁、第五批保底、提前出中级和读档通过')

const hour=3600000
const city84=createGame(config,()=>.5)
const base84=city84.lands[0]
city84.encounter(base84)(1,0)
city84.assign(base84,city84.cats[0],0)
const at84=now=>{
  const game=createGame(config,()=>.5)
  game.restore(JSON.parse(JSON.stringify(city84.snapshot(0))),now)
  return game
}
const short84=at84(10000)
assert.equal(short84.claim(),.1)
assert.equal(short84.claim(true),0)
assert.equal(at84(10000).claim(true),.2)
const day84=at84(24*hour)
assert.equal(day84.bank.duration,8*hour)
assert.equal(day84.claim(),at84(8*hour).claim())
const hour84=at84(hour)
assert.equal(hour84.lands[0].raid,'夜市帮')
assert.ok(Math.abs(hour84.lands[0].fame-73.75)<.001)
const saved84=JSON.parse(JSON.stringify(hour84.snapshot(hour)))
const resumed84=createGame(config)
resumed84.restore(saved84,hour)
assert.equal(resumed84.claim(),hour84.claim())
assert.equal(resumed84.claim(),0)
city84.hero.atk=100
city84.hero.hp=200
city84.encounter(base84,'rank')(1,0)
assert.equal(city84.cats[0].atk,88)
assert.equal(city84.cats[0].hp,176)
assert.equal(base84.boss.atk,9)
assert.equal(at84(0).cats[0].atk,88)
console.log('v0.8.4 离线封顶、广告双倍、入侵、威望、领奖与头领成长通过')

// v0.9 不同区域分别累计保底，图鉴记录征服而非库存。
let draws90=[]
const city=createGame(config,()=>draws90.shift()??.5)
const recruit90=cat=>{
  const result=city.encounter(cat)(1,0)
  if(city.pending)city.resolve(null,0)
  return result
}
assert.deepEqual(city.streetBatch(1),[])
assert.equal(recruit90(city.lands[3]).reward,0)
assert.equal(city.lands[3].owned,false)
for(let area=0;area<3;area++){
  assert.ok(city.unlocked(area))
  const zone=city.lands.slice(3*area,3*area+3)
  recruit90(zone[0]);recruit90(zone[1])
  assert.ok(!city.unlocked(area+1))
  recruit90(zone[2])
  assert.ok(zone.every(l=>l.rank===0))
  if(!area)recruit90(city.streetBatch().find(c=>c.grade==='中级'))
  assert.equal(city.batchesLeft(area),5)
  const breeds=[config.breeds,...config.visitors][area]
  for(const mid of [true,false]){
    draws90=breeds.flatMap((_,i)=>[(i+.5)/5,mid?0:.9,.5,.5,.5])
    const batch=city.streetBatch(area)
    assert.deepEqual(batch.map(x=>x.name),breeds.map(b=>b[0]))
    assert.equal(middle(batch),mid?5:0)
    batch.forEach(recruit90)
  }
}
assert.equal(Object.keys(city.records.album).length,39)
city.cats.filter(city.idle).forEach(c=>city.dismiss(c))
const again90=createGame(config)
again90.restore(JSON.parse(JSON.stringify(city.snapshot(0))),0)
assert.equal(Object.keys(again90.records.album).length,39)
assert.deepEqual([0,1,2].map(r=>again90.batchesLeft(r)),[4,4,4])
const bout90=name=>battle([{name,hp:20,atk:8}],[c(100,10)]).frames
assert.equal(bout90('花姐')[0].pair[0].hp,12)
assert.equal(bout90('大福')[0].pair[0].hp,18)
assert.equal(bout90('闪电')[1].hits[0],16)
assert.equal(bout90('公爵')[0].hits[1],8)
assert.equal(bout90('白虎')[1].hits[0],16)
assert.equal(bout90('独眼')[2].hits[0],11)
console.log('三区解锁、39 项图鉴、保底、六位头领通过')

// v0.9.3 已学、装备、觉醒分别记录，移除后不得残留被动或全队光环。
const kit=createGame(config,()=>.5)
kit.fish=500
assert.equal(kit.slots(),1)
assert.equal(kit.equip('punch'),false)
kit.unlock('punch')
assert.equal(kit.captureInfo({hp:24,atk:8}).punch,0)
kit.equip('punch')
assert.equal(kit.captureInfo({hp:24,atk:8}).punch,1)
assert.equal(kit.equip('punch'),false)
for(let i=0;i<3;i++)kit.encounter(kit.spawn())(1,0)
kit.encounter(kit.lands[0])(1,0)
for(const id of ['life','guard','leech'])assert.ok(kit.unlock(id))
assert.equal(kit.equip('guard'),false)
assert.equal(kit.equip('leech'),false)
assert.ok(kit.equip('leech','punch'))
assert.equal(kit.captureInfo({hp:24,atk:8}).punch,0)
for(const l of kit.lands.slice(1)){
  kit.encounter(l)(1,0)
  if(kit.pending)kit.resolve(null,0)
}
assert.equal(kit.slots(),3)
assert.ok(!kit.hero.skills.includes('wind'))
assert.ok(kit.unlock('wind'))
assert.equal(kit.unlock('wind'),false)
const h93=(ids,awake=ids)=>({...c(100,20),skills:ids,equipped:ids,ranks:Object.fromEntries(ids.map(id=>[id,3])),awake:Object.fromEntries(awake.map(id=>[id,true]))})
const frames93=(ids,foe=c(100,10),awake=ids)=>battle([h93(ids,awake)],[foe]).frames
assert.equal(frames93(['wall'],c(500,200))[2].pair[0].hp,1)
assert.equal(frames93(['domain'])[0].hits[1],8)
assert.equal(frames93(['wind'])[1].hits[0],10)
assert.equal(frames93(['wind'])[1].hits[1],0)
assert.equal(frames93(['shadow'])[0].hits[1],0)
assert.equal(frames93(['king'])[0].hits[1],5)
assert.equal(frames93(['life','revenge'],c(500,200))[1].hits[1],0)
assert.equal(frames93(['life','revenge'],c(500,200))[2].hits[0],50)
assert.equal(frames93(['leech','feast'],{...c(100,1),entryShield:100})[0].pair[0].shield,5)
assert.equal(frames93(['rage'],c(500,90))[1].hits[0],38)
assert.equal(battle([m,h93(['guard'])],[c(100,3)]).frames[1].hits[0],22)
assert.equal(battle([h93(['chain'])],[m,m]).frames[1].hits[1],0)
assert.equal(battle([m,h93(['will'])],[m,m]).frames[1].hits[0],23)
assert.deepEqual(battle([{...h93(['king','domain','shadow','wind']),equipped:[]}],[c(100,10)]).frames[0].hits,[20,10])
assert.equal(run.slots(),3)
assert.deepEqual(copy.hero.equipped,run.hero.equipped)
console.log('v0.9.3 技能槽、换装与觉醒联动通过')
assert.equal(Object.keys(config.awaken).length,14)
for(const [name] of [...config.breeds,...config.visitors.flat()]){
  run.encounter({...run.spawn(),name,grade:'中级'})(1,clock)
  if(run.pending)run.resolve(null,clock)
}
for(const [id] of config.skills){
  if(!run.awakening(id).active)assert.ok(run.awaken(id),id)
  assert.equal(run.awaken(id),false)
}
assert.equal(run.hero.equipped.length,3)
const champion=JSON.parse(JSON.stringify(run.snapshot(clock)))
const persisted=createGame(config)
persisted.restore(champion,clock)
assert.deepEqual(persisted.hero.equipped,run.hero.equipped)
assert.equal(Object.keys(persisted.hero.awake).length,14)
assert.equal(persisted.slots(),3)
console.log('14 项觉醒全部可达，称王后仍保留 3 槽')

// v0.9.3.1 直接升级、技能槽边界、快速编队与驻守
{
const quick=createGame(config,()=>.5)
quick.fish=18
assert.ok(quick.train())
assert.deepEqual([quick.hero.hp,quick.hero.atk,quick.fish],[29,10,10])
assert.ok(quick.train())
assert.deepEqual([quick.hero.hp,quick.hero.atk,quick.fish],[34,11,0])
assert.equal(quick.train(),false)
for(const [i,land] of quick.lands.entries()){
  land.owned=true
  assert.equal(quick.slots(),[1,1,2,2,2,3,3,3,3][i])
}
const spare=createGame(config,()=>.5)
for(const talent of ['接棒','截击','守财奴','破甲','威慑']){
  spare.cats.push({...spare.spawn(),talent})
}
const home=spare.lands[0]
Object.assign(home,{owned:true,fame:100,rank:0,next:600000,updated:0})
const options=spare.workers(home)
assert.equal(options[0].cat.talent,'守财奴')
assert.equal(options[1].cat.talent,'威慑')
assert.equal(options[2].fit,false)
assert.equal(home.worker,null)
assert.ok(spare.assign(home,options[0].cat,0))
spare.formTeam()
assert.deepEqual(spare.squad.map(x=>x.talent),['截击','破甲','接棒'])
spare.formTeam()
assert.equal(new Set(spare.squad).size,3)
assert.ok(!spare.squad.includes(home.worker))
assert.equal(spare.workers(home).length,1)
const savedKit=spare.snapshot(0)
savedKit.hero.skills=['life','guard','punch']
savedKit.hero.equipped=['life','guard','punch']
const restoredKit=createGame(config)
restoredKit.restore(savedKit,0)
assert.deepEqual(restoredKit.hero.equipped,['life'])
assert.equal(restoredKit.hero.skills.length,3)
console.log('直接升级、技能槽边界、快速编队、派遣及重载通过')
}

// v0.9.3.2 天赋按收服记录，小鱼干仍需主动花费。
{
  const game=createGame(config,()=>.5)
  const cat=game.spawn()
  assert.deepEqual(game.records.traits,{})
  game.encounter(cat)(-1,0)
  assert.deepEqual(game.records.traits,{})
  game.encounter(cat)(1,1)
  assert.equal(game.hero.level,1)
  assert.equal(game.fish,10)
  assert.ok(game.train())
  assert.equal(game.fish,2)
  game.dismiss(cat)
  for(const talent of ['传功','传功','护主','包租公']){
    game.encounter({...game.spawn(),talent})(1,2)
  }
  assert.equal(game.pending.talent,'包租公')
  game.resolve(null,3)
  const saved=JSON.parse(JSON.stringify(game.snapshot(4)))
  const fresh=createGame(config)
  fresh.restore(saved,4)
  assert.deepEqual(fresh.records.traits,{[cat.talent]:true,传功:true,护主:true,包租公:true})
  delete saved.records.traits
  const legacy=createGame(config)
  legacy.restore(saved,4)
  assert.deepEqual(legacy.records.traits,{传功:true,护主:true})
  console.log('手动升级与天赋收集、放走、读档通过')
}

// v0.9.4 无需接取，完成顺序自由，领奖按顺序且仅一次。
{
  const game=createGame(config,()=>.5)
  assert.equal(game.claimTask('first'),false)
  assert.equal(game.missions().length,16)
  for(let i=0;i<3;i++)game.encounter(game.spawn())(1,0)
  assert.equal(game.fish,24)
  assert.equal(game.claimTask('friends'),false)
  assert.ok(game.claimTask('first'))
  assert.equal(game.claimTask('first'),false)
  assert.equal(game.fish,26)
  game.train()
  game.formTeam()
  game.squad.pop()
  assert.ok(game.missions().find(t=>t.id==='party').done)
  game.formTeam()
  game.encounter(game.lands[0])(1,0)
  game.assign(game.lands[0],game.cats.find(game.idle),0)
  game.recall(game.lands[0],1)
  game.unlock('life')
  game.equip('life')
  game.remove('life')
  const saved=JSON.parse(JSON.stringify(game.snapshot(1)))
  const resume=createGame(config,()=>.5)
  resume.restore(saved,1)
  assert.equal(resume.claimTask('first'),false)
  for(const id of ['work','wear','party'])assert.ok(resume.missions().find(t=>t.id===id).done)
  delete saved.records.quests
  const oldGame=createGame(config)
  oldGame.restore(saved,1)
  assert.equal(oldGame.missions().filter(t=>t.done).length,5)
  const rare={...resume.spawn(),name:'小白',grade:'中级'}
  resume.encounter(rare)(1,1)
  if(resume.pending)resume.resolve(null,1)
  resume.encounter(resume.lands[0],'rank')(1,1)
  for(const land of resume.lands.slice(1)){
    resume.encounter(land)(1,1)
    if(resume.pending)resume.resolve(null,1)
  }
  resume.records.crowned=resume.records.solo=true
  const tasks=resume.missions().slice(1)
  const start=resume.fish
  for(const t of tasks){
    assert.ok(resume.claimTask(t.id),t.id)
    assert.equal(resume.claimTask(t.id),false)
  }
  assert.equal(resume.fish,start+tasks.reduce((n,t)=>n+t.fish,0))
  assert.equal(resume.missions().filter(t=>t.medal&&t.claimed).length,7)
  console.log('v0.9.4 提前完成、手动领奖、读档和七章收集通过')
}

{
  const firstMid=createGame(config,()=>0)
  const oldPool=firstMid.streetBatch()
  const win=firstMid.encounter(firstMid.lands[1])(1,0)
  assert.equal(middle(win.firstBatch),1)
  firstMid.restoreStreet(oldPool,0)
  assert.equal(middle(oldPool),1)
  const ids=oldPool.map(c=>c.id)
  firstMid.restoreStreet(oldPool,0)
  assert.deepEqual(oldPool.map(c=>c.id),ids)
  for(const i of [0,2])assert.equal(firstMid.encounter(firstMid.lands[i])(1,0).firstBatch,undefined)
  const secondArea=firstMid.streetBatch(1)
  assert.equal(middle(secondArea),1)
  const cat=secondArea.find(c=>c.grade==='中级')
  firstMid.encounter(cat)(1,0)
  firstMid.dismiss(cat)
  assert.equal(firstMid.batchesLeft(1),5)
  assert.equal(middle(firstMid.streetBatch()),5)
  console.log('任意地盘首胜、旧批次修复、跨区保底与收服后恢复概率通过')
}

// v0.9.4.1 全城共享奇遇、交互和收集奖励
{
  const game=createGame(config,()=>0)
  assert.equal(game.tickEvents(0),false)
  assert.equal(game.tickEvents(119999),false)
  assert.ok(game.tickEvents(120000))
  assert.ok(game.tickEvents(86400000))
  const queue=game.records.events
  assert.equal(queue.items.length,2)
  assert.equal(game.tickEvents(86400001),false)
  const hunt=game.startEvent(1,86399999)
  assert.equal(new Set(hunt.targets).size,5)
  assert.ok(game.playEvent(1,24,86400000).more)
  assert.equal(game.playEvent(1,24,86400000),null)
  assert.equal(hunt.end,86399999+7500)
  for(const i of hunt.targets.slice(0,-1))assert.ok(game.playEvent(1,i,86400000).more)
  assert.equal(game.playEvent(1,hunt.targets.at(-1),86400001).reward,3)
  const timed=game.startEvent(2,86400002)
  assert.equal(game.playEvent(2,timed.targets[0],timed.end).reward,1)
  assert.equal(game.playEvent(1,0),null)
  assert.equal(queue.next,86520001)
  assert.equal(game.fish,4)
  const mouse=createGame(config,()=>.99)
  mouse.tickEvents(0)
  mouse.tickEvents(300000)
  const event=mouse.records.events.items[0]
  assert.equal(event.kind,'mouse')
  const shuffle=mouse.startEvent(event.id,300000)
  assert.equal(mouse.playEvent(event.id,0,300100),null)
  assert.equal(shuffle.moves.length,5)
  const order=[0,1,2]
  for(const [a,b] of shuffle.moves)[order[a],order[b]]=[order[b],order[a]]
  const back=createGame(config)
  back.restore(JSON.parse(JSON.stringify(mouse.snapshot(300000))),300000)
  assert.deepEqual(back.startEvent(event.id,305000),shuffle)
  assert.equal(back.playEvent(event.id,order.indexOf(event.slot),305000).reward,10)
  assert.equal(back.playEvent(event.id,0,305000),null)
  mouse.tickEvents(600000)
  const miss=mouse.startEvent(2,600000)
  assert.equal(mouse.playEvent(2,(miss.answer+1)%3,605000).reward,3)
  const box=createGame(config,()=>.5)
  box.tickEvents(0);box.tickEvents(300000)
  assert.equal(box.records.events.items[0].kind,'box')
  assert.equal(box.playEvent(1,3),null)
  assert.equal(box.playEvent(1,1).reward,6)
  assert.equal(box.playEvent(1,2),null)
  const market=createGame(config,()=>.99)
  market.encounter(market.lands[0])(1,0)
  market.assign(market.lands[0],market.cats[0],0)
  market.tickEvents(0);market.tickEvents(300000)
  assert.equal(market.records.events.items[0].kind,'market')
  const sale=market.startEvent(1,300000)
  assert.equal(sale.base,4)
  assert.equal(market.playEvent(1,null,306000).reward,2)
  market.tickEvents(600000)
  market.lands[0].rate=100
  const next=market.startEvent(2,600000)
  assert.equal(next.base,Math.round(market.revenue(market.lands[0])*6))
  next.targets.forEach((x,i)=>{
    const now=600000+i*2000+x*20
    assert.ok(market.playEvent(2,i,now).more)
    assert.equal(market.playEvent(2,i,now),null)
  })
  assert.equal(market.playEvent(2,null,606000).reward,Math.round(next.base*1.25))
  assert.equal(market.playEvent(2,null,606001),null)
  const legacy=createGame(config)
  legacy.restore(JSON.parse(JSON.stringify(city.snapshot(0))),0)
  for(const t of Object.keys(config.talents))legacy.records.traits[t]=true
  assert.equal(legacy.claimCollection('album'),326+3*config.collection.album.district)
  assert.equal(legacy.claimCollection('traits'),48)
  assert.equal(legacy.claimCollection('album'),0)
  const reload=createGame(config)
  reload.restore(JSON.parse(JSON.stringify(legacy.snapshot(0))),0)
  assert.equal(reload.claimCollection('traits'),0)
  assert.equal(reload.claimCollection('album'),0)
  console.log('v0.9.5.1 四种奇遇、计时、保存、图鉴与天赋补领、防重领通过')
}

// v0.9.5 收益、成长、区域和入侵提示独立处理
{
  const game=createGame(config,()=>.5)
  assert.equal(game.hints().growth.length,0)
  assert.equal(game.hints().task,false)
  game.fish=8
  assert.equal(game.hints().growth.length,0)
  game.fish=32
  assert.deepEqual(game.hints().growth.map(h=>h.key),['learn:punch'])
  game.viewHints('growth')
  assert.equal(game.hints().growth[0].fresh,false)
  game.unlock('punch')
  game.fish=192
  assert.equal(game.hints().growth.length,0)
  game.unlock('punch');game.unlock('punch')
  const cat=game.spawn()
  game.encounter(cat)(1,0)
  assert.ok(game.hints().task)
  assert.equal(game.hints().books.album.fresh.length,1)
  assert.equal(game.hints().books.traits.fresh.length,1)
  game.viewHints('album')
  assert.equal(game.hints().books.album.fresh.length,0)
  assert.equal(game.hints().books.album.due,2)
  game.claimCollection('album')
  game.claimTask('first')
  assert.equal(game.hints().task,false)
  assert.equal(game.hints().books.album.due,0)
  assert.equal(game.hints().books.traits.fresh.length,1)
  game.encounter(game.spawn())(1,0)
  assert.equal(game.hints().books.album.fresh.length,0)
  const legacy=JSON.parse(JSON.stringify(game.snapshot(0)))
  delete legacy.records.seen
  const old=createGame(config)
  old.restore(legacy,0)
  assert.equal(old.hints().books.traits.fresh.length,0)
  assert.ok(old.hints().books.traits.due)
  for(const l of game.lands.slice(0,3))game.encounter(l)(1,0)
  assert.ok(game.hints().growth.some(h=>h.key==='slot:2'&&h.fresh))
  assert.ok(game.hints().areas[1].fresh)
  game.viewHints('growth')
  game.viewHints('area',1)
  game.lands[0].rank=3
  game.lands[1].rank=3
  game.lands[0].raid='黑爪帮'
  assert.deepEqual(game.hints().areas[0].raids,['纸箱巷'])
  assert.ok(game.hints().growth.some(h=>h.key==='awake:punch'&&h.fresh))
  game.viewHints('growth')
  const resumed=createGame(config)
  resumed.restore(JSON.parse(JSON.stringify(game.snapshot(0))),0)
  assert.ok(resumed.hints().growth.every(h=>!h.fresh))
  assert.equal(resumed.hints().areas[1].fresh,false)
  resumed.encounter(resumed.lands[0],'raid')(1,0)
  assert.equal(resumed.hints().areas[0].raids.length,0)
  resumed.bank={items:{test:100}}
  assert.ok(resumed.hints().offline)
  resumed.claim()
  assert.equal(resumed.hints().offline,false)
  console.log('v0.9.5 奖励、成长、觉醒、收集、跨区入侵与已读进度通过')
}

// v0.9.5.2 以虚拟时钟覆盖五种收服玩法。
{
  function setup(mode,rare=false){
    const game=createGame({...config,capture:{...config.capture,modes:[mode]}},()=>.5)
    game.records.firstNormal=true
    const cat=game.spawn()
    if(rare)cat.grade='中级'
    const pool=[cat]
    const d=game.startCapture(pool,0,0)
    assert.equal(d.mode,mode)
    game.captureMove(pool,'ready',0)
    return {game,pool,d,r:d.round,move:(choice,now)=>game.captureMove(pool,choice,now)}
  }
  // G86 错误操作与超时只复盘上一题，补救新题不带旧输入。
  {
    const guess=setup('guess')
    const wrong=(guess.r.answer+1)%3
    const result=guess.move(wrong,100)
    assert.equal(result.receipt.recap.choice,wrong)
    assert.deepEqual(result.receipt.recap.round.sequence,guess.r.sequence)
    const late=setup('guess')
    assert.equal(late.move(late.r.answer,late.r.limit).receipt.recap.choice,null)
    const hidden=setup('hide')
    const empty=Array.from({length:9},(_,i)=>i).filter(i=>!hidden.r.targets.includes(i))
    hidden.move(hidden.r.targets[0],3100)
    hidden.move(empty[0],3200)
    assert.deepEqual(hidden.move(empty[1],3300).receipt.recap.round.picked,[hidden.r.targets[0],...empty.slice(0,2)])
    const memory=setup('memory')
    memory.move(memory.r.sequence[0],memory.r.delay)
    const missed=memory.move((memory.r.sequence[1]+1)%4,memory.r.delay+100)
    assert.equal(missed.receipt.recap.round.count,1)
    const trap=setup('trap')
    const start=trap.r.board.cat
    let loss
    while(!loss?.receipt){
      const b=trap.r.board
      const i=Array.from({length:b.size**2},(_,j)=>j).find(j=>blockStep(b,j)&&!escapePath(b).includes(j))
      loss=trap.move(i,100)
    }
    assert.equal(loss.receipt.recap.round.trail[0],start)
    assert.equal(loss.receipt.recap.round.trail.length,trap.r.used+1)
    assert.ok(escapePath(loss.receipt.recap.round.board).length>1)
    const escaped=setup('trap',true)
    escaped.r.board={size:5,cat:12,exits:[0,4],walls:[]}
    escaped.r.budget=4
    for(const cell of [20,21,22])escaped.move(cell,100)
    const exit=escaped.move(23,100)
    assert.ok(exit.receipt.recap.round.board.lost)
    assert.deepEqual(exit.receipt.recap.round.trail,[12,7,2,1,0])
    const early=setup('lure')
    assert.match(early.move(0,0).receipt.notice,/太早/)
    const latePull=setup('lure',true)
    assert.match(latePull.move(null,10000).receipt.notice,/错过/)
    const partial=setup('lure')
    partial.move(0,partial.r.delay)
    assert.match(partial.move(null,10000).receipt.notice,/连点/)
    assert.equal(setup('hide').move('quit',0).receipt.recap,undefined)
    const retry=setup('memory')
    retry.d.info.saves=1
    retry.move(null,10000)
    const restored=createGame(config)
    restored.restore(JSON.parse(JSON.stringify(retry.game.snapshot(10000))),11000)
    assert.deepEqual(restored.records.capture.recap.round,retry.r)
    assert.equal(restored.records.capture.round.readyAt,null)
    restored.captureMove(retry.pool,'ready',12000)
    assert.equal(restored.records.capture.recap,undefined)
    assert.equal(restored.captureMove(retry.pool,'quit',12100).receipt.recap,undefined)
  }
  for(const rare of [false,true]){
    for(const mode of config.capture.modes){
      const {game,pool,r,move}=setup(mode,rare)
      let out
      if(mode==='hide'){
        assert.equal(move(r.targets[0],r.delay-1),null)
        assert.equal(new Set(r.targets).size,rare?5:3)
        for(const i of r.targets)out=move(i,r.delay+2000)
      }
      if(mode==='memory'){
        assert.equal(r.sequence.length,rare?5:3)
        for(const i of r.sequence)out=move(i,r.delay+1000)
      }
      if(mode==='guess'){
        assert.equal(r.sequence.length,rare?5:4)
        const next=r.sequence[rare?2:0]
        out=move((next+2)%3,2000)
      }
      if(mode==='lure'){
        assert.equal(r.need,rare?8:5)
        const bite=r.delay+350
        for(let j=0;j<r.need;j++)out=move(0,bite+j*180)
      }
      if(mode==='trap'){
        const path=trapSolution(r.board,r.optimal)
        assert.ok(path)
        assert.equal(move(r.board.exits[0],0),null)
        for(const cell of path)out=move(cell,1000)
      }
      assert.ok(out.perfect,mode)
      assert.equal(out.receipt.reward,rare?24:12)
      assert.equal(pool[0],null)
      assert.equal(game.cats.length,1)
      assert.equal(move(0,10000),null)
    }
  }
  for(const boards of config.capture.boards)for(const board of boards){
    assert.ok(escapePath(board).length>1)
    const path=trapSolution(board,board.size-2)
    assert.ok(path?.length)
    assert.ok(path.reduce(blockStep,board).won)
  }
  const first=createGame(config,()=>.5),street=first.streetBatch()
  const firstD=first.startCapture(street,0,0)
  assert.equal(firstD.mode,'hide')
  assert.equal(first.startCapture(street,0,0),null)
  first.captureMove(street,'ready',0)
  const lost=first.captureMove(street,null,8000)
  assert.ok(!lost.win)
  assert.equal(lost.receipt.reward,2)
  assert.equal(street[0],null)
  first.startCapture(street,1,0)
  assert.equal(first.captureMove(street,'quit',8001).receipt.reward,0)
  const batch=first.encounter(first.lands[0])(1,9000).firstBatch
  const slot=batch.findIndex(c=>c.grade==='中级'),ids=batch.map(c=>c.id)
  first.startCapture(batch,slot,0)
  first.captureMove(batch,'quit',10000)
  assert.equal(middle(batch),1)
  assert.notEqual(batch[slot].id,ids[slot])
  assert.ok(batch.every((c,j)=>j===slot||c.id===ids[j]))
  assert.ok(first.firstMediumDue())
  const kept=batch[slot]
  first.encounter(kept)(1,11000)
  assert.ok(!first.firstMediumDue())
  const next=first.streetBatch()
  next[0].grade='中级'
  first.startCapture(next,0,0)
  first.captureMove(next,'quit',12000)
  assert.equal(next[0],null)
  assert.ok(first.dismiss(kept))
  next[1].grade='中级'
  const oldId=next[1].id
  first.startCapture(next,1,0)
  first.captureMove(next,'ready',13000)
  first.captureMove(next,null,99000)
  assert.equal(next[1].grade,'中级')
  assert.notEqual(next[1].id,oldId)
  assert.equal(next[0],null)
  assert.ok(!first.firstMediumDue())
  const close=setup('lure')
  assert.equal(close.move(0,close.r.delay-1).win,false)
  const slow=setup('lure')
  const bite=slow.r.delay
  slow.move(0,bite)
  assert.equal(slow.move(0,bite+2000).win,false)
  const mid=setup('memory')
  const resumed=createGame(config)
  resumed.restore(JSON.parse(JSON.stringify(mid.game.snapshot(0))),100)
  assert.deepEqual(resumed.records.capture,mid.d)
  assert.equal(resumed.captureMove(mid.pool,null,99999).win,false)
  const repeated=createGame(config,()=>0)
  const modes=[]
  for(let i=0;i<20;i++){
    const pool=[repeated.spawn()]
    modes.push(repeated.startCapture(pool,0,0).mode)
    repeated.captureMove(pool,'quit',0)
    if(i>=2)assert.ok(new Set(modes.slice(-3)).size>1)
  }
  const veteran=createGame(config,()=>.5)
  const normal=veteran.spawn(),rare={...normal,grade:'中级'}
  assert.ok(!veteran.captureInfo(normal).direct)
  for(let i=1;i<=30;i++){
    veteran.encounter(veteran.spawn())(1,0)
    if(veteran.pending)veteran.resolve(null,0)
    assert.equal(veteran.prestige().level,i<10?0:i<30?1:2)
  }
  assert.equal(veteran.captureInfo(normal).saves,1)
  assert.equal(veteran.captureInfo(normal).easier,1)
  for(let i=0;i<3;i++)veteran.lands[i].owned=true
  assert.equal(veteran.prestige().level,3)
  assert.equal(veteran.captureInfo(normal).direct,false)
  assert.equal(veteran.startCapture([rare],0,0,true),null)
  veteran.hero.atk=50;veteran.hero.hp=160
  assert.equal(veteran.captureInfo({...normal,hp:150,atk:50},0).direct,true)
  for(let i=3;i<6;i++)veteran.lands[i].owned=true
  assert.equal(veteran.prestige().level,4)
  assert.equal(veteran.captureInfo(rare).direct,false)
  const direct=[veteran.spawn()]
  veteran.startCapture(direct,0,0,true)
  assert.equal(veteran.captureMove(direct,'direct',0).receipt.reward,8)
  assert.ok(veteran.resolve(null,0))
  for(let i=6;i<9;i++)veteran.lands[i].owned=true
  assert.equal(veteran.prestige().level,5)
  assert.equal(veteran.captureInfo(rare).direct,true)
  veteran.records.crowned=true
  Object.assign(veteran.hero,{skills:['punch'],equipped:['punch'],ranks:{punch:3},awake:{punch:true}})
  const royal=[rare]
  assert.equal(veteran.startCapture(royal,0,0,true).info.level,6)
  assert.equal(veteran.captureMove(royal,'direct',0).receipt.reward,32)
  const saved=createGame(config,()=>.5)
  Object.assign(saved.hero,{skills:['punch'],equipped:['punch'],ranks:{punch:3},awake:{punch:true}})
  const few=[saved.spawn()]
  const trial=saved.startCapture(few,0,0)
  assert.equal(trial.round.limit,6500)
  saved.captureMove(few,'ready',0)
  assert.ok(saved.captureMove(few,null,11000).more)
  saved.captureMove(few,'ready',12000)
  let rescued
  for(const i of trial.round.targets)rescued=saved.captureMove(few,i,16000)
  assert.equal(rescued.receipt.reward,8)
  console.log('五种收服、逃跑补位、补救、威慑六阶、重爪、读档与完美奖励通过')
}

// G84：只补缺口，闲置也计入，首占后停止。
{
  const game=createGame(config,()=>.3), pool=game.streetBatch()
  const keep=pool.slice(3)
  const lose=i=>{
    game.startCapture(pool,i,0)
    return game.captureMove(pool,'quit',1000).receipt
  }
  lose(0);lose(1)
  assert.equal(pool.filter(Boolean).length,3)
  assert.match(lose(2).notice,/免费补/)
  assert.deepEqual(pool.slice(3),keep)
  assert.equal(pool.filter(Boolean).length,3)
  assert.ok(pool.filter(Boolean).every(c=>c.grade==='普通'))
  const cat=pool[3]
  game.encounter(cat)(1);pool[3]=null
  game.restoreStreet(pool,0)
  assert.equal(pool.filter(Boolean).length,2)
  assert.ok(game.dismiss(cat))
  game.restoreStreet(pool,0)
  assert.equal(pool.filter(Boolean).length,3)
  const ids=pool.map(c=>c?.id)
  game.restoreStreet(pool,0)
  assert.deepEqual(pool.map(c=>c?.id),ids)
  game.encounter(game.lands[0])(1)
  pool.fill(null);pool[0]=game.spawn()
  lose(0)
  assert.equal(pool.filter(Boolean).length,0)
}

// G85：保留其他位置，不替玩家强制换人。
{
  const game=createGame(config)
  const team=[30,10,20].map((hp,i)=>({id:i+1,hp,atk:5,grade:'普通'}))
  const rookie={id:4,hp:40,atk:10,grade:'中级'}
  game.cats.push(...team,rookie)
  game.squad.push(...team)
  assert.equal(game.mediumSwap(rookie),team[1])
  assert.deepEqual(game.squad,team)
  assert.ok(game.acceptMedium(rookie))
  assert.deepEqual(game.squad,[team[0],rookie,team[2]])
  assert.ok(game.idle(team[1]))
  assert.ok(!game.acceptMedium(rookie))
  game.squad[1]=team[1]
  rookie.hp=1;rookie.atk=1
  assert.ok(!game.acceptMedium(rookie))
  game.squad.pop()
  assert.ok(game.acceptMedium(rookie))
  assert.equal(game.squad[2],rookie)
}
console.log('首次满编保护与中级猫替换通过')

// G87–88 按实际退场统计，观战与零血分开，存档只留同敌最近一场摘要。
{
  const game=createGame(config)
  const hero=game.hero
  const first={id:1,name:'奶牛',hp:1,atk:1,talent:'传功',pass:2}
  const next={id:2,name:'奶牛',hp:20,atk:10,talent:'接棒'}
  const foe={name:'守卫',hp:12,atk:2}
  const report=battle([first,next,hero],[foe,foe])
  const {current,previous,damage}=game.recordBattle('fight:1',report)
  assert.equal(previous,undefined)
  assert.equal(current.defeated,2)
  assert.equal(current.used,2)
  assert.equal(current.heroHp,null)
  assert.deepEqual(damage.map(x=>x.lost),[1,23])
  const text=report.frames.flatMap(f=>f.effects).join(' ')
  assert.match(text,/奶牛 #1.*传功.*奶牛 #2.*攻击 \+6/)
  assert.match(text,/退场传攻.*\+2/)
  assert.match(text,/奶牛 #2.*接棒.*\+8.*26/)
  const loaded=createGame(config)
  loaded.restore(JSON.parse(JSON.stringify(game.snapshot(1))),1)
  const repeat=battle([hero],[foe,foe])
  assert.deepEqual(loaded.recordBattle('fight:1',repeat).previous,current)
  assert.equal(loaded.recordBattle('daily:1',repeat).previous,undefined)
  assert.equal(loaded.recordBattle('fight:1',battle([hero],[{...foe,tutorial:true},foe])).previous,undefined)
  assert.equal(loaded.recordBattle('fight:1',battle([hero],[{...foe,atk:3},foe])).previous,undefined)
  assert.ok(!JSON.stringify(loaded.records.battles).includes('frames'))
  const block=battle([{...first,talent:'截击'},hero],[{...foe,atk:32}])
  assert.match(block.frames[0].effects.join(' '),/截击.*32/)
  const armour=battle([{...first,talent:'破甲'},hero],[foe])
  assert.match(armour.frames[1].effects.join(' '),/破甲.*\+6/)
  const guard=battle([{...first,talent:'护主'},hero],[foe])
  assert.match(guard.frames[0].effects.join(' '),/护主.*阿橘.*\+8/)
  const revive=battle([hero],[{name:'独眼',hp:8,atk:99}])
  const lost=game.recordBattle('boss',revive).current
  assert.equal(lost.defeated,0)
  assert.equal(lost.heroHp,0)
  assert.equal(lost.foeHp,4)
  const draw=game.recordBattle('draw',battle([hero],[{...foe,hp:8,atk:24}])).current
  assert.equal(draw.result,0)
  assert.equal(draw.defeated,1)
}
console.log('战报、接力联动、复活和同敌复战记录通过')
{
  const h={name:'阿橘',hp:24,atk:8,skills:['punch','guard'],equipped:['punch','guard'],ranks:{punch:2}}
  const assisted=battle([{...m,id:1,name:'小白',talent:'护主'},h],[c(80,5)])
  const effects=assisted.frames[1].effects.join(' ')
  assert.match(effects,/兄弟撑腰.*\+4/)
  assert.match(effects,/重爪.*\+12/)
  assert.equal(assisted.frames[1].hits[0],20)
  assert.equal(assisted.frames[1].pair[0].shield,7)
}
{
  const h={name:'阿橘',hp:24,atk:8,skills:['life','revenge']}
  const revived=battle([h],[c(60,30)])
  assert.match(revived.frames[1].effects.join(' '),/背水一战.*\+4/)
}

// G90：封锁越层、按层结算、旧档迁移。
{
  const game=createGame(config)
  assert.equal(config.monarchs.length,5)
  assert.equal(game.kingFloor(),1)
  for(const n of [-1,0,1.5,2,6,NaN])assert.equal(game.trial(false,n),null)
  const loss=game.trial()
  loss.settle()
  assert.equal(game.records.kingBest[1],8)
  assert.equal(game.records.crowned,false)
  game.hero.hp=100000
  game.hero.atk=100000
  let balance=0
  for(let n=1;n<=5;n++){
    const boss=config.monarchs[n-1],last=config.monarchs[n-2]
    if(last)assert.ok(boss.hp>last.hp&&boss.atk>last.atk)
    assert.equal(game.kingFloor(),n)
    const first=game.trial(),stale=game.trial()
    assert.equal(first.frames[0].pair[1].max,boss.hp)
    assert.equal(first.settle().reward,n*100)
    assert.equal(first.settle(),undefined)
    assert.equal(stale.settle().reward,0)
    assert.equal(game.trial(false,n).settle().reward,0)
    assert.equal(game.records.kingBest[n],boss.hp)
    assert.equal(game.records.kingBest[n+1],undefined)
    assert.equal(game.records.kingCleared,n)
    assert.ok(game.records.crowned&&game.trial(true))
    balance+=100*n
    assert.equal(game.fish,balance)
    assert.equal(game.prestige().level,6)
  }
  const copy=createGame(config)
  copy.restore(JSON.parse(JSON.stringify(game.snapshot(100))),100)
  assert.equal(copy.kingFloor(),5)
  assert.equal(copy.trial().settle().reward,0)
  assert.deepEqual(copy.records.kingBest,game.records.kingBest)
  for(const crowned of [true,false]){
    const legacy=createGame(config).snapshot(0)
    delete legacy.records.kingBest
    delete legacy.records.kingCleared
    Object.assign(legacy.records,{crowned,solo:crowned,best:crowned?2950:88})
    const resumed=createGame(config)
    resumed.restore(legacy,0)
    assert.equal(resumed.kingFloor(),crowned?2:1)
    assert.equal(resumed.records.kingBest[1],legacy.records.best)
    assert.equal(resumed.records.solo,crowned)
    assert.equal(resumed.fish,0)
    if(crowned){
      resumed.trial().settle()
      assert.equal(resumed.records.kingBest[2],8)
      assert.equal(resumed.records.kingBest[1],2950)
      assert.equal(resumed.records.kingCleared,1)
    }
  }
}
console.log('五层猫王、旧档加冕、分层最佳伤害与防重领通过')
{
  const game=createGame(config,()=>0)
  const port=game.lands[2]
  assert.equal(game.enemies(port).at(-1).hp,339)
  assert.equal(port.boss.hp,470)
  for(const land of game.lands){
    let prior=game.enemies(land).at(-1)
    for(land.rank=0;land.rank<config.maxRank;land.rank++){
      const next=game.enemies(land,'rank').at(-1)
      assert.ok(next.hp>prior.hp&&next.atk>prior.atk)
      prior=next
    }
    assert.equal(prior.hp,Math.ceil(land.boss.hp*2.75))
    assert.equal(prior.atk,Math.ceil(land.boss.atk*2.75))
  }
  const a=game.spawn(),b=game.spawn()
  b.grade='中级'
  game.cats.push(a,b)
  game.hero.hp=95
  game.hero.atk=29
  game.hero.level=30
  game.fish=game.price()
  game.train()
  assert.deepEqual([a.hp,b.hp],[70,85])
  game.tickEvents(0)
  game.tickEvents(120000)
  const e=game.records.events.items[0]
  assert.equal(e.rewards[0],3+Math.floor(game.price()*.05))
  const old=e.rewards[0]
  game.hero.level++
  assert.equal(e.rewards[0],old)
}
console.log('守军强度、街猫成长下限与奇遇生成时定价通过')

// G91 无尽伤害每次突破固定发奖，突破幅度不影响奖励。
{
  const game=createGame(config)
  game.records.crowned=true
  game.records.kingCleared=4
  assert.equal(game.endlessTrial(),null)
  game.records.kingCleared=5
  const old=JSON.parse(JSON.stringify(game.snapshot(0)))
  delete old.records.endlessBest
  const tower=createGame(config)
  tower.restore(old,0)
  assert.equal(tower.records.endlessBest,0)
  tower.fish=1.23
  tower.hero.atk=6001
  const trial=tower.endlessTrial(),duplicate=tower.endlessTrial()
  assert.equal(tower.records.endlessBest,0)
  assert.equal(trial.frames.length,1)
  assert.equal(trial.frames[0].pair[1].lost,6001)
  assert.equal(trial.settle().reward,100)
  assert.equal(trial.settle(),undefined)
  assert.equal(duplicate.settle().reward,0)
  assert.equal(tower.fish,101.23)
  tower.hero.atk--
  assert.equal(tower.endlessTrial().settle().reward,0)
  assert.equal(tower.records.endlessBest,6001)
  tower.hero.atk+=2
  assert.equal(tower.endlessTrial().settle().reward,100)
  const copy=createGame(config)
  copy.restore(JSON.parse(JSON.stringify(tower.snapshot(1))),1)
  assert.equal(copy.records.endlessBest,6002)
  assert.equal(copy.endlessTrial().settle().reward,0)
  copy.hero.hp=1000000
  const long=copy.endlessTrial()
  assert.equal(long.frames.length,60)
  assert.equal(long.score,6002*60)
  long.settle()
  assert.equal(copy.fish,301.23)
  assert.equal(copy.records.kingCleared,5)
  assert.deepEqual(copy.records.kingBest,{})
  assert.equal(copy.kingFloor(),5)
  assert.equal(copy.trial(false,6),null)
}
console.log('无尽解锁、固定突破奖励、平纪录、读档和 60 拍上限通过')

// G94–95：旧版已领基础图鉴，分区奖励只补差额。每日织衣和兑换分别持久化。
{
  const game=createGame(config,()=>.5)
  const today=new Date(2026,4,1,23,59).getTime(), tomorrow=today+60000
  assert.equal(game.knit(today),false)
  assert.equal(game.exchange(),0)
  assert.equal(game.train(),false)
  assert.equal(game.unlock('punch'),false)
  assert.equal(game.records.fur,0)
  const duel=game.encounter(game.spawn())
  duel(-1,today);duel(1,today)
  assert.equal(game.records.fur,1)
  const group=game.encounter(game.lands[0])
  group(-1,today);group(-1,today)
  assert.equal(game.records.fur,2)
  game.tickEvents(0);game.tickEvents(300000)
  game.playEvent(1,1);game.playEvent(1,1)
  assert.equal(game.records.fur,3)
  game.fish=100
  assert.ok(game.train())
  assert.ok(game.unlock('punch'))
  game.equip('punch')
  assert.equal(game.records.fur,5)
  const trial=game.trial()
  trial.settle();trial.settle()
  game.records.kingCleared=5
  const endless=game.endlessTrial()
  endless.settle();endless.settle()
  assert.equal(game.records.fur,7)
  game.records.fur=2*config.knitting.cost+1
  assert.ok(game.knit(today))
  assert.equal(game.knit(today),false)
  const back=createGame(config)
  back.restore(JSON.parse(JSON.stringify(game.snapshot(today))),today)
  assert.equal(back.knit(today),false)
  assert.ok(back.knit(tomorrow))
  assert.equal(back.records.fur,1)
  const before=back.fish
  assert.equal(back.exchange(),config.knitting.reward)
  assert.equal(back.exchange(),config.knitting.reward)
  assert.equal(back.exchange(),0)
  assert.equal(back.fish,before+2*config.knitting.reward)
  const legacy=JSON.parse(JSON.stringify(city.snapshot(today)))
  for(const key of ['fur','sweaters','knitDay'])delete legacy.records[key]
  legacy.records.collected={album:326}
  const old=createGame(config)
  old.restore(legacy,today)
  assert.equal(old.records.fur,0)
  assert.equal(old.records.sweaters,0)
  assert.equal(old.claimCollection('album'),3*config.collection.album.district)
  assert.equal(old.claimCollection('album'),0)
  const partial=createGame(config)
  const keys=partial.albumDistricts()[0].keys
  assert.equal(new Set(keys).size,13)
  for(const k of keys.slice(1))partial.records.album[k]=true
  assert.equal(partial.claimCollection('album'),12*2+6+10)
  partial.records.album[keys[0]]=true
  assert.equal(partial.claimCollection('album'),2+config.collection.album.district)
  assert.equal(partial.claimCollection('album'),0)
  console.log('分区图鉴、旧档补领、猫毛结算、跨日织衣和兑换通过')
}
