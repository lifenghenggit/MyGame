// 用同等级的阿橘与普通街猫对比换序。取 v0.9.6 自动模拟首占前三地的中位等级。
// 纸箱巷用常规复战，避开满编必胜的教学。立威测试固定同一队伍，不推断玩家胜率。
const dir=process.argv[2]||__dirname
const {battle,createGame}=require(dir+'/rules')
const cfg=require(dir+'/config')
const levels=[3,19,31]
let changes=0,withCats=0,solo=0,total=0
for(const [i,level] of levels.entries()){
  const g=createGame(cfg)
  const l=g.lands[i]
  l.owned=true
  const equipped=i===0?[]:['punch']
  const hero={...g.hero,level,hp:24+5*(level-1),atk:8+Math.ceil(1.5*(level-1)),
    skills:equipped,equipped,ranks:{punch:1}}
  for(let seed=1;seed<=100;seed++){
    const [a,b,c]=[1,2,3].map(j=>{
      let n=Math.imul(seed*3+j,2654435761)
      const sample=createGame(cfg,()=>((n=Math.imul(n,1664525)+1013904223>>>0)/2**32))
      Object.assign(sample.hero,hero)
      const cat=sample.spawn()
      sample.encounter(cat)(1,0)
      return {...cat,id:j}
    })
    for(let r=0;r<=5;r++){
      l.rank=Math.max(0,r-1)
      const foe=g.enemies(l,r?'rank':'fight')
      const ok=party=>battle([...party,hero],foe).result===1
      const res=[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]].map(ok)
      if(res.some(Boolean)&&!res.every(Boolean))changes++
      if(ok([]))solo++
      if(res[0])withCats++
      total++
    }
  }
}
console.log({total,changes,solo,withCats})
