// 每天两次，每次十分钟。模拟每批征服五只、保留首发，按地盘顺序尝试推进。
const config=require('./config')
const {createGame,battle}=require('./rules')
const simulateCapture=process.argv.includes('--capture')
const reportIncome=simulateCapture||process.argv.includes('--income')
function simulate(seed,minutes,totals){
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  let g=createGame(config,rng),now=0
  const marks=[]
  let source='other'
  function collectExtras(){
    if(!reportIncome)return
    source='extras'
    g.tickEvents(now)
    for(const event of [...g.records.events.items]){
      // 模拟全中，计时小游戏在本次采样时刻结束。
      const {hunt,sale}=config.encounters
      const start=now-10000
      const game=g.startEvent(event.id,start)
      if(event.kind==='box')g.playEvent(event.id,0,now)
      if(event.kind==='mouse')g.playEvent(event.id,game.answer,now)
      if(event.kind==='fish')game.targets.forEach(i=>g.playEvent(event.id,i,start+hunt.limit-1))
      if(event.kind==='market'){
        game.targets.forEach((target,i)=>g.playEvent(event.id,i,start+Math.round((i+target/100)*sale.roundMs)))
        g.playEvent(event.id,null,now)
      }
    }
    for(const key of ['album','traits'])g.claimCollection(key)
    source='other'
    for(const t of g.missions())if(!t.claimed&&!g.claimTask(t.id))break
  }
  function recruitBatch(batch,region,join){
    // 仅用于经济敏感性分析。首中级失败的补位留到下次访问，不循环刷取。
    for(const cat of batch){
      const info=g.captureInfo(cat,region)
      const direct=simulateCapture&&info.direct
      const chance=info.rare ? .70 : .85
      const first=!simulateCapture||direct||rng()<chance
      const win=first||rng()<1-(1-chance)**info.saves
      const perfect=simulateCapture&&first&&(direct?info.level===6:rng()<.25)
      g.encounter(cat,perfect?'perfect':'fight')(win?1:-1,now)
      if(g.pending)g.resolve(null,now)
      if(join&&g.squad.length<3&&g.idle(cat))g.squad.push(cat)
    }
  }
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
    if(reportIncome){
      // 在模拟器中记录入账，消费不抵扣各渠道产出。
      let balance=g.fish
      Object.defineProperty(g,'fish',{
        get(){return balance},
        set(v){if(v>balance)totals[source]+=v-balance;balance=v}
      })
      source='work'
    }
    g.claim(process.argv.includes("--double"))
    collectExtras()
    const region=g.unlocked(2)?2:g.unlocked(1)?1:0
    recruitBatch(g.streetBatch(region),region,true)
    for(let t=0;t<=minutes;t++){
      if(t)now+=60000
      source='work'
      g.collect(now)
      collectExtras()
      if(t%5 && t!==minutes)continue
      learn()
      for(const [i,l] of g.lands.entries()){
        const action=!l.owned?'fight':l.raid?'raid':g.permanent(l)?null:'rank'
        if(action){
          const result=battle([...g.squad,g.hero],g.enemies(l,action)).result
          const receipt=g.encounter(l,action)(result,now)
          if(g.pending)g.resolve(null,now)
          if(receipt.firstBatch)recruitBatch(receipt.firstBatch,0,false)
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
for(const minutes of reportIncome?[10]:[5,10,15]){
  const totals={work:0,extras:0,other:0}
  const runs=Array.from({length:50},(_,i)=>simulate(i+1,minutes,totals))
  if(reportIncome)console.log("累计经营、奇遇与收集、其他",totals)
  console.log(minutes*2+' 分钟/日', [0,2,5,8,9].map(i=>{
    const days=runs.map(m=>m[i]||31).sort((a,b)=>a-b)
    return [days[0],days[24],days[49]]
  }),runs.filter(m=>m[9]>=7&&m[9]<=14).length)
}
