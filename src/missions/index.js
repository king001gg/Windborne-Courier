// The campaign's mission data: prologue through the summit. Missions reference existing landing
// pads by (town, building) and hidden places by place id; a landmark without a place id uses an
// [x, z] point. No new coordinate system is introduced, and every route reuses the island.

/** A landing pad: town id + building key, resolved against game.town.pads at runtime. */
export const PAD = (town, building) => ({ town, building });

export const CHAPTERS = [
  {
    id: 'prologue', title: '序章 · 云雀港', subtitle: '把第一封信送出去',
    region: 'prologue', missions: ['0-1', '0-2', '0-3'], challenge: null, ready: true,
  },
  {
    id: 'ch1', title: '第一章 · 南岸与长滩', subtitle: '沿着长滩，把邮袋送完',
    region: 'ch1', missions: ['1-1', '1-2'], challenge: 'C1', ready: true,
  },
  {
    id: 'ch2', title: '第二章 · 西岸与峡湾', subtitle: '顺着河与峡湾，把西岸的信送完',
    region: 'ch2', missions: ['2-1', '2-2'], challenge: 'C2', ready: true,
  },
  {
    id: 'ch3', title: '第三章 · 北崖与凯恩威克', subtitle: '北崖、灯塔与崖村',
    region: 'ch3', missions: ['3-1', '3-2'], challenge: 'C3', ready: true,
  },
  {
    id: 'ch4', title: '第四章 · 高地与隐秘之地', subtitle: '高地、隐秘之地与旧物',
    region: 'ch4', missions: ['4-1', '4-2'], challenge: 'C4', ready: true,
  },
  {
    id: 'ch5', title: '第五章 · 山顶终章', subtitle: '最后一单，山顶终章',
    region: 'ch5', missions: ['5-1'], challenge: 'C5', ready: true,
  },
];

export const CHAPTER_BY_ID = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));

