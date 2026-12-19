// 7 D-2 Pedometric Adventure Zones (pure ES module)

export const ZONES = [
  {
    id: 0,
    nameZh: '數位草原',
    nameEn: 'Digital Plains',
    stepsRequired: 500,
    accentColor: 0x4ade80,
    wildPool: ['pyrorex', 'glacipup'],
    bossId: 'blazereign',
    enemyScale: 0.72,
  },
  {
    id: 1,
    nameZh: '珊瑚海岸',
    nameEn: 'Coral Coast',
    stepsRequired: 1000,
    accentColor: 0x22d3ee,
    wildPool: ['aquafin', 'sparkcub'],
    bossId: 'tidalshell',
    enemyScale: 0.85,
  },
  {
    id: 2,
    nameZh: '熔岩火山',
    nameEn: 'Magma Volcano',
    stepsRequired: 1800,
    accentColor: 0xff6b2b,
    wildPool: ['blazereign', 'darktyran'],
    bossId: 'skullwyrm',
    enemyScale: 0.94,
  },
  {
    id: 3,
    nameZh: '極凍雪峰',
    nameEn: 'Frost Peak',
    stepsRequired: 2500,
    accentColor: 0x7dd3fc,
    wildPool: ['cryowolf', 'tidalshell'],
    bossId: 'werefrost',
    enemyScale: 1.0,
  },
  {
    id: 4,
    nameZh: '機械遺址',
    nameEn: 'Gear Ruins',
    stepsRequired: 3500,
    accentColor: 0xfbbf24,
    wildPool: ['metalrex', 'kinggoo'],
    bossId: 'metalrex',
    enemyScale: 1.08,
  },
  {
    id: 5,
    nameZh: '暗黑深淵',
    nameEn: 'Dark Abyss',
    stepsRequired: 5000,
    accentColor: 0xc084fc,
    wildPool: ['skullwyrm', 'werefrost'],
    bossId: 'warblazemon',
    enemyScale: 1.15,
  },
  {
    id: 6,
    nameZh: '終極聖殿',
    nameEn: 'Apex Sanctum',
    stepsRequired: 7000,
    accentColor: 0xfde047,
    wildPool: ['warblazemon', 'metalfrost'],
    bossId: 'aegisknight',
    enemyScale: 1.24,
  },
];

export function getZone(index) {
  const clamped = Math.max(0, Math.min(ZONES.length - 1, index || 0));
  return ZONES[clamped];
}
