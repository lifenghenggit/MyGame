const config=require("./config")
const {windowMs}=config
const assert = require('node:assert/strict')
const {battle,hit}=require('./rules')
const c=(hp,atk,pass=0)=>({hp,atk,pass})
const f=c(1,1,4), d=c(3,2), m=c(1,1)
assert.equal(battle([f,d,m],[c(11,2)]).result,1)
assert.equal(battle([d,f,m],[c(11,2)]).result,-1)
assert.equal(battle([d,f,m],[c(10,2)]).result,0)
assert.equal(battle([c(100,1)],[c(100,1)]).result,0)
const sweep=battle([c(10,2),m],[m,m,m,m])
assert.deepEqual(sweep.frames.map(t=>t.pair[0].hp),[9,8,7,6])
assert.equal(sweep.result,1)
assert.deepEqual([-1,0,windowMs,windowMs+1,Infinity].map(t=>hit(t,windowMs)),[false,true,true,false,false])
const {createGame,strike}=require('./rules')
const g=createGame(config,()=>.5)
assert.equal(g.squad.length,0)
assert.equal(g.train('health'),false)
const first=g.spawn(),second=g.spawn()
assert.notEqual(first.id,second.id)
assert.equal(first.grade,'普通')
assert.equal(createGame(config,()=>0).spawn().grade,'中级')
const l=g.lands[0]
const fight=()=>battle([...g.squad,g.hero],[...l.guards,l.boss]).result
assert.equal(fight(),-1)
for(const target of [first,l]){
  const settle=g.encounter(target)
  settle(-1)
  assert.equal(settle(1),undefined)
}
assert.equal(g.fish,4)
assert.equal(g.cats.length,0)
for(const cat of [first,second]) g.encounter(cat)(1)
g.squad.push(first)
assert.equal(fight(),1)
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
assert.equal(g.fish,before+1.5)
assert.ok(g.idle(second))
assert.equal(g.train('boost'),false)
assert.equal(g.unlock('king'),false)
const balance=g.fish
assert.ok(g.unlock('punch'))
assert.equal(g.unlock('punch'),false)
assert.equal(g.fish,balance-32)
const foe=c(50,5)
assert.equal(strike(g.hero,foe,0,850).damage,16)
assert.equal(strike(g.hero,foe,0,850).damage,8)
assert.equal(strike(g.hero,foe,851,850).damage,5)

const sim=createGame(config,()=>.5)
for(let i=0;i<11;i++)sim.encounter(sim.spawn())(1,0)
assert.equal(sim.cats.length,10)
sim.cats.splice(0,10)
assert.ok(sim.unlock('guard') && sim.unlock('leech'))
const [home,store,market]=sim.lands
for(const land of sim.lands)sim.encounter(land)(1,0)
const [fat,black,blade]=sim.cats
assert.ok(sim.unlock('life') && sim.unlock('rage') && sim.unlock('chain') && sim.unlock('king'))
assert.equal(sim.unlock('shadow'),false)
assert.ok(sim.assign(home,fat,0))
assert.equal(sim.revenue(home),1.95)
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
assert.equal(sim.count('黑仔'),2)
assert.ok(sim.unlock('shadow'))
sim.collect(100*3600000)
assert.equal(market.fame,20)
assert.equal(store.raid,null)
assert.equal(store.fame,100)
assert.equal(sim.revenue(store),6)
const loaded=createGame(config)
loaded.restore(JSON.parse(JSON.stringify(sim.snapshot())),100*3600000)
assert.equal(loaded.lands[0].worker,loaded.cats[0])
assert.deepEqual(loaded.hero.skills,sim.hero.skills)
assert.equal(loaded.lands[1].rank,5)
assert.equal(loaded.progress(config.skills.find(s=>s[0]==='leech')),10)

assert.equal(battle([fat],[c(100,3)]).frames[2].pair[0].hp,23)
assert.deepEqual(battle([black],[m,m]).frames.map(t=>t.hits[0]),[28,28])
assert.deepEqual(battle([blade],[m,m,m]).frames.map(t=>t.hits[0]),[22,31,40])
assert.ok(sim.unlock("punch"))
const heroFight=battle([m,sim.hero],[c(80,20),m])
const notes=heroFight.frames.flatMap(f=>f.notes).join(' ')
for(const skill of ['重爪','猫王威压','九条命','兄弟撑腰','偷吃鱼干','老大震怒','影袭'])assert.ok(notes.includes(skill),skill)
assert.equal(battle([{...c(20,3),skills:['chain']}],[c(1,8)]).frames[0].pair[0].hp,18)
console.log('v0.4 规则通过')

// 只用五只首批街猫、胜利收益和复战验证完整成长路线。
const run=createGame(config,()=>.5)
for(let i=0;i<5;i++){
  const cat=run.spawn(),me={...run.hero},enemy={...cat}
  while(enemy.hp) strike(me,enemy,0,850)
  run.encounter(cat)(1,0)
  if(i<3)run.squad.push(cat)
}
function learn(){
  for(const [id] of config.skills)run.unlock(id)
}
function challenge(land,action){
  const result=battle([...run.squad,run.hero],run.enemies(land,action)).result
  run.encounter(land,action)(result,0)
  learn()
  return result
}
learn()
let retries=0
for(const land of run.lands){
  for(const action of ['fight','rank','rank','rank','rank','rank']){
    while(challenge(land,action)!==1){
      assert.ok(++retries<100)
      if(run.lands[0].owned)challenge(run.lands[0],'fight')
      while(run.fish>=8)run.train(run.hero.level%2?'attack':'health')
    }
    if(action==='fight'){
      run.squad.shift()
      run.squad.push(run.cats.at(-1))
    }
  }
}
assert.ok(run.lands.every(run.permanent))
assert.equal(run.hero.skills.length,config.skills.length)
console.log('三地永久统治，全技能解锁，重试次数',retries)
