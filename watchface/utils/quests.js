// Digital Monster COLOR (DMC) Ver.1 & Ver.2 Quest Mode (8 Areas each: Area 1-7 + Area F)
// Exact round attributes, powers, bosses, and unlockable dynamic color backgrounds

export const BACKGROUNDS = {
  grasslands: { id: 'grasslands', nameZh: '草原 Ver.1',    unlockDesc: 'Ver.1 預設（日/昏/夜）', timeBased: true },
  desert:     { id: 'desert',     nameZh: '沙漠 Ver.2',    unlockDesc: 'Ver.2 預設（日/昏/夜）', timeBased: true },
  office:     { id: 'office',     nameZh: '廢棄房間',       unlockDesc: '預設背景（無須解鎖）', timeBased: false },
  d1:         { id: 'd1',         nameZh: 'D-1 競技場',    unlockDesc: '模擬對戰 10 勝解鎖', timeBased: false },
  d1_gold:    { id: 'd1_gold',    nameZh: 'D-1 金色冠軍',  unlockDesc: '模擬對戰 100 勝解鎖', timeBased: false },
  grid:       { id: 'grid',       nameZh: '網路空間',       unlockDesc: '關卡 Area 1 通關解鎖', timeBased: false },
  logo_v1:    { id: 'logo_v1',    nameZh: 'LOGO ver.1',    unlockDesc: 'V1 Area 4 通關解鎖', timeBased: false },
  logo_v2:    { id: 'logo_v2',    nameZh: 'LOGO ver.2',    unlockDesc: 'V2 Area 4 通關解鎖', timeBased: false },
  box_art_v1: { id: 'box_art_v1', nameZh: 'Ver.1 包裝背景', unlockDesc: 'V1 全通關（日/昏/夜）', timeBased: true },
  box_art_v2: { id: 'box_art_v2', nameZh: 'Ver.2 包裝背景', unlockDesc: 'V2 全通關（日/昏/夜）', timeBased: true },
  anniv_25:   { id: 'anniv_25',   nameZh: '25 週年紀念',    unlockDesc: '育成真熊仔獸/外星獸解鎖', timeBased: false },
};

export const BG_ORDER = [
  'grasslands',
  'desert',
  'office',
  'd1',
  'd1_gold',
  'grid',
  'logo_v1',
  'logo_v2',
  'box_art_v1',
  'box_art_v2',
  'anniv_25',
];

// DMC Ver.1 — 8 Areas (exact power & attribute sequence from official Quest sheet)
export const QUEST_AREAS_V1 = [
  {
    area: 1, label: 'Area 1', nameZh: '檔案島邊境', unlockBg: 'grid',
    rounds: [
      { enemyId: 'betamon',   attr: 'Vi', power: 15 },
      { enemyId: 'agumon',    attr: 'Va', power: 19 },
      { enemyId: 'tyranomon', attr: 'Da', power: 23, isBoss: true },
    ],
  },
  {
    area: 2, label: 'Area 2', nameZh: '荒野峽谷', unlockBg: null,
    rounds: [
      { enemyId: 'numemon', attr: 'Vi', power: 19 },
      { enemyId: 'meramon', attr: 'Da', power: 23 },
      { enemyId: 'devimon', attr: 'Vi', power: 28, isBoss: true },
    ],
  },
  {
    area: 3, label: 'Area 3', nameZh: '熔岩高地', unlockBg: null,
    rounds: [
      { enemyId: 'seadramon', attr: 'Da', power: 38 },
      { enemyId: 'airdramon', attr: 'Va', power: 37 },
      { enemyId: 'greymon',   attr: 'Va', power: 45, isBoss: true },
    ],
  },
  {
    area: 4, label: 'Area 4', nameZh: '暴龍競技場', unlockBg: 'logo_v1',
    rounds: [
      { enemyId: 'tyranomon', attr: 'Da', power: 45 },
      { enemyId: 'meramon',   attr: 'Da', power: 55 },
      { enemyId: 'devimon',   attr: 'Vi', power: 65 },
      { enemyId: 'mamemon',   attr: 'Da', power: 80, isBoss: true },
    ],
  },
  {
    area: 5, label: 'Area 5', nameZh: '鋼鐵要塞', unlockBg: null,
    rounds: [
      { enemyId: 'greymon',         attr: 'Va', power: 55 },
      { enemyId: 'seadramon',       attr: 'Da', power: 70 },
      { enemyId: 'monzaemon',       attr: 'Va', power: 85 },
      { enemyId: 'metalgreymon_vi', attr: 'Vi', power: 105, isBoss: true },
    ],
  },
  {
    area: 6, label: 'Area 6', nameZh: '番長領域', unlockBg: null,
    rounds: [
      { enemyId: 'tyranomon',     attr: 'Da', power: 65 },
      { enemyId: 'mamemon',       attr: 'Da', power: 85 },
      { enemyId: 'monzaemon',     attr: 'Va', power: 95 },
      { enemyId: 'banchomamemon', attr: 'Da', power: 120, isBoss: true },
    ],
  },
  {
    area: 7, label: 'Area 7', nameZh: '惡夢深淵', unlockBg: null,
    rounds: [
      { enemyId: 'devimon',         attr: 'Vi', power: 75 },
      { enemyId: 'metalgreymon_vi', attr: 'Vi', power: 90 },
      { enemyId: 'monzaemon',       attr: 'Va', power: 110 },
      { enemyId: 'blitzgreymon',    attr: 'Vi', power: 130 },
      { enemyId: 'shinmonzaemon',   attr: 'Va', power: 145, isBoss: true },
    ],
  },
  {
    area: 8, label: 'Area F', nameZh: '終焉核心', unlockBg: 'box_art_v1',
    rounds: [
      { enemyId: 'metalgreymon_vi', attr: 'Vi', power: 85 },
      { enemyId: 'banchomamemon',   attr: 'Da', power: 100 },
      { enemyId: 'shinmonzaemon',   attr: 'Va', power: 135 },
      { enemyId: 'blitzgreymon',    attr: 'Vi', power: 160 },
      { enemyId: 'omegamon_alters', attr: 'Vi', power: 220, isBoss: true },
    ],
  },
];