export const MISSIONS = {
  '0-1': {
    id: '0-1', chapter: 'prologue', title: '第一单',
    brief: '市政厅在等这封信。别急着赶路，先听听风。',
    start: PAD('larkhaven', 'm_couriers'),
    objectives: [
      { type: 'deliver', dest: PAD('larkhaven', 'm_townhall'), label: '把信送到市政厅' },
    ],
    stars: [
      { type: 'complete', label: '完成送达' },
      { type: 'landingMax', meters: 25, label: '进近 ≤ 25m' },
      { type: 'seeds', count: 3, label: '收集 3 风种' },
    ],
    timeTarget: 120, region: 'prologue',
  },
  '0-2': {
    id: '0-2', chapter: 'prologue', title: '港口环线',
    brief: '港口灯塔有一封，茶楼也有一封。沿着码头飞，别把信掉进海里。',
    start: PAD('larkhaven', 'h_harbourmaster'),
    objectives: [
      { type: 'deliver', dest: PAD('larkhaven', 'h_light'), label: '送到港口灯塔' },
      { type: 'deliver', dest: PAD('larkhaven', 'm_teahouse'), label: '再送到露台茶楼' },
    ],
    stars: [
      { type: 'complete', label: '完成两单' },
      { type: 'timeMax', seconds: 150, label: '2:30 内完成' },
      { type: 'noHardLanding', label: '无硬着陆' },
    ],
    timeTarget: 150, region: 'prologue',
  },
  '0-3': {
    id: '0-3', chapter: 'prologue', title: '屋顶之上',
    brief: '钟楼和茶楼都在等。屋顶之间没有路，只有一条条风。',
    start: PAD('larkhaven', 'c_observatory'),
    objectives: [
      { type: 'deliver', dest: PAD('larkhaven', 'm_belltower'), label: '落到礼拜堂钟楼' },
      { type: 'deliver', dest: PAD('larkhaven', 'm_teahouse'), label: '再落到露台茶楼' },
    ],
    stars: [
      { type: 'complete', label: '完成两单' },
      { type: 'timeMax', seconds: 180, label: '3:00 内完成' },
      { type: 'landingMax', meters: 20, label: '每次进近 ≤ 20m' },
    ],
    timeTarget: 180, region: 'prologue',
  },
  '1-1': {
    id: '1-1', chapter: 'ch1', title: '灯塔之外',
    brief: '长滩上有一艘很久以前的蓝船。去看一眼，再回灯塔把消息带回来。',
    start: PAD('larkhaven', 'h_light'),
    objectives: [
      { type: 'reach', place: 'marigold_wreck', radius: 70, label: '去长滩看看金盏花号残骸' },
      { type: 'deliver', dest: PAD('larkhaven', 'h_light'), label: '回到港口灯塔' },
    ],
    stars: [
      { type: 'complete', label: '完成航线' },
      { type: 'timeMax', seconds: 240, label: '4:00 内完成' },
      { type: 'seeds', count: 6, label: '收集 6 风种' },
    ],
    timeTarget: 240, region: 'ch1',
  },
  '1-2': {
    id: '1-2', chapter: 'ch1', title: '长滩急件',
    brief: '先去看看那艘蓝船，再把两封信送到海关和公会。邮袋不重，路很长。',
    start: PAD('larkhaven', 'h_light'),
    objectives: [
      { type: 'reach', place: 'marigold_wreck', radius: 70, label: '去长滩看看金盏花号残骸' },
      { type: 'deliver', dest: PAD('larkhaven', 'h_customs'), label: '把信送到海关' },
      { type: 'deliver', dest: PAD('larkhaven', 'm_couriers'), label: '把最后一封送到信使公会' },
    ],
    stars: [
      { type: 'complete', label: '完成三站' },
      { type: 'timeMax', seconds: 270, label: '4:30 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 270, region: 'ch1',
  },
  C1: {
    id: 'C1', chapter: 'ch1', title: '南岸环线', challenge: true,
    brief: '港务长塔、海关、茶楼。三座塔，一条环线。风会告诉你哪条线最快。',
    start: PAD('larkhaven', 'h_light'),
    objectives: [
      { type: 'deliver', dest: PAD('larkhaven', 'h_harbourmaster'), label: '落到港务长塔' },
      { type: 'deliver', dest: PAD('larkhaven', 'h_customs'), label: '落到海关' },
      { type: 'deliver', dest: PAD('larkhaven', 'm_teahouse'), label: '落到露台茶楼' },
    ],
    stars: [
      { type: 'complete', label: '完成环线' },
      { type: 'timeMax', seconds: 180, label: '3:00 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 180, region: 'prologue',
  },

  '2-1': {
    id: '2-1', chapter: 'ch2', title: '逆流而上',
    brief: '顺着河飞。告别桥之后就是瀑布，再回白浪磨坊。',
    start: PAD('fields', 'f_beacon'),
    objectives: [
      { type: 'reach', place: 'farewell_bridge', radius: 60, label: '飞过告别桥' },
      { type: 'reach', at: [-188.12, -470.15], radius: 55, label: '穿越瀑布' },
      { type: 'deliver', dest: PAD('fields', 'f_windmill'), label: '把信送到白浪磨坊' },
    ],
    stars: [
      { type: 'complete', label: '完成航线' },
      { type: 'timeMax', seconds: 300, label: '5:00 内完成' },
      { type: 'noHardLanding', label: '无硬着陆' },
    ],
    timeTarget: 300, region: 'ch2',
  },
  '2-2': {
    id: '2-2', chapter: 'ch2', title: '西碗谷的时钟',
    brief: '西碗谷的蒲公英比骑手还高。低一点飞，别把时钟撞停。',
    start: PAD('fields', 'f_beacon'),
    objectives: [
      { type: 'reach', place: 'clock_meadow', radius: 60, label: '去时钟草甸' },
      { type: 'deliver', dest: PAD('fields', 'f_windmill'), label: '把信送到白浪磨坊' },
    ],
    stars: [
      { type: 'complete', label: '完成送达' },
      { type: 'timeMax', seconds: 240, label: '4:00 内完成' },
      { type: 'seeds', count: 8, label: '收集 8 风种' },
    ],
    timeTarget: 240, region: 'ch2',
  },
  C2: {
    id: 'C2', chapter: 'ch2', title: '峡湾穿行', challenge: true,
    brief: '告别桥、瀑布、峡湾。顺着水走，最后回到哈罗信标。',
    start: PAD('fields', 'f_windmill'),
    objectives: [
      { type: 'reach', place: 'farewell_bridge', radius: 60, label: '飞过告别桥' },
      { type: 'reach', at: [-188.12, -470.15], radius: 55, label: '穿越瀑布' },
      { type: 'reach', at: [-235, -520], radius: 80, label: '进入峡湾' },
      { type: 'deliver', dest: PAD('fields', 'f_beacon'), label: '回到哈罗信标' },
    ],
    stars: [
      { type: 'complete', label: '完成穿行' },
      { type: 'timeMax', seconds: 300, label: '5:00 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 300, region: 'ch2',
  },

  '3-1': {
    id: '3-1', chapter: 'ch3', title: '无舟桅杆',
    brief: '北崖的尽头有一根没有船的桅杆，再过去是姊妹岩。替我把话带到，再回来。',
    start: PAD('cairnwick', 'v_signal'),
    objectives: [
      { type: 'reach', place: 'shipless_mast', radius: 70, label: '去灯笼岬看看无舟桅杆' },
      { type: 'reach', place: 'blossom_sister', radius: 70, label: '飞到姊妹岩' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_signal'), label: '回到信号塔' },
    ],
    stars: [
      { type: 'complete', label: '完成往返' },
      { type: 'timeMax', seconds: 360, label: '6:00 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 360, region: 'ch3',
  },
  '3-2': {
    id: '3-2', chapter: 'ch3', title: '崖村五塔',
    brief: '信号塔、瞭望台、风泵、旅店、气象屋。五座塔，一条线。',
    start: PAD('cairnwick', 'v_weather'),
    objectives: [
      { type: 'deliver', dest: PAD('cairnwick', 'v_signal'), label: '落到信号塔' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_lookout'), label: '落到观鲸人瞭望台' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_windpump'), label: '落到风泵' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_inn'), label: '落到最后一盏灯' },
    ],
    stars: [
      { type: 'complete', label: '完成五塔' },
      { type: 'timeMax', seconds: 300, label: '5:00 内完成' },
      { type: 'landingMax', meters: 20, label: '每次进近 ≤ 20m' },
    ],
    timeTarget: 300, region: 'ch3',
  },
  C3: {
    id: 'C3', chapter: 'ch3', title: '北崖环线', challenge: true,
    brief: '沿着北崖飞，看一眼无舟桅杆，再落到瞭望台和风泵。',
    start: PAD('cairnwick', 'v_signal'),
    objectives: [
      { type: 'reach', place: 'shipless_mast', radius: 70, label: '飞过无舟桅杆' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_lookout'), label: '落到观鲸人瞭望台' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_windpump'), label: '落到风泵' },
    ],
    stars: [
      { type: 'complete', label: '完成环线' },
      { type: 'timeMax', seconds: 240, label: '4:00 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 240, region: 'ch3',
  },

  '4-1': {
    id: '4-1', chapter: 'ch4', title: '千愿松',
    brief: '星落之后，去山肩看看那棵松树。它的铃铛没有舌。',
    start: PAD('fields', 'f_beacon'),
    objectives: [
      { type: 'reach', place: 'starfall', radius: 70, label: '去星落' },
      { type: 'reach', place: 'wish_pine', radius: 60, label: '去千愿松' },
      { type: 'deliver', dest: PAD('fields', 'f_stilt_b'), label: '把信送到鹭栖台' },
    ],
    stars: [
      { type: 'complete', label: '完成航线' },
      { type: 'timeMax', seconds: 330, label: '5:30 内完成' },
      { type: 'seeds', count: 10, label: '收集 10 风种' },
    ],
    timeTarget: 330, region: 'ch4',
  },
  '4-2': {
    id: '4-2', chapter: 'ch4', title: '壶潭与海螺园',
    brief: '三处隐秘之地，三件旧物。顺序随你，最后回白浪磨坊。',
    start: PAD('fields', 'f_windmill'),
    objectives: [
      { type: 'reach', place: 'kettle_pools', radius: 60, label: '去壶潭' },
      { type: 'reach', place: 'conch_garden', radius: 70, label: '去海螺园' },
      { type: 'reach', place: 'lantern_roots', radius: 60, label: '去灯笼根' },
      { type: 'deliver', dest: PAD('fields', 'f_windmill'), label: '回到白浪磨坊' },
    ],
    stars: [
      { type: 'complete', label: '完成三处巡礼' },
      { type: 'timeMax', seconds: 360, label: '6:00 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 360, region: 'ch4',
  },
  C4: {
    id: 'C4', chapter: 'ch4', title: '隐秘之地巡礼', challenge: true,
    brief: '壶潭、海螺园、灯笼根、千愿松。四粒种子，一条环线。',
    start: PAD('fields', 'f_windmill'),
    objectives: [
      { type: 'reach', place: 'kettle_pools', radius: 60, label: '去壶潭' },
      { type: 'reach', place: 'conch_garden', radius: 70, label: '去海螺园' },
      { type: 'reach', place: 'lantern_roots', radius: 60, label: '去灯笼根' },
      { type: 'reach', place: 'wish_pine', radius: 60, label: '去千愿松' },
      { type: 'deliver', dest: PAD('fields', 'f_windmill'), label: '回到白浪磨坊' },
    ],
    stars: [
      { type: 'complete', label: '完成巡礼' },
      { type: 'timeMax', seconds: 480, label: '8:00 内完成' },
      { type: 'noRest', label: '不中途降落' },
    ],
    timeTarget: 480, region: 'ch4',
  },

  '5-1': {
    id: '5-1', chapter: 'ch5', title: '最后一单',
    brief: '市政厅、凯恩威克的信号塔，然后去鹪鹩冠。最后一封信要送到山顶。',
    start: PAD('larkhaven', 'm_couriers'),
    objectives: [
      { type: 'deliver', dest: PAD('larkhaven', 'm_townhall'), label: '把信送到市政厅' },
      { type: 'deliver', dest: PAD('cairnwick', 'v_signal'), label: '把信送到凯恩威克信号塔' },
      { type: 'deliver', dest: PAD('fields', 'summit'), label: '把最后一封送到鹪鹩冠' },
    ],
    stars: [
      { type: 'complete', label: '三单送达' },
      { type: 'timeMax', seconds: 480, label: '8:00 内完成' },
      { type: 'finalLandingMax', meters: 18, label: '终点进近 ≤ 18m' },
    ],
    timeTarget: 480, region: 'ch5',
  },
  C5: {
    id: 'C5', chapter: 'ch5', title: '全岛航线', challenge: true,
    brief: '从金盏花号到千愿松，把整座岛再看一遍。最后落在鹪鹩冠。',
    start: PAD('larkhaven', 'm_couriers'),
    objectives: [
      { type: 'reach', place: 'marigold_wreck', radius: 70, label: '飞过长滩' },
      { type: 'reach', place: 'clock_meadow', radius: 60, label: '飞过时钟草甸' },
      { type: 'reach', place: 'shipless_mast', radius: 70, label: '飞过无舟桅杆' },
      { type: 'reach', place: 'starfall', radius: 70, label: '飞过星落' },
      { type: 'reach', place: 'wish_pine', radius: 60, label: '飞过千愿松' },
      { type: 'deliver', dest: PAD('fields', 'summit'), label: '落在鹪鹩冠' },
    ],
    stars: [
      { type: 'complete', label: '完成全岛航线' },
      { type: 'timeMax', seconds: 600, label: '10:00 内完成' },
      { type: 'finalLandingMax', meters: 18, label: '终点进近 ≤ 18m' },
    ],
    timeTarget: 600, region: 'ch5',
  },
};

/** Coarse regions, as circles. Chapters add their own circles to the unlocked union. */
export const REGIONS = {
  // Larkhaven town and harbour.
  prologue: [
    { x: -70, z: 1057, r: 340 },
  ],
  // The south-west coast, out to the Marigold on Longstrand.
  ch1: [
    { x: -420, z: 930, r: 340 },
    { x: -820, z: 790, r: 350 },
    { x: -1180, z: 640, r: 350 },
    { x: -1478, z: 460, r: 410 },
  ],
  // The west coast, the fjord and the central farm belt.
  ch2: [
    { x: -300, z: 700, r: 420 },
    { x: -520, z: 300, r: 430 },
    { x: -800, z: -50, r: 470 },
    { x: -1250, z: -300, r: 500 },
    { x: -1850, z: -250, r: 520 },
    { x: -304, z: 241, r: 560 },
    { x: -176, z: -460, r: 450 },     // the Farewell Bridge, waterfall and fjord mouth
    { x: -600, z: -600, r: 450 },     // the river valley down to the beacon
    { x: -818, z: -792, r: 450 },     // Harrow Beacon and its farmland
  ],
  // The north cliffs and Cairnwick.
  ch3: [
    { x: 0, z: 400, r: 500 },
    { x: -300, z: -300, r: 550 },
    { x: 176, z: -1181, r: 540 },
    { x: -700, z: -1200, r: 560 },
    { x: -1466, z: -1090, r: 560 },
    { x: -955, z: -1463, r: 540 },
    { x: 800, z: -1200, r: 540 },
    { x: 1322, z: -1048, r: 540 },
  ],
  // The eastern highlands and hidden places.
  ch4: [
    { x: 500, z: 200, r: 550 },
    { x: 704, z: 50, r: 520 },
    { x: 1489, z: -113, r: 520 },
    { x: 1322, z: -1048, r: 520 },
    { x: 900, z: 700, r: 550 },
    { x: 703, z: 1247, r: 520 },
    { x: 562, z: 1699, r: 520 },
    { x: 1479, z: 800, r: 520 },
  ],
  // The finale opens the whole island.
  ch5: [{ x: 500, z: 300, r: 2300 }],
};

/** All the region circles unlocked by a set of chapter ids. */
export function regionCircles(unlocked) {
  const out = [];
  for (const id of unlocked) for (const c of REGIONS[id] || []) out.push(c);
  return out;
}
