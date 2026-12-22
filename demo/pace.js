// 每天两次，每次十分钟。模拟每批征服五只、保留首发，按地盘顺序尝试推进。
const config=require('./config')
const {createGame,battle}=require('./rules')
function simulate(seed,minutes){
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  let g=createGame(config,rng),now=0
  const marks=[]
  function learn(){
    for(const [id] of config.skills)while(g.unlock(id)){}
    for(const id of Object.keys(config.awaken))g.awaken(id)
    for(const id of [...g.hero.equipped])g.remove(id)
    const plan=process.argv.includes('--defense')?['life','wall','king','punch','leech','rage','guard']:['punch','life','king','leech','rage','wind','guard']
    for(const id of plan)g.equip(id)
    while(g.fish>=g.price())g.train()
    if(process.argv.includes("--auto"))g.formTeam()
  }
  for(let day=1;day<=30;day++)for(let session=0;session<2;session++){
    const data=JSON.parse(JSON.stringify(g.snapshot(now)))
    now+=43200000-minutes*60000
    g=createGame(config,rng)
    g.restore(data,now)
    g.claim(process.argv.includes("--double"))
    const batch=g.streetBatch(g.unlocked(2)?2:g.unlocked(1)?1:0)
    for(const cat of batch){
      g.encounter(cat)(1,now)
      if(g.pending)g.resolve(null,now)
      if(g.squad.length<3 && g.idle(cat))g.squad.push(cat)
    }
    for(let t=0;t<=minutes;t++){
      if(t)now+=60000
      g.collect(now)
      if(t%5 && t!==minutes)continue
      learn()
      for(const [i,l] of g.lands.entries()){
        const action=!l.owned?'fight':l.raid?'raid':g.permanent(l)?null:'rank'
        if(action){
          const result=battle([...g.squad,g.hero],g.enemies(l,action)).result
          const receipt=g.encounter(l,action)(result,now)
          for(const newcomer of receipt.firstBatch||[]){
            g.encounter(newcomer)(1,now)
            if(g.pending)g.resolve(null,now)
          }
          if(g.pending)g.resolve(null,now)
          if(!l.owned)break
          marks[i]??=day
          learn()
        }
        if(!l.worker)g.assign(l,g.cats.find(g.idle),now)
      }
      if(g.trial().result===1){marks[9]=day;return marks}
    }
  }
  return marks
}
for(const minutes of [5,10,15]){
  const runs=Array.from({length:50},(_,i)=>simulate(i+1,minutes))
  console.log(minutes*2+' 分钟/日', [0,2,5,8,9].map(i=>{
    const days=runs.map(m=>m[i]||31).sort((a,b)=>a-b)
    return [days[0],days[24],days[49]]
  }),runs.filter(m=>m[9]>=7&&m[9]<=14).length)
}
