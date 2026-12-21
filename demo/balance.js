// 对比不同版本时每只猫使用独立种子，避免天赋抽取影响下一只猫的属性。
const dir = process.argv[2] || __dirname
const {battle,createGame} = require(dir+'/rules')
const cfg = require(dir+'/config')
let changes=0, withCats=0, solo=0, total=0
for(let seed=1;seed<=100;seed++){
  const g=createGame(cfg)
  const [a,b,c]=[1,2,3].map(i=>{
    let n=Math.imul(seed*3+i,2654435761)
    return createGame(cfg,()=>((n=Math.imul(n,1664525)+1013904223>>>0)/2**32)).spawn()
  })
  for(const [i,l] of g.lands.slice(0,3).entries())for(let r=0;r<=5;r++){
    l.owned=true; l.rank=r-1
    const foe=g.enemies(l,r?'rank':'fight')
    const hero={...g.hero,hp:[24,54,94][i],atk:[8,17,29][i],
      skills:[[],['life','punch'],['life','punch','king','guard']][i]}
    const ok=party=>battle([...party,hero],foe).result===1
    const res=[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]].map(ok)
    if(res.some(Boolean)&&!res.every(Boolean))changes++
    if(ok([]))solo++
    if(res[0])withCats++
    total++
  }
}
console.log({total,changes,solo,withCats})
