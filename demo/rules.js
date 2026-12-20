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
if (typeof module !== 'undefined') module.exports = {battle,hit}
