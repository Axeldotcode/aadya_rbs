const p = (x, y, w, h = 22, type = 'solid', extra = {}) => ({ x, y, w, h, depth: 1200, type, ...extra });
const e = (x, y, type = 'ground', extra = {}) => ({ x, y, type, ...extra });
const c = (x, y) => ({ x, y, taken: false });

export const LEVELS = [
  {
    name: 'Neon Beginning', subtitle: 'A gentle first run', width: 3000, start: [70, 510], finish: 2820,
    platforms: [p(0,560,520,45),p(600,520,230),p(930,480,220),p(1240,530,300),p(1610,470,220),p(1930,520,260),p(2280,470,190),p(2550,540,450),p(850,570,70,20,'fall'),p(1750,570,85,18,'disappear'),p(1060,390,110,18,'moving',{axis:'y',range:65,speed:1.2})],
    hazards: [{x:520,y:550,w:80,h:20,type:'spikes'},{x:1540,y:520,w:70,h:40,type:'spikes'}],
    enemies: [e(350,520,'ground'),e(1350,490,'ground',{speed:78}),e(2170,480,'flyer')],
    coins: [c(690,470),c(1010,420),c(1430,450),c(1850,420),c(2410,420)],
    pads: [{x:810,y:495,w:34,h:25,type:'jump'},{x:1910,y:495,w:30,h:25,type:'bounce'}],
    checkpoints: [{x:1510,y:450}], secrets: [{x:1780,y:340,w:120,h:110}],
  },
  {
    name: 'Sky Attack', subtitle: 'Watch the skies', width: 3500, start: [60,500], finish: 3310,
    platforms: [p(0,550,400,40),p(490,510,170),p(740,450,170),p(1000,500,180),p(1270,420,190),p(1560,490,180),p(1830,430,190),p(2110,510,190),p(2400,440,170),p(2660,500,240),p(2980,440,200),p(3240,530,260),p(680,570,55,18,'disappear'),p(1180,560,50,18,'fall'),p(1510,350,120,18,'moving',{axis:'x',range:75,speed:1.7}),p(2240,350,110,18,'moving',{axis:'y',range:70,speed:1.5}),p(2870,350,130,18,'moving',{axis:'x',range:85,speed:1.9})],
    hazards: [{x:400,y:540,w:90,h:22,type:'spikes'},{x:910,y:495,w:90,h:22,type:'spikes'},{x:1760,y:420,w:70,h:20,type:'spikes'}],
    enemies: [e(830,410,'flyer'),e(1390,380,'flyer',{multi:true}),e(1940,390,'flyer'),e(2520,390,'flyer',{multi:true}),e(3060,390,'ground',{speed:105})],
    coins: [c(550,460),c(1070,440),c(1630,430),c(2170,450),c(2730,430),c(3160,375)],
    pads: [{x:1160,y:475,w:32,h:25,type:'jump'},{x:2350,y:415,w:32,h:25,type:'bounce'}],
    checkpoints: [{x:1800,y:370}], secrets: [{x:2750,y:280,w:130,h:100}],
  },
  {
    name: 'Lava Rush', subtitle: 'Keep moving, choose when', width: 3800, start: [55,500], finish: 3630,
    platforms: [p(0,550,320,40),p(430,500,170),p(700,450,150),p(960,510,180),p(1260,440,150),p(1510,490,175),p(1790,420,160),p(2050,490,170),p(2320,430,150),p(2570,500,180),p(2860,430,170),p(3130,490,170),p(3410,450,390),p(605,565,70,15,'fall'),p(1150,560,55,15,'disappear'),p(1690,350,85,18,'moving',{axis:'y',range:58,speed:2}),p(2240,330,100,18,'moving',{axis:'x',range:65,speed:2.2}),p(2770,330,85,18,'moving',{axis:'y',range:60,speed:2.3})],
    hazards: [{x:320,y:535,w:110,h:35,type:'lava'},{x:850,y:435,w:110,h:30,type:'spikes'},{x:1140,y:535,w:120,h:35,type:'lava'},{x:1660,y:475,w:120,h:25,type:'spikes'},{x:1970,y:475,w:80,h:35,type:'lava'},{x:2470,y:415,w:100,h:25,type:'spikes'},{x:2750,y:480,w:110,h:30,type:'lava'},{x:3300,y:470,w:110,h:35,type:'lava'}],
    enemies: [e(530,460,'ground'),e(1360,400,'flyer',{multi:true}),e(2150,450,'ground',{speed:110}),e(2940,390,'flyer')],
    coins: [c(500,445),c(1020,455),c(1580,430),c(2370,380),c(3000,380),c(3500,395)],
    pads: [{x:280,y:515,w:30,h:25,type:'jump'},{x:1500,y:455,w:32,h:25,type:'bounce'},{x:3100,y:455,w:30,h:25,type:'jump'}],
    checkpoints: [{x:1840,y:365}], secrets: [{x:3010,y:275,w:115,h:100}],
  },
  {
    name: 'Cyber Chaos', subtitle: 'No room for hesitation', width: 4200, start: [60,500], finish: 4030,
    platforms: [p(0,550,330,38),p(440,500,130),p(660,430,140),p(900,490,150),p(1150,400,140),p(1390,470,140),p(1620,390,150),p(1870,480,135),p(2100,400,140),p(2340,470,140),p(2580,380,145),p(2820,480,150),p(3070,400,140),p(3310,465,145),p(3550,390,150),p(3810,500,390),p(620,560,42,16,'fall'),p(1050,545,45,16,'disappear'),p(1530,320,90,17,'moving',{axis:'x',range:90,speed:2.5}),p(2000,310,88,17,'moving',{axis:'y',range:85,speed:2.4}),p(2500,300,90,17,'moving',{axis:'x',range:90,speed:2.8}),p(3000,300,85,17,'moving',{axis:'y',range:80,speed:2.7}),p(3500,300,90,17,'moving',{axis:'x',range:80,speed:2.9})],
    hazards: [{x:330,y:535,w:110,h:25,type:'spikes'},{x:800,y:470,w:100,h:25,type:'spikes'},{x:1050,y:535,w:100,h:30,type:'lava'},{x:1750,y:465,w:120,h:25,type:'spikes'},{x:2260,y:455,w:80,h:25,type:'spikes'},{x:2740,y:465,w:80,h:30,type:'lava'},{x:3220,y:445,w:90,h:25,type:'spikes'},{x:3700,y:480,w:110,h:30,type:'lava'}],
    enemies: [e(490,460,'ground',{speed:112}),e(720,370,'flyer',{multi:true}),e(1220,340,'ground'),e(1680,330,'flyer'),e(2150,340,'ground',{speed:125}),e(2620,320,'flyer',{multi:true}),e(3120,340,'ground',{speed:130}),e(3600,330,'flyer',{multi:true})],
    coins: [c(470,445),c(700,370),c(1200,340),c(1640,330),c(2130,340),c(2600,320),c(3090,340),c(3580,330)],
    pads: [{x:405,y:475,w:28,h:24,type:'jump'},{x:1830,y:455,w:30,h:24,type:'bounce'},{x:3260,y:440,w:28,h:24,type:'jump'}],
    checkpoints: [{x:2060,y:360},{x:3290,y:425}], secrets: [{x:3330,y:265,w:125,h:95}],
  },
  {
    name: 'Final Challenge', subtitle: 'One last run', width: 4800, start: [55,500], finish: 4640,
    platforms: [p(0,550,300,38),p(410,500,125),p(620,425,120),p(840,490,125),p(1060,405,120),p(1280,475,125),p(1500,390,120),p(1720,470,130),p(1950,385,120),p(2170,480,125),p(2400,390,120),p(2620,470,125),p(2850,380,125),p(3080,480,120),p(3300,390,125),p(3540,480,130),p(3780,400,125),p(4020,475,120),p(4250,390,130),p(4490,510,310),p(570,545,42,15,'fall'),p(990,540,40,15,'disappear'),p(1430,315,80,16,'moving',{axis:'x',range:80,speed:3}),p(1880,295,75,16,'moving',{axis:'y',range:80,speed:3}),p(2330,300,80,16,'moving',{axis:'x',range:85,speed:3.2}),p(2780,285,75,16,'moving',{axis:'y',range:85,speed:3.1}),p(3230,290,80,16,'moving',{axis:'x',range:85,speed:3.3}),p(3690,300,75,16,'moving',{axis:'y',range:85,speed:3.2}),p(4150,290,85,16,'moving',{axis:'x',range:90,speed:3.4})],
    hazards: [{x:300,y:535,w:110,h:25,type:'lava'},{x:740,y:465,w:100,h:24,type:'spikes'},{x:965,y:525,w:95,h:35,type:'lava'},{x:1390,y:450,w:110,h:25,type:'spikes'},{x:1630,y:455,w:90,h:35,type:'lava'},{x:2070,y:460,w:100,h:25,type:'spikes'},{x:2520,y:445,w:100,h:25,type:'spikes'},{x:2990,y:450,w:90,h:35,type:'lava'},{x:3430,y:450,w:110,h:24,type:'spikes'},{x:3930,y:450,w:90,h:35,type:'lava'},{x:4370,y:455,w:120,h:25,type:'spikes'}],
    enemies: [e(455,460,'ground',{speed:130}),e(685,350,'flyer',{multi:true}),e(1110,330,'ground',{speed:120}),e(1550,330,'flyer',{multi:true}),e(1990,325,'ground',{speed:140}),e(2440,320,'flyer',{multi:true}),e(2890,310,'ground',{speed:135}),e(3340,320,'flyer',{multi:true}),e(3830,330,'ground',{speed:140}),e(4220,245,'boss',{multi:true})],
    coins: [c(460,445),c(675,350),c(1110,330),c(1550,330),c(1990,325),c(2440,320),c(2890,310),c(3340,320),c(3830,330),c(4300,250)],
    pads: [{x:380,y:475,w:28,h:24,type:'jump'},{x:1700,y:445,w:30,h:24,type:'bounce'},{x:3520,y:455,w:28,h:24,type:'jump'}],
    checkpoints: [{x:1950,y:340},{x:3310,y:345}], secrets: [{x:3780,y:280,w:110,h:90}],
  }
];