// DMC Ver.2 — 8 Areas (exact power & attribute sequence from official Quest sheet)
export const QUEST_AREAS_V2 = [
  {
    area: 1, label: 'Area 1', nameZh: '沙塵綠洲', unlockBg: 'grid',
    rounds: [
      { enemyId: 'gabumon',   attr: 'Da', power: 15 },
      { enemyId: 'elecmon',   attr: 'Da', power: 19 },
      { enemyId: 'garurumon', attr: 'Va', power: 23, isBoss: true },
    ],
  },
  {
    area: 2, label: 'Area 2', nameZh: '迷霧沼澤', unlockBg: null,
    rounds: [
      { enemyId: 'vegimon',   attr: 'Vi', power: 19 },
      { enemyId: 'birdramon', attr: 'Va', power: 23 },
      { enemyId: 'whamon',    attr: 'Va', power: 28, isBoss: true },
    ],
  },
  {
    area: 3, label: 'Area 3', nameZh: '冰牙雪原', unlockBg: null,
    rounds: [
      { enemyId: 'garurumon',   attr: 'Va', power: 28 },
      { enemyId: 'angemon',     attr: 'Va', power: 37 },
      { enemyId: 'kabuterimon', attr: 'Va', power: 45, isBoss: true },
    ],
  },
  {
    area: 4, label: 'Area 4', nameZh: '蒼狼神殿', unlockBg: 'logo_v2',
    rounds: [
      { enemyId: 'birdramon',    attr: 'Va', power: 45 },
      { enemyId: 'angemon',      attr: 'Va', power: 55 },
      { enemyId: 'kabuterimon',  attr: 'Va', power: 65 },
      { enemyId: 'metalmamemon', attr: 'Da', power: 80, isBoss: true },
    ],
  },
  {
    area: 5, label: 'Area 5', nameZh: '骸骨遺跡', unlockBg: null,
    rounds: [
      { enemyId: 'garurumon',    attr: 'Va', power: 55 },
      { enemyId: 'whamon',       attr: 'Va', power: 70 },
      { enemyId: 'kabuterimon',  attr: 'Va', power: 85 },
      { enemyId: 'skullgreymon', attr: 'Vi', power: 105, isBoss: true },
    ],
  },
  {
    area: 6, label: 'Area 6', nameZh: '偃月之巔', unlockBg: null,
    rounds: [
      { enemyId: 'angemon',       attr: 'Va', power: 65 },
      { enemyId: 'metalmamemon',  attr: 'Da', power: 80 },
      { enemyId: 'vademon',       attr: 'Vi', power: 95 },
      { enemyId: 'cresgarurumon', attr: 'Da', power: 120, isBoss: true },
    ],
  },
  {
    area: 7, label: 'Area 7', nameZh: '星際裂縫', unlockBg: null,
    rounds: [
      { enemyId: 'vademon',      attr: 'Vi', power: 75 },
      { enemyId: 'skullgreymon', attr: 'Vi', power: 90 },
      { enemyId: 'ebemon',       attr: 'Vi', power: 110 },
      { enemyId: 'skullmammon',  attr: 'Va', power: 130 },
      { enemyId: 'ebemon',       attr: 'Vi', power: 145, isBoss: true },
    ],
  },
  {
    area: 8, label: 'Area F', nameZh: '終焉核心', unlockBg: 'box_art_v2',
    rounds: [
      { enemyId: 'skullgreymon',    attr: 'Vi', power: 85 },
      { enemyId: 'skullmammon',     attr: 'Va', power: 100 },
      { enemyId: 'ebemon',          attr: 'Vi', power: 135 },
      { enemyId: 'cresgarurumon',   attr: 'Da', power: 160 },
      { enemyId: 'omegamon_alters', attr: 'Vi', power: 220, isBoss: true },
    ],
  },
];

export function getQuestAreas(version = 1) {
  return version === 2 ? QUEST_AREAS_V2 : QUEST_AREAS_V1;
}

export function getQuestArea(version, areaNum) {
  const list = getQuestAreas(version);
  return list[Math.max(0, Math.min(list.length - 1, (areaNum || 1) - 1))];
}

// Dynamic Day (06:00) / Dusk (16:00) / Night (19:00) time-of-day phase
export function getTimeOfDayPhase(nowMs = Date.now()) {
  const hr = new Date(nowMs).getHours();
  if (hr >= 6 && hr < 16) return 'day';
  if (hr >= 16 && hr < 19) return 'dusk';
  return 'night';
}

export function resolveBgAsset(bgId, nowMs = Date.now()) {
  const id = BACKGROUNDS[bgId] ? bgId : 'grasslands';
  const meta = BACKGROUNDS[id];
  if (meta.timeBased) {
    return `bgs/${id}_${getTimeOfDayPhase(nowMs)}.png`;
  }
  return `bgs/${id}.png`;
}
