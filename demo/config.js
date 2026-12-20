const config = {
  cats: {
    花姐: {hp:5, atk:2, pass:5},
    黑仔: {hp:6, atk:2, burst:5},
    刀哥: {hp:9, atk:3},
    阿橘: {hp:10, atk:4},
    小白: {hp:8, atk:4, burst:4},
    肥彪: {hp:22, atk:6, pass:4},
    路猫: {hp:4, atk:2},
    守卫: {hp:12, atk:4}
  },
  levels: {
    门口: ['守卫','守卫','守卫','守卫'],
    小巷: ['路猫','路猫','路猫','小白'],
    街头: ['守卫','守卫','守卫','肥彪']
  },
  upgrade: {hp:36, atk:13},
  windowMs: 600
}
if (typeof module !== 'undefined') module.exports = config
