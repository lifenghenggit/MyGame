const assert = require('node:assert/strict')
const {battle,hit}=require('./rules')
const {cats,levels,upgrade,windowMs}=require('./config')
const c=(hp,atk,pass=0)=>({hp,atk,pass})
const f=c(1,1,4), d=c(3,2), m=c(1,1)
assert.equal(battle([f,d,m],[c(11,2)]).result,1)
assert.equal(battle([d,f,m],[c(11,2)]).result,-1)
assert.equal(battle([d,f,m],[c(10,2)]).result,0)
assert.equal(battle([c(100,1)],[c(100,1)]).result,0)
const sweep=battle([c(10,2),m],[m,m,m,m])
assert.deepEqual(sweep.frames.map(t=>t.pair[0].hp),[9,8,7,6])
assert.equal(sweep.result,1)
assert.deepEqual([-1,0,600,601,Infinity].map(t=>hit(t,windowMs)),[false,true,true,false,false])
for(const [level,boost,result] of [['门口',false,-1],['小巷',false,1],['门口',true,1],['街头',true,1]]){
  const team=[cats.花姐,cats.黑仔,cats.刀哥,boost?upgrade:cats.阿橘]
  assert.equal(battle(team,levels[level].map(n=>cats[n])).result,result)
}
console.log('规则测试通过')
