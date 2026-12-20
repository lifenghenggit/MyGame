const config = {
  hero: {name:'阿橘', hp:24, atk:8, color:'#ffab54'},
  breeds: [
    ['小白','#fff9e8'],['狸花','#bf9472'],['奶牛','#f4f1e7'],
    ['灰仔','#a9bacc'],['三花','#f6b17b']
  ],
  // 地盘、头领、生命、攻击、守卫数、每十秒收入
  streets: [
    ['纸箱巷','肥彪',26,6,1,1],
    ['便利店','黑仔',45,11,2,2],
    ['海鲜街','刀哥',95,22,3,4]
  ],
  prices: {attack:8, health:8, boost:32},
  cap:10, cycle:72*3600000, adMs:3000, modes:["反应出爪","时机对拳","鱼干拔河","猫猫猜拳"],
  rare:0.12, windowMs:850, refreshMs:10*60*1000, incomeMs:10000
}
if(typeof module!=='undefined') module.exports=config
