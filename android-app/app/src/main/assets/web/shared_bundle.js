(function(global){
"use strict";
// Digital Monster COLOR (DMC) Ver.1 & Ver.2 — 35 Unique Digimon + 2 Digi-Eggs
// Authentic attributes, evolution requirements, DP, Base Power, sleep schedules & heal doses

const STAGE = {
  EGG: 0,
  BABY1: 1,
  BABY2: 2,
  CHILD: 3,
  ADULT: 4,
  PERFECT: 5,
  ULTIMATE: 6,
  ULTRA: 7, // VI+ Jogress (Omegamon Alter-S)
};

const STAGE_NAMES = {
  0: '數碼蛋',
  1: '幼年期 I',
  2: '幼年期 II',
  3: '成長期',
  4: '成熟期',
  5: '完全體',
  6: '究極體',
  7: '合體究極',
};

const ATTR = {
  FR: 'Fr', // 自由
  VA: 'Va', // 疫苗
  DA: 'Da', // 資料
  VI: 'Vi', // 病毒
};

const ATTR_NAMES = {
  Fr: '自由',
  Va: '疫苗',
  Da: '資料',
  Vi: '病毒',
};

// DMC Color official attribute advantage: +5% / -5% hitrate
// Va > Vi > Da > Va; Fr = 0
function getAttrAdvantage(attackerAttr, defenderAttr) {
  if (attackerAttr === 'Fr' || defenderAttr === 'Fr' || attackerAttr === defenderAttr) return 0;
  if (
    (attackerAttr === 'Va' && defenderAttr === 'Vi') ||
    (attackerAttr === 'Vi' && defenderAttr === 'Da') ||
    (attackerAttr === 'Da' && defenderAttr === 'Va')
  ) {
    return 5;
  }
  return -5;
}

// DMC Color official evolution timers (ms) at 1x speed
const STAGE_EVO_MS = {
  0: 8 * 1000,               // Egg -> Baby I: 8 seconds
  1: 10 * 60 * 1000,         // Baby I -> Baby II: 10 minutes
  2: 12 * 60 * 60 * 1000,    // Baby II -> Child: 12 hours
  3: 24 * 60 * 60 * 1000,    // Child -> Adult: 24 hours
  4: 36 * 60 * 60 * 1000,    // Adult -> Perfect: 36 hours
  5: 48 * 60 * 60 * 1000,    // Perfect -> Ultimate: 48 hours
  6: null,                   // Ultimate (Jogress only)
  7: null,                   // Ultra (max)
};

// DMC Color official Power bonus for Full Strength (4 hearts) & Traited Egg
const STAGE_POWER_BONUS = {
  0: 0,
  1: 0,
  2: 0,
  3: 5,
  4: 8,
  5: 15,
  6: 25,
  7: 25,
};

// DMC Color poop intervals (ms)
const STAGE_POOP_MS = {
  0: null,
  1: 3 * 60 * 1000,
  2: 60 * 60 * 1000,
  3: 120 * 60 * 1000,
  4: 120 * 60 * 1000,
  5: 120 * 60 * 1000,
  6: 120 * 60 * 1000,
  7: 120 * 60 * 1000,
};

// Base Power, DP, decay minutes, bedtime hour (all wake at 08:00), minWeight, healDoses
const SPECIES = {
  // === EGGS ===
  egg_v1: {
    id: 'egg_v1', ver: 1, stage: 0, attr: 'Fr',
    nameZh: 'Ver.1 數碼蛋', nameEn: 'Ver.1 Egg',
    basePower: 0, maxDp: 0, hungerMin: 999, strengthMin: 999, bedHour: 24, minWeight: 5, healDoses: 1,
    evolvesTo: ['botamon'],
  },
  egg_v2: {
    id: 'egg_v2', ver: 2, stage: 0, attr: 'Fr',
    nameZh: 'Ver.2 數碼蛋', nameEn: 'Ver.2 Egg',
    basePower: 0, maxDp: 0, hungerMin: 999, strengthMin: 999, bedHour: 24, minWeight: 5, healDoses: 1,
    evolvesTo: ['punimon'],
  },

  // ================== DMC VER.1 (18) ==================
  botamon: {
    id: 'botamon', ver: 1, stage: 1, attr: 'Fr',
    nameZh: '黑球獸', nameEn: 'Botamon',
    basePower: 0, maxDp: 0, hungerMin: 3, strengthMin: 3, bedHour: 24, minWeight: 5, healDoses: 1,
    evolvesTo: ['koromon'],
  },
  koromon: {
    id: 'koromon', ver: 1, stage: 2, attr: 'Fr',
    nameZh: '滾球獸', nameEn: 'Koromon',
    basePower: 0, maxDp: 0, hungerMin: 30, strengthMin: 30, bedHour: 20, minWeight: 10, healDoses: 1,
    evolvesTo: ['agumon', 'betamon'],
  },
  agumon: {
    id: 'agumon', ver: 1, stage: 3, attr: 'Va',
    nameZh: '亞古獸', nameEn: 'Agumon',
    basePower: 30, maxDp: 20, hungerMin: 48, strengthMin: 48, bedHour: 20, minWeight: 20, healDoses: 2,
    evolvesTo: ['greymon', 'devimon', 'meramon', 'tyranomon', 'numemon'],
  },
  betamon: {
    id: 'betamon', ver: 1, stage: 3, attr: 'Vi',
    nameZh: '比特獸', nameEn: 'Betamon',
    basePower: 25, maxDp: 20, hungerMin: 38, strengthMin: 38, bedHour: 21, minWeight: 20, healDoses: 2,
    evolvesTo: ['devimon', 'meramon', 'airdramon', 'seadramon', 'numemon'],
  },
  greymon: {
    id: 'greymon', ver: 1, stage: 4, attr: 'Va',
    nameZh: '暴龍獸', nameEn: 'Greymon',
    basePower: 50, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 21, minWeight: 30, healDoses: 1,
    evolvesTo: ['metalgreymon_vi'],
  },
  tyranomon: {
    id: 'tyranomon', ver: 1, stage: 4, attr: 'Da',
    nameZh: '巨龍獸', nameEn: 'Tyranomon',
    basePower: 45, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 20, healDoses: 2,
    evolvesTo: ['mamemon'],
  },
  devimon: {
    id: 'devimon', ver: 1, stage: 4, attr: 'Vi',
    nameZh: '惡魔獸', nameEn: 'Devimon',
    basePower: 50, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 23, minWeight: 40, healDoses: 1,
    evolvesTo: ['metalgreymon_vi'],
  },
  meramon: {
    id: 'meramon', ver: 1, stage: 4, attr: 'Da',
    nameZh: '火焰獸', nameEn: 'Meramon',
    basePower: 45, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 24, minWeight: 30, healDoses: 2,
    evolvesTo: ['mamemon'],
  },
  airdramon: {
    id: 'airdramon', ver: 1, stage: 4, attr: 'Va',
    nameZh: '飛龍獸', nameEn: 'Airdramon',
    basePower: 50, maxDp: 30, hungerMin: 38, strengthMin: 38, bedHour: 23, minWeight: 30, healDoses: 1,
    evolvesTo: ['metalgreymon_vi'],
  },
  seadramon: {
    id: 'seadramon', ver: 1, stage: 4, attr: 'Da',
    nameZh: '海龍獸', nameEn: 'Seadramon',
    basePower: 45, maxDp: 30, hungerMin: 38, strengthMin: 38, bedHour: 23, minWeight: 20, healDoses: 2,
    evolvesTo: ['mamemon'],
  },
  numemon: {
    id: 'numemon', ver: 1, stage: 4, attr: 'Vi',
    nameZh: '鼻涕獸', nameEn: 'Numemon',
    basePower: 40, maxDp: 30, hungerMin: 28, strengthMin: 28, bedHour: 24, minWeight: 10, healDoses: 3,
    evolvesTo: ['monzaemon'],
  },
  metalgreymon_vi: {
    id: 'metalgreymon_vi', ver: 1, stage: 5, attr: 'Vi',
    nameZh: '機械暴龍獸', nameEn: 'MetalGreymon',
    basePower: 100, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 20, minWeight: 40, healDoses: 1,
    evolvesTo: ['blitzgreymon'],
  },
  mamemon: {
    id: 'mamemon', ver: 1, stage: 5, attr: 'Da',
    nameZh: '豆豆獸', nameEn: 'Mamemon',
    basePower: 85, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 5, healDoses: 1,
    evolvesTo: ['banchomamemon'],
  },
  monzaemon: {
    id: 'monzaemon', ver: 1, stage: 5, attr: 'Va',
    nameZh: '熊仔獸', nameEn: 'Monzaemon',
    basePower: 100, maxDp: 40, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 40, healDoses: 1,
    evolvesTo: ['shinmonzaemon'],
  },
  blitzgreymon: {
    id: 'blitzgreymon', ver: 1, stage: 6, attr: 'Vi',
    nameZh: '電光暴龍獸', nameEn: 'BlitzGreymon',
    basePower: 170, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 50, healDoses: 1,
    jogressPartner: 'cresgarurumon', jogressResult: 'omegamon_alters',
    evolvesTo: ['omegamon_alters'],
  },
  banchomamemon: {
    id: 'banchomamemon', ver: 1, stage: 6, attr: 'Da',
    nameZh: '番長豆豆獸', nameEn: 'BanchoMamemon',
    basePower: 150, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 5, healDoses: 1,
    evolvesTo: [],
  },
  shinmonzaemon: {
    id: 'shinmonzaemon', ver: 1, stage: 6, attr: 'Va',
    nameZh: '真熊仔獸', nameEn: 'ShinMonzaemon',
    basePower: 170, maxDp: 50, hungerMin: 48, strengthMin: 48, bedHour: 23, minWeight: 40, healDoses: 2,
    unlockBg: 'anniv_25',
    evolvesTo: [],
  },

  // ================== DMC VER.2 (18, sharing Omegamon Alter-S) ==================
  punimon: {
    id: 'punimon', ver: 2, stage: 1, attr: 'Fr',
    nameZh: '布尼獸', nameEn: 'Punimon',
    basePower: 0, maxDp: 0, hungerMin: 3, strengthMin: 3, bedHour: 24, minWeight: 5, healDoses: 1,
    evolvesTo: ['tsunomon'],
  },
  tsunomon: {
    id: 'tsunomon', ver: 2, stage: 2, attr: 'Fr',
    nameZh: '獨角獸', nameEn: 'Tsunomon',
    basePower: 0, maxDp: 0, hungerMin: 30, strengthMin: 30, bedHour: 20, minWeight: 10, healDoses: 1,
    evolvesTo: ['gabumon', 'elecmon'],
  },
  gabumon: {
    id: 'gabumon', ver: 2, stage: 3, attr: 'Da',
    nameZh: '加布獸', nameEn: 'Gabumon',
    basePower: 30, maxDp: 20, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 20, healDoses: 2,
    evolvesTo: ['kabuterimon', 'angemon', 'garurumon', 'yukidarumon', 'vegimon'],
  },
  elecmon: {
    id: 'elecmon', ver: 2, stage: 3, attr: 'Da',
    nameZh: '艾力獸', nameEn: 'Elecmon',
    basePower: 25, maxDp: 20, hungerMin: 38, strengthMin: 38, bedHour: 22, minWeight: 20, healDoses: 2,
    evolvesTo: ['angemon', 'birdramon', 'yukidarumon', 'whamon', 'vegimon'],
  },
  kabuterimon: {
    id: 'kabuterimon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '比多獸', nameEn: 'Kabuterimon',
    basePower: 50, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 30, healDoses: 1,
    evolvesTo: ['skullgreymon'],
  },
  garurumon: {
    id: 'garurumon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '加魯魯獸', nameEn: 'Garurumon',
    basePower: 45, maxDp: 30, hungerMin: 59, strengthMin: 48, bedHour: 23, minWeight: 20, healDoses: 2,
    evolvesTo: ['metalmamemon'],
  },
  angemon: {
    id: 'angemon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '天使獸', nameEn: 'Angemon',
    basePower: 50, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 24, minWeight: 20, healDoses: 1,
    evolvesTo: ['skullgreymon'],
  },
  yukidarumon: {
    id: 'yukidarumon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '雪人獸', nameEn: 'Yukidarumon',
    basePower: 45, maxDp: 30, hungerMin: 48, strengthMin: 38, bedHour: 22, minWeight: 30, healDoses: 2,
    evolvesTo: ['metalmamemon'],
  },
  birdramon: {
    id: 'birdramon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '巴多拉獸', nameEn: 'Birdramon',
    basePower: 50, maxDp: 30, hungerMin: 38, strengthMin: 38, bedHour: 22, minWeight: 30, healDoses: 1,
    evolvesTo: ['skullgreymon'],
  },
  whamon: {
    id: 'whamon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '巨鯨獸', nameEn: 'Whamon',
    basePower: 45, maxDp: 30, hungerMin: 38, strengthMin: 38, bedHour: 21, minWeight: 40, healDoses: 2,
    evolvesTo: ['metalmamemon'],
  },
  vegimon: {
    id: 'vegimon', ver: 2, stage: 4, attr: 'Vi',
    nameZh: '鼻屎獸', nameEn: 'Vegimon',
    basePower: 40, maxDp: 30, hungerMin: 28, strengthMin: 28, bedHour: 22, minWeight: 10, healDoses: 3,
    evolvesTo: ['vademon'],
  },
  skullgreymon: {
    id: 'skullgreymon', ver: 2, stage: 5, attr: 'Vi',
    nameZh: '喪屍暴龍獸', nameEn: 'SkullGreymon',
    basePower: 100, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 40, healDoses: 1,
    evolvesTo: ['skullmammon'],
  },
  metalmamemon: {
    id: 'metalmamemon', ver: 2, stage: 5, attr: 'Da',
    nameZh: '金屬豆豆獸', nameEn: 'MetalMamemon',
    basePower: 85, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 21, minWeight: 5, healDoses: 1,
    evolvesTo: ['cresgarurumon'],
  },
  vademon: {
    id: 'vademon', ver: 2, stage: 5, attr: 'Vi',
    nameZh: '宇宙腦魔獸', nameEn: 'Vademon',
    basePower: 100, maxDp: 40, hungerMin: 48, strengthMin: 48, bedHour: 23, minWeight: 20, healDoses: 1,
    evolvesTo: ['ebemon'],
  },
  skullmammon: {
    id: 'skullmammon', ver: 2, stage: 6, attr: 'Va',
    nameZh: '喪屍長毛象獸', nameEn: 'SkullMammon',
    basePower: 170, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 5, healDoses: 1,
    evolvesTo: [],
  },
  cresgarurumon: {
    id: 'cresgarurumon', ver: 2, stage: 6, attr: 'Da',
    nameZh: '偃月加魯魯獸', nameEn: 'CresGarurumon',
    basePower: 150, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 50, healDoses: 1,
    jogressPartner: 'blitzgreymon', jogressResult: 'omegamon_alters',
    evolvesTo: ['omegamon_alters'],
  },
  ebemon: {
    id: 'ebemon', ver: 2, stage: 6, attr: 'Vi',
    nameZh: '外星獸', nameEn: 'Ebemon',
    basePower: 170, maxDp: 50, hungerMin: 48, strengthMin: 48, bedHour: 23, minWeight: 30, healDoses: 2,
    unlockBg: 'anniv_25',
    evolvesTo: [],
  },

  // ================== SHARED JOGRESS VI+ ==================
  omegamon_alters: {
    id: 'omegamon_alters', ver: 0, stage: 7, attr: 'Vi',
    nameZh: '奧米加獸 Alter-S', nameEn: 'Omegamon Alter-S',
    basePower: 200, maxDp: 50, hungerMin: 66, strengthMin: 66, bedHour: 23, minWeight: 40, healDoses: 1,
    evolvesTo: [],
  },
};

const SPECIES_ORDER = [
  'egg_v1', 'egg_v2',
  // Ver.1 (17 + Alter-S = 18)
  'botamon', 'koromon',
  'agumon', 'betamon',
  'greymon', 'tyranomon', 'devimon', 'meramon', 'airdramon', 'seadramon', 'numemon',
  'metalgreymon_vi', 'mamemon', 'monzaemon',
  'blitzgreymon', 'banchomamemon', 'shinmonzaemon',
  // Ver.2 (17 + Alter-S = 18)
  'punimon', 'tsunomon',
  'gabumon', 'elecmon',
  'kabuterimon', 'garurumon', 'angemon', 'yukidarumon', 'birdramon', 'whamon', 'vegimon',
  'skullgreymon', 'metalmamemon', 'vademon',
  'skullmammon', 'cresgarurumon', 'ebemon',
  // Shared Ultra
  'omegamon_alters',
];

const DEX_SPECIES = SPECIES_ORDER.filter((id) => id !== 'egg_v1' && id !== 'egg_v2');

function getSpecies(id) {
  return SPECIES[id] || SPECIES.botamon;
}

// Evaluate natural DMC Ver.1 / Ver.2 evolution target
function pickNaturalEvolution(pet, rng = Math.random) {
  const sp = getSpecies(pet.speciesId);
  const M = pet.careMistakes || 0;
  const T = pet.trainCount || 0;
  const O = pet.overfeedCount || 0;
  const Z = pet.sleepDisturbances || 0;

  if (pet.speciesId === 'egg_v1') return { nextId: 'botamon', died: false };
  if (pet.speciesId === 'egg_v2') return { nextId: 'punimon', died: false };
  if (pet.speciesId === 'botamon') return { nextId: 'koromon', died: false };
  if (pet.speciesId === 'punimon') return { nextId: 'tsunomon', died: false };

  // Stage II -> III
  if (pet.speciesId === 'koromon') {
    return { nextId: M <= 3 ? 'agumon' : 'betamon', died: false };
  }
  if (pet.speciesId === 'tsunomon') {
    return { nextId: M <= 3 ? 'gabumon' : 'elecmon', died: false };
  }

  // Stage III -> IV (Exact DMC Ver.1)
  if (pet.speciesId === 'agumon') {
    if (M <= 3 && T >= 32) return { nextId: 'greymon', died: false };
    if (M <= 3 && T <= 31) return { nextId: 'devimon', died: false };
    if (M >= 4 && T >= 16 && O >= 3 && Z <= 6) return { nextId: 'meramon', died: false };
    if (M >= 4 && T >= 5 && T <= 15 && O >= 3 && Z <= 4) return { nextId: 'tyranomon', died: false };
    return { nextId: 'numemon', died: false };
  }
  if (pet.speciesId === 'betamon') {
    if (M <= 3 && T >= 48) return { nextId: 'devimon', died: false };
    if (M <= 3 && T <= 47) return { nextId: 'meramon', died: false };
    if (M >= 4 && T >= 8 && T <= 31 && O <= 3 && Z >= 9) return { nextId: 'airdramon', died: false };
    if (M >= 4 && T >= 8 && T <= 31 && O >= 4 && Z <= 8) return { nextId: 'seadramon', died: false };
    return { nextId: 'numemon', died: false };
  }

  // Stage III -> IV (Exact DMC Ver.2)
  if (pet.speciesId === 'gabumon') {
    if (M <= 3 && T >= 48) return { nextId: 'kabuterimon', died: false };
    if (M <= 3 && T <= 47) return { nextId: 'angemon', died: false };
    if (M >= 4 && T >= 32 && O >= 3 && Z <= 6) return { nextId: 'yukidarumon', died: false };
    if (M >= 4 && T >= 5 && T <= 31 && O >= 3 && Z <= 4) return { nextId: 'garurumon', died: false };
    return { nextId: 'vegimon', died: false };
  }
  if (pet.speciesId === 'elecmon') {
    if (M <= 3 && T >= 48) return { nextId: 'angemon', died: false };
    if (M <= 3 && T <= 47) return { nextId: 'birdramon', died: false };
    if (M >= 4 && T >= 16 && O >= 6 && Z <= 4) return { nextId: 'whamon', died: false };
    if (M >= 4 && T >= 8 && T <= 15 && O <= 5 && Z >= 5) return { nextId: 'yukidarumon', died: false };
    return { nextId: 'vegimon', died: false };
  }

  // Stage IV -> V and Stage V -> VI (Battle count >= 15 + Win Ratio tiers)
  if (sp.stage === 4 || sp.stage === 5) {
    const battles = pet.stageBattles || 0;
    const totalB = pet.totalBattles || 0;
    const totalW = pet.totalWins || 0;
    const winRatio = totalB > 0 ? (totalW * 100) / totalB : 0;

    // Stage V -> VI requires M <= 1
    const careOk = sp.stage === 4 ? M <= 4 : M <= 1;
    let evoChance = 0;
    if (careOk && battles >= 15) {
      if (winRatio >= 80) evoChance = 1.0;
      else if (winRatio >= 60) evoChance = 0.5;
      else if (winRatio >= 40) evoChance = 0.25;
    }

    if (evoChance > 0 && sp.evolvesTo && sp.evolvesTo.length > 0 && rng() < evoChance) {
      return { nextId: sp.evolvesTo[0], died: false };
    }

    // Relaxed rule: >10 Care Mistakes at Stage IV/V evolution deadline -> death
    if (M > 10) {
      return { nextId: null, died: true, reason: '照顧失誤超過 10 次' };
    }
    return { nextId: null, died: false };
  }

  return { nextId: null, died: false };
}

// Digital Monster COLOR (DMC) Ver.1 & Ver.2 Quest Mode (8 Areas each: Area 1-7 + Area F)
// Exact round attributes, powers, bosses, and unlockable dynamic color backgrounds

const BACKGROUNDS = {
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

const BG_ORDER = [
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
const QUEST_AREAS_V1 = [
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
const QUEST_AREAS_V2 = [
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

function getQuestAreas(version = 1) {
  return version === 2 ? QUEST_AREAS_V2 : QUEST_AREAS_V1;
}

function getQuestArea(version, areaNum) {
  const list = getQuestAreas(version);
  return list[Math.max(0, Math.min(list.length - 1, (areaNum || 1) - 1))];
}

// Dynamic Day (06:00) / Dusk (16:00) / Night (19:00) time-of-day phase
function getTimeOfDayPhase(nowMs = Date.now()) {
  const hr = new Date(nowMs).getHours();
  if (hr >= 6 && hr < 16) return 'day';
  if (hr >= 16 && hr < 19) return 'dusk';
  return 'night';
}

function resolveBgAsset(bgId, nowMs = Date.now()) {
  const id = BACKGROUNDS[bgId] ? bgId : 'grasslands';
  const meta = BACKGROUNDS[id];
  if (meta.timeBased) {
    return `bgs/${id}_${getTimeOfDayPhase(nowMs)}.png`;
  }
  return `bgs/${id}.png`;
}

// Digital Monster COLOR (DMC) Ver.1 & Ver.2 Deterministic Engine
// Pure JS (Zero DOM/Zepp API dependencies) — shared across T-Rex 3 Watch App & Web Simulator



const SCHEMA_VERSION = 2;

// Exact DMC Ver.1 10-round repeating training pattern (H = High / A, L = Low / B)
// Matches Google Sheet 基本操作說明 ①–⑩ order:
// ① ABBAB, ② AAABA, ③ BBAAB, ④ ABBBA, ⑤ BAABB,
// ⑥ BABAB, ⑦ ABAAA, ⑧ BBBAA, ⑨ ABABB, ⑩ BABBA
const V1_TRAIN_PATTERNS = [
  'HLLHL',
  'HHHLH',
  'LLHHL',
  'HLLLH',
  'LHHLL',
  'LHLHL',
  'HLHHH',
  'LLLHH',
  'HLHLL',
  'LHLLH',
];

const HOUR_MS = 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const MAX_CATCHUP_MS = 72 * HOUR_MS;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dateKeyOf(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Deterministic [0, 1) roll so Watchface live simulation and Watch App always match 100%
function seededRoll(pet, salt = 0) {
  let h = 2166136261 >>> 0;
  const nums = [
    Math.floor((pet.bornAt || 0) / 1000),
    pet.version || 1,
    pet.stage || 0,
    pet.stageBattles || 0,
    pet.totalWins || 0,
    pet.careMistakes || 0,
    pet.injuryCount || 0,
    salt || 0,
  ];
  for (let i = 0; i < nums.length; i += 1) {
    h ^= (nums[i] >>> 0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) / 4294967296;
}

function createPetSlot(version = 1, nowMs = Date.now(), traitedEgg = false) {
  const eggId = version === 2 ? 'egg_v2' : 'egg_v1';
  return {
    version: version === 2 ? 2 : 1,
    speciesId: eggId,
    stage: STAGE.EGG,
    traitedEgg: !!traitedEgg,
    bornAt: nowMs,
    stageElapsedMs: 0,
    ageDays: 0,
    lastAgeDateKey: dateKeyOf(nowMs),
    weight: 5,
    hunger: 4,
    strength: 4,
    overfeedExtraMeat: 0,
    overfeedBuffer: 0,
    overfeedCount: 0,
    hungerProgressMs: 0,
    strengthProgressMs: 0,
    poopProgressMs: 0,
    poopCount: 0,
    trainCount: 0,
    careMistakes: 0,
    sleepDisturbances: 0,
    proteinCount: 0,
    proteinOverdose: 0,
    dp: 0,
    isInjured: false,
    injuryDosesLeft: 0,
    injuryCount: 0,
    injuredSinceMs: 0,
    isSleeping: false,
    lightsOff: false,
    sleepStartedMs: 0,
    disturbedUntilMs: 0,
    sleepCallSentDateKey: '',
    isFrozen: false,
    callHungerAtMs: 0,
    callStrengthAtMs: 0,
    callSleepAtMs: 0,
    hungerMissedThisEmpty: false,
    strengthMissedThisEmpty: false,
    emptySinceMs: 0,
    stageBattles: 0,
    stageWins: 0,
    totalBattles: 0,
    totalWins: 0,
    isDead: false,
    deathReason: '',
    traitedEggDrop: false,
    lastEvoId: null,
  };
}

function createInitialState(version = 1, nowMs = Date.now()) {
  const pet = createPetSlot(version, nowMs, false);
  return {
    schemaVersion: SCHEMA_VERSION,
    lastTickMs: nowMs,
    active: pet,
    backup: null,
    settings: {
      speedMultiplier: 1,   // 1 = Authentic DMC timers; 2 = 2x watch pace
      stepDpEnabled: true,  // +2 DP per 1,000 real watch steps
      selectedBg: version === 2 ? 'desert' : 'grasslands',
      sleepOffsetHours: 0,  // -4..+4 hours shift for sleep/wake schedule
    },
    quests: {
      v1Cleared: 0, // 0..8
      v2Cleared: 0, // 0..8
    },
    meta: {
      discovered: [],
      unlockedBgs: ['grasslands', 'desert', 'office'],
      totalWins: 0,
      totalBattles: 0,
      v1TrainIdx: 0,
      lastStepTotal: 0,
      stepDpRemainder: 0,
      lastStepDateKey: dateKeyOf(nowMs),
      heartRate: 72,
    },
  };
}

function hydrateState(raw, nowMs = Date.now()) {
  if (!raw || typeof raw !== 'object' || raw.schemaVersion !== SCHEMA_VERSION || !raw.active) {
    return createInitialState(1, nowMs);
  }
  const base = createInitialState(raw.active.version || 1, nowMs);
  const state = {
    ...base,
    ...raw,
    active: { ...base.active, ...raw.active },
    backup: raw.backup ? { ...createPetSlot(raw.backup.version || 1, nowMs), ...raw.backup } : null,
    settings: { ...base.settings, ...(raw.settings || {}) },
    quests: { ...base.quests, ...(raw.quests || {}) },
    meta: { ...base.meta, ...(raw.meta || {}) },
  };
  const rawOff = Number(state.settings.sleepOffsetHours);
  state.settings.sleepOffsetHours = Number.isFinite(rawOff) ? clamp(Math.round(rawOff), -4, 4) : 0;
  if (!SPECIES[state.active.speciesId]) {
    state.active.speciesId = state.active.version === 2 ? 'egg_v2' : 'egg_v1';
  }
  const bgMap = { dmc_logo: 'logo_v1', box_art: 'box_art_v1' };
  if (bgMap[state.settings.selectedBg]) {
    state.settings.selectedBg = bgMap[state.settings.selectedBg];
  }
  if (!BACKGROUNDS[state.settings.selectedBg]) {
    state.settings.selectedBg = state.active.version === 2 ? 'desert' : 'grasslands';
  }
  if (Array.isArray(state.meta.unlockedBgs)) {
    const migrated = [];
    for (const id of state.meta.unlockedBgs) {
      const m = bgMap[id] || id;
      if (BACKGROUNDS[m] && !migrated.includes(m)) migrated.push(m);
    }
    state.meta.unlockedBgs = migrated;
  } else {
    state.meta.unlockedBgs = ['grasslands', 'desert', 'office'];
  }
  if ((state.meta.totalWins || 0) >= 10 && !state.meta.unlockedBgs.includes('d1')) {
    state.meta.unlockedBgs.push('d1');
  }
  if ((state.meta.totalWins || 0) >= 100 && !state.meta.unlockedBgs.includes('d1_gold')) {
    state.meta.unlockedBgs.push('d1_gold');
  }
  return state;
}

function markDiscovered(state, speciesId) {
  if (!speciesId || speciesId === 'egg_v1' || speciesId === 'egg_v2') return;
  if (!state.meta.discovered.includes(speciesId)) {
    state.meta.discovered.push(speciesId);
  }
  const sp = getSpecies(speciesId);
  if (sp.unlockBg && !state.meta.unlockedBgs.includes(sp.unlockBg)) {
    state.meta.unlockedBgs.push(sp.unlockBg);
  }
}

function unlockBackground(state, bgId) {
  if (bgId && BACKGROUNDS[bgId] && !state.meta.unlockedBgs.includes(bgId)) {
    state.meta.unlockedBgs.push(bgId);
  }
}

function getEffortHearts(pet) {
  return Math.min(4, Math.floor((pet.trainCount || 0) / 4));
}

function getWinRatio(pet) {
  const b = pet.totalBattles || 0;
  if (b <= 0) return 0;
  return Math.round(((pet.totalWins || 0) * 100) / b);
}

function getEffectivePower(pet) {
  const sp = getSpecies(pet.speciesId);
  const bonus = STAGE_POWER_BONUS[sp.stage] || 0;
  let pw = sp.basePower;
  if (pet.strength >= 4) pw += bonus;
  if (pet.traitedEgg) pw += bonus;
  return pw;
}

function getSleepWindow(species, sleepOffsetHours = 0) {
  const off = Number.isFinite(Number(sleepOffsetHours))
    ? clamp(Math.round(Number(sleepOffsetHours)), -4, 4)
    : 0;
  const baseBed = species && species.bedHour < 24 ? species.bedHour : 21;
  return {
    offset: off,
    bedHour: ((baseBed + off) % 24 + 24) % 24,
    wakeHour: ((8 + off) % 24 + 24) % 24,
  };
}

function isScheduledSleepHour(species, nowMs, sleepOffsetHours = 0) {
  if (!species || species.bedHour >= 24) return false;
  const off = Number.isFinite(Number(sleepOffsetHours))
    ? clamp(Math.round(Number(sleepOffsetHours)), -4, 4)
    : 0;
  const hr = ((new Date(nowMs).getHours() - off) % 24 + 24) % 24;
  // All Digimon wake up at shifted 08:00 AM
  return hr >= species.bedHour || hr < 8;
}

function hasActiveCall(pet) {
  return !!(pet.callHungerAtMs || pet.callStrengthAtMs || pet.callSleepAtMs);
}

function getAlertInfo(pet, canJogressFlag = false) {
  if (!pet || pet.isDead || pet.isFrozen) return { kind: '', label: '' };
  if (pet.isInjured) return { kind: 'sick', label: '受傷快醫!' };
  if (pet.callSleepAtMs && !pet.lightsOff) return { kind: 'sleep', label: '關燈睡覺!' };
  if (pet.callHungerAtMs) return { kind: 'hunger', label: '肚餓快餵!' };
  if (pet.callStrengthAtMs) return { kind: 'strength', label: '筋力歸零!' };
  if ((pet.poopCount || 0) >= 4) return { kind: 'poop', label: `便便x${pet.poopCount}!` };
  if (canJogressFlag) return { kind: 'jogress', label: '可合體Alter-S!' };
  return { kind: '', label: '' };
}

// Wake a sleeping pet due to player interaction (counts as Sleep Disturbance, NOT Care Mistake)
function disturbSleepIfNeeded(pet, nowMs) {
  if (pet.isSleeping) {
    pet.isSleeping = false;
    pet.lightsOff = false;
    pet.sleepDisturbances += 1;
    pet.disturbedUntilMs = nowMs + 10 * MIN_MS;
    pet.callSleepAtMs = 0;
    return true;
  }
  return false;
}

function injurePet(pet, nowMs, rng = Math.random) {
  const sp = getSpecies(pet.speciesId);
  pet.isInjured = true;
  pet.injuryDosesLeft = Math.max(1, sp.healDoses || 1);
  pet.injuryCount += 1;
  if (!pet.injuredSinceMs) pet.injuredSinceMs = nowMs;
  if (pet.injuryCount >= 15) {
    killPet(pet, '受傷累計達 15 次', rng);
  }
}

function killPet(pet, reason, rng = Math.random) {
  if (pet.isDead) return;
  const sp = getSpecies(pet.speciesId);
  pet.isDead = true;
  pet.deathReason = reason || '壽命終結';
  pet.isSleeping = false;
  pet.isFrozen = false;
  pet.callHungerAtMs = 0;
  pet.callStrengthAtMs = 0;
  pet.callSleepAtMs = 0;
  // DMC Color rule: 30% chance to leave a Traited Egg if Stage V or higher
  pet.traitedEggDrop = sp.stage >= STAGE.PERFECT && rng() < 0.30;
}

function applyEvolution(state, nextId, nowMs) {
  const pet = state.active;
  const sp = getSpecies(nextId);
  pet.speciesId = nextId;
  pet.stage = sp.stage;
  pet.stageElapsedMs = 0;
  pet.weight = Math.max(pet.weight, sp.minWeight);
  pet.dp = sp.maxDp;
  // DMC manual: reset stage counters on evolution; persist winRatio (totalWins/totalBattles)
  pet.careMistakes = 0;
  pet.trainCount = 0;
  pet.overfeedCount = 0;
  pet.overfeedExtraMeat = 0;
  pet.sleepDisturbances = 0;
  pet.proteinOverdose = 0;
  pet.injuryCount = 0;
  pet.isInjured = false;
  pet.injuryDosesLeft = 0;
  pet.injuredSinceMs = 0;
  pet.stageBattles = 0;
  pet.stageWins = 0;
  pet.callHungerAtMs = 0;
  pet.callStrengthAtMs = 0;
  pet.callSleepAtMs = 0;
  pet.hungerMissedThisEmpty = false;
  pet.strengthMissedThisEmpty = false;
  pet.emptySinceMs = 0;
  pet.lastEvoId = nextId;

  // Baby I starts hungry right after hatching per DMC manual
  if (sp.stage === STAGE.BABY1) {
    pet.hunger = 0;
    pet.strength = 4;
    pet.callHungerAtMs = nowMs;
  }
  markDiscovered(state, nextId);
}

// Sync real T-Rex 3 steps and award optional +2 DP per 1,000 steps
function syncWatchSteps(state, watchSteps, nowMs = Date.now()) {
  if (typeof watchSteps !== 'number' || watchSteps < 0) return 0;
  const today = dateKeyOf(nowMs);
  let delta = 0;
  if (state.meta.lastStepDateKey !== today) {
    state.meta.lastStepDateKey = today;
    state.meta.lastStepTotal = watchSteps;
    delta = watchSteps;
  } else if (watchSteps >= state.meta.lastStepTotal) {
    delta = watchSteps - state.meta.lastStepTotal;
    state.meta.lastStepTotal = watchSteps;
  } else {
    state.meta.lastStepTotal = watchSteps;
  }

  if (delta > 0 && state.settings.stepDpEnabled && !state.active.isDead && !state.active.isFrozen) {
    const sp = getSpecies(state.active.speciesId);
    state.meta.stepDpRemainder += delta;
    const chunks = Math.floor(state.meta.stepDpRemainder / 1000);
    if (chunks > 0) {
      state.meta.stepDpRemainder %= 1000;
      if (sp.maxDp > 0) {
        state.active.dp = Math.min(sp.maxDp, state.active.dp + chunks * 2);
      }
    }
  }
  return delta;
}

// Advance simulation cleanly in slices (safe for offline catch-up up to 72h)
function tickTime(state, nowMs = Date.now(), watchSteps = null, rng = null) {
  if (watchSteps !== null) syncWatchSteps(state, watchSteps, nowMs);
  const events = [];
  const pet = state.active;
  let rollIdx = 0;
  const activeRng = typeof rng === 'function' ? rng : () => seededRoll(pet, rollIdx++);

  let elapsed = Math.max(0, nowMs - (state.lastTickMs || nowMs));
  if (elapsed > MAX_CATCHUP_MS) elapsed = MAX_CATCHUP_MS;
  const startMs = nowMs - elapsed;

  if (pet.isDead || pet.isFrozen) {
    state.lastTickMs = nowMs;
    return events;
  }

  // Handle egg 8s hatch directly if fast elapsed
  const speed = state.settings.speedMultiplier === 2 ? 2 : 1;
  let cursor = startMs;

  while (cursor < nowMs && !pet.isDead && !pet.isFrozen) {
    const sliceMs = pet.stage === STAGE.EGG ? 2 * 1000 : pet.stage === STAGE.BABY1 ? 10 * 1000 : 5 * MIN_MS;
    const step = Math.min(sliceMs, nowMs - cursor);
    cursor += step;
    const sp = getSpecies(pet.speciesId);

    // 1. Egg hatch
    if (pet.stage === STAGE.EGG) {
      pet.stageElapsedMs += step * speed;
      if (pet.stageElapsedMs >= STAGE_EVO_MS[STAGE.EGG]) {
        const nextId = pet.version === 2 ? 'punimon' : 'botamon';
        applyEvolution(state, nextId, cursor);
        events.push({ type: 'hatch', speciesId: nextId });
        events.push({ type: 'call', kind: 'hunger', reason: '剛孵化肚餓！請餵食' });
      }
      continue;
    }

    // 2. Daily age increment at 08:00+ on new calendar day
    const dk = dateKeyOf(cursor);
    if (dk !== pet.lastAgeDateKey && new Date(cursor).getHours() >= 8) {
      pet.ageDays += 1;
      pet.lastAgeDateKey = dk;
    }

    // 3. Sleep & Wake cycle
    const sleepOffset = (state.settings && Number(state.settings.sleepOffsetHours)) || 0;
    const shouldSleep = isScheduledSleepHour(sp, cursor, sleepOffset) && cursor >= (pet.disturbedUntilMs || 0);
    if (shouldSleep && !pet.isSleeping) {
      pet.isSleeping = true;
      pet.sleepStartedMs = cursor;
      // Trigger sleep call once per day if lights still on
      if (!pet.lightsOff && pet.sleepCallSentDateKey !== dk) {
        pet.callSleepAtMs = cursor;
        pet.sleepCallSentDateKey = dk;
        events.push({ type: 'call', kind: 'sleep', reason: '要睡覺啦！請關燈' });
      }
    } else if (!shouldSleep && pet.isSleeping) {
      // Woke up at 08:00 — full 8h sleep restores full DP
      if (pet.lightsOff && cursor - pet.sleepStartedMs >= 7 * HOUR_MS && sp.maxDp > 0) {
        pet.dp = sp.maxDp;
      }
      pet.isSleeping = false;
      pet.lightsOff = false;
      pet.callSleepAtMs = 0;
    }

    let mistakeAddedThisTick = false;

    // Check sleep call 1-hour expiry -> Care Mistake (+1 max per tick)
    if (pet.callSleepAtMs && !pet.lightsOff && cursor - pet.callSleepAtMs >= HOUR_MS) {
      pet.callSleepAtMs = 0;
      if (!mistakeAddedThisTick) {
        pet.careMistakes += 1;
        mistakeAddedThisTick = true;
        events.push({ type: 'mistake', reason: '未關燈睡覺' });
      }
    }

    // 4. Hunger, Strength & Poop only decay while awake
    if (!pet.isSleeping) {
      const hungerIntervalMs = sp.hungerMin * MIN_MS;
      pet.hungerProgressMs += step;
      while (pet.hungerProgressMs >= hungerIntervalMs) {
        pet.hungerProgressMs -= hungerIntervalMs;
        if (pet.overfeedBuffer > 0) {
          pet.overfeedBuffer -= 1;
        } else if (pet.hunger > 0) {
          pet.hunger -= 1;
          pet.overfeedExtraMeat = 0;
          if (pet.hunger === 0) {
            pet.callHungerAtMs = cursor;
            pet.hungerMissedThisEmpty = false;
            if (!pet.emptySinceMs) pet.emptySinceMs = cursor;
            events.push({ type: 'call', kind: 'hunger', reason: '肚餓了！請餵食' });
          }
        } else if (!pet.hungerMissedThisEmpty && !pet.callHungerAtMs) {
          // Only call once per empty-hunger cycle (avoids runaway M accumulation)
          pet.callHungerAtMs = cursor;
          events.push({ type: 'call', kind: 'hunger', reason: '依然肚餓！請快餵食' });
        }
      }

      const strIntervalMs = sp.strengthMin * MIN_MS;
      pet.strengthProgressMs += step;
      while (pet.strengthProgressMs >= strIntervalMs) {
        pet.strengthProgressMs -= strIntervalMs;
        if (pet.strength > 0) {
          pet.strength -= 1;
          if (pet.strength === 0) {
            pet.callStrengthAtMs = cursor;
            pet.strengthMissedThisEmpty = false;
            if (!pet.emptySinceMs) pet.emptySinceMs = cursor;
            events.push({ type: 'call', kind: 'strength', reason: '筋力歸零！請餵蛋白或訓練' });
          }
        } else if (!pet.strengthMissedThisEmpty && !pet.callStrengthAtMs) {
          // Only call once per empty-strength cycle (avoids runaway M accumulation)
          pet.callStrengthAtMs = cursor;
          events.push({ type: 'call', kind: 'strength', reason: '筋力仍為零！請訓練' });
        }
      }

      // Poop accumulation (8 poops -> Injured)
      const poopIntervalMs = STAGE_POOP_MS[sp.stage];
      if (poopIntervalMs) {
        pet.poopProgressMs += step;
        while (pet.poopProgressMs >= poopIntervalMs) {
          pet.poopProgressMs -= poopIntervalMs;
          if (pet.poopCount < 8) {
            pet.poopCount += 1;
            if (pet.poopCount === 4 || pet.poopCount === 6) {
              events.push({ type: 'call', kind: 'poop', reason: `大便 x${pet.poopCount}！請快沖水` });
            }
            if (pet.poopCount >= 8) {
              injurePet(pet, cursor, activeRng);
              events.push({ type: 'injured', reason: '累積 8 坨大便' });
            }
          }
        }
      }
    }

    // 5. Hunger / Strength Call 10-min expiry -> at most +1 Care Mistake per call window
    const hungerExpired = !!(pet.callHungerAtMs && pet.hunger === 0 && cursor - pet.callHungerAtMs >= 10 * MIN_MS);
    const strengthExpired = !!(pet.callStrengthAtMs && pet.strength === 0 && cursor - pet.callStrengthAtMs >= 10 * MIN_MS);
    if (hungerExpired) {
      pet.callHungerAtMs = 0;
      pet.hungerMissedThisEmpty = true;
    }
    if (strengthExpired) {
      pet.callStrengthAtMs = 0;
      pet.strengthMissedThisEmpty = true;
    }
    if ((hungerExpired || strengthExpired) && !mistakeAddedThisTick) {
      pet.careMistakes += 1;
      mistakeAddedThisTick = true;
      events.push({
        type: 'mistake',
        reason: hungerExpired && strengthExpired
          ? '空腹與筋力歸零逾時'
          : hungerExpired
            ? '空腹逾時'
            : '筋力歸零逾時',
      });
    }

    // 6. Starvation / Untreated Injury Death Checks
    if (pet.hunger > 0 && pet.strength > 0) {
      pet.emptySinceMs = 0;
    } else if (pet.emptySinceMs && cursor - pet.emptySinceMs >= 12 * HOUR_MS) {
      killPet(pet, '空腹或虛弱逾 12 小時', activeRng);
      events.push({ type: 'death', reason: pet.deathReason });
      break;
    }

    if (pet.isInjured && pet.injuredSinceMs && cursor - pet.injuredSinceMs >= 6 * HOUR_MS) {
      killPet(pet, '受傷逾 6 小時未治療', activeRng);
      events.push({ type: 'death', reason: pet.deathReason });
      break;
    }

    // 7. Evolution timer (ticks even during sleep per DMC Color manual; paused in Cold Mode)
    pet.stageElapsedMs += step * speed;
    const reqMs = STAGE_EVO_MS[sp.stage];
    if (reqMs && pet.stageElapsedMs >= reqMs) {
      const res = pickNaturalEvolution(pet, activeRng);
      if (res.died) {
        killPet(pet, res.reason, activeRng);
        events.push({ type: 'death', reason: pet.deathReason });
        break;
      } else if (res.nextId) {
        applyEvolution(state, res.nextId, cursor);
        events.push({ type: 'evolve', speciesId: res.nextId });
      } else {
        // Did not qualify for evolution; reset check window for 24h retry or hold
        pet.stageElapsedMs = reqMs - 6 * HOUR_MS;
      }
    } else if ((sp.stage === STAGE.ULTIMATE || sp.stage === STAGE.ULTRA) && pet.stageElapsedMs >= 48 * HOUR_MS && pet.careMistakes > 10) {
      killPet(pet, '究極體照顧失誤超過 10 次', activeRng);
      events.push({ type: 'death', reason: pet.deathReason });
      break;
    }
  }

  state.lastTickMs = nowMs;
  return events;
}

// === ACTIONS ===

function feedMeat(state, nowMs = Date.now()) {
  const pet = state.active;
  if (pet.isDead || pet.isFrozen || pet.stage === STAGE.EGG) return { ok: false, msg: '目前無法餵食' };
  disturbSleepIfNeeded(pet, nowMs);

  if (pet.hunger < 4) {
    pet.hunger = Math.min(4, pet.hunger + 1);
    pet.weight = Math.min(99, pet.weight + 1);
    pet.callHungerAtMs = 0;
    pet.hungerMissedThisEmpty = false;
    pet.overfeedExtraMeat = 0;
    return { ok: true, overfed: false, msg: `餵食肉！飽足 ${pet.hunger}/4` };
  }

  // Overfeed mechanic: up to 10 extra meats past 4 hearts, then refuses -> Overfeed +1
  if (pet.overfeedExtraMeat < 10) {
    pet.overfeedExtraMeat += 1;
    pet.weight = Math.min(99, pet.weight + 1);
    if (pet.overfeedExtraMeat === 10) {
      pet.overfeedCount += 1;
      pet.overfeedBuffer = 1;
      return { ok: true, overfed: true, msg: `滿腹拒食！(滿腹 O=${pet.overfeedCount})` };
    }
    return { ok: true, overfed: false, msg: `加餐 (${pet.overfeedExtraMeat}/10)` };
  }
  return { ok: false, refused: true, msg: '搖頭拒食！等肚餓先再餵' };
}

function feedProtein(state, nowMs = Date.now()) {
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);
  if (pet.isDead || pet.isFrozen || pet.stage === STAGE.EGG) return { ok: false, msg: '目前無法餵食' };
  disturbSleepIfNeeded(pet, nowMs);

  pet.strength = Math.min(4, pet.strength + 1);
  pet.weight = Math.min(99, pet.weight + 2);
  pet.callStrengthAtMs = 0;
  pet.strengthMissedThisEmpty = false;
  pet.proteinCount += 1;

  let dpAdded = 0;
  if (pet.proteinCount % 4 === 0) {
    if (sp.maxDp > 0 && pet.dp < sp.maxDp) {
      pet.dp += 1;
      dpAdded = 1;
    }
    pet.proteinOverdose = Math.min(7, pet.proteinOverdose + 1);
  }
  return {
    ok: true,
    dpAdded,
    msg: dpAdded ? `蛋白質！DP +1 (過量 ${pet.proteinOverdose}/7)` : `蛋白質！筋力 ${pet.strength}/4`,
  };
}

function cleanPoop(state) {
  const pet = state.active;
  if (pet.isDead || pet.isFrozen) return { ok: false, msg: '冷凍或已死亡' };
  const cleaned = pet.poopCount;
  pet.poopCount = 0;
  return { ok: true, cleaned, msg: cleaned > 0 ? `沖走 ${cleaned} 坨大便！` : '已經好乾淨！' };
}

function healPet(state) {
  const pet = state.active;
  if (pet.isDead || pet.isFrozen) return { ok: false, msg: '目前無法治療' };
  if (!pet.isInjured) return { ok: false, msg: '身體健康！' };
  pet.injuryDosesLeft = Math.max(0, pet.injuryDosesLeft - 1);
  if (pet.injuryDosesLeft <= 0) {
    pet.isInjured = false;
    pet.injuredSinceMs = 0;
    return { ok: true, cured: true, msg: '治療完成！恢復健康' };
  }
  return { ok: true, cured: false, dosesLeft: pet.injuryDosesLeft, msg: `已給藥，仲需 ${pet.injuryDosesLeft} 次治療` };
}

function toggleLights(state, nowMs = Date.now()) {
  const pet = state.active;
  if (pet.isDead || pet.isFrozen) return { ok: false, msg: '目前無法開關燈' };
  pet.lightsOff = !pet.lightsOff;
  if (pet.lightsOff) {
    pet.callSleepAtMs = 0;
    if (pet.isSleeping && !pet.sleepStartedMs) pet.sleepStartedMs = nowMs;
    return { ok: true, lightsOff: true, msg: '已關燈蓋被 💤' };
  }
  return { ok: true, lightsOff: false, msg: '已開燈 💡' };
}

function toggleColdMode(state, nowMs = Date.now()) {
  const pet = state.active;
  if (pet.isDead || pet.stage === STAGE.EGG) return { ok: false, msg: '蛋或墳墓無法冷凍' };
  pet.isFrozen = !pet.isFrozen;
  state.lastTickMs = nowMs;
  if (pet.isFrozen) {
    pet.callHungerAtMs = 0;
    pet.callStrengthAtMs = 0;
    pet.callSleepAtMs = 0;
    return { ok: true, isFrozen: true, msg: '已放入冰箱冷凍 ❄️（狀態暫停）' };
  }
  return { ok: true, isFrozen: false, msg: '已解除冷凍 ☀️' };
}

// === BACKUP SLOT (SINGLE-WATCH VER.1 + VER.2!) ===

function backupAndSwap(state, newEggVersion = 2, nowMs = Date.now()) {
  const cur = state.active;
  if (cur.isDead || cur.stage === STAGE.EGG) {
    return { ok: false, msg: '孵化後先可以存入備份槽' };
  }

  // Freeze current pet into backup
  const toStore = {
    ...cur,
    isFrozen: true,
    callHungerAtMs: 0,
    callStrengthAtMs: 0,
    callSleepAtMs: 0,
  };

  if (!state.backup) {
    state.backup = toStore;
    state.active = createPetSlot(newEggVersion, nowMs, false);
    state.lastTickMs = nowMs;
    return { ok: true, swapped: false, msg: `已備份！孵化 Ver.${newEggVersion} 新蛋` };
  }

  // Swap with existing backup (DMC manual: retrieved pet starts with 0 hunger & 0 strength)
  const restored = {
    ...state.backup,
    isFrozen: false,
    hunger: 0,
    strength: 0,
    callHungerAtMs: nowMs,
    callStrengthAtMs: nowMs,
    emptySinceMs: nowMs,
  };
  state.backup = toStore;
  state.active = restored;
  state.lastTickMs = nowMs;
  return { ok: true, swapped: true, msg: `已切換為 ${getSpecies(restored.speciesId).nameZh}（記得餵食！）` };
}

// === SINGLE-WATCH JOGRESS (BlitzGreymon + CresGarurumon -> Omegamon Alter-S) ===

function canJogress(state) {
  if (!state.active || !state.backup || state.active.isDead || state.active.isFrozen) return false;
  const sp = getSpecies(state.active.speciesId);
  return !!(sp.jogressPartner && sp.jogressPartner === state.backup.speciesId && sp.jogressResult);
}

function triggerJogress(state, nowMs = Date.now()) {
  if (!canJogress(state)) {
    return { ok: false, msg: '需主位與備份為電光暴龍獸＋偃月加魯魯獸' };
  }
  const sp = getSpecies(state.active.speciesId);
  applyEvolution(state, sp.jogressResult, nowMs);
  return {
    ok: true,
    speciesId: sp.jogressResult,
    msg: `合體進化！${getSpecies(sp.jogressResult).nameZh} 誕生！`,
  };
}

// === TRAINING (Ver.1 High/Low 5-round & Ver.2 Power Meter) ===

function getNextV1TrainPattern(state) {
  const idx = (state.meta.v1TrainIdx || 0) % V1_TRAIN_PATTERNS.length;
  return { idx, pattern: V1_TRAIN_PATTERNS[idx] };
}

function finishV1Training(state, choicesStr, nowMs = Date.now()) {
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);
  if (pet.isDead || pet.isFrozen || pet.stage === STAGE.EGG) return { ok: false, msg: '目前無法訓練' };
  disturbSleepIfNeeded(pet, nowMs);

  const { pattern } = getNextV1TrainPattern(state);
  state.meta.v1TrainIdx = ((state.meta.v1TrainIdx || 0) + 1) % V1_TRAIN_PATTERNS.length;

  let hits = 0;
  for (let i = 0; i < 5; i += 1) {
    if (choicesStr[i] === pattern[i]) hits += 1;
  }
  const success = hits >= 3;
  pet.trainCount += 1;
  pet.weight = Math.max(sp.minWeight, pet.weight - 1);
  if (success) {
    pet.strength = Math.min(4, pet.strength + 1);
    pet.callStrengthAtMs = 0;
    pet.strengthMissedThisEmpty = false;
  }
  return {
    ok: true,
    success,
    hits,
    pattern,
    trainCount: pet.trainCount,
    effortHearts: getEffortHearts(pet),
    msg: success ? `命中 ${hits}/5！訓練成功（筋力+1）` : `命中 ${hits}/5 失敗（仍計入努力）`,
  };
}

function finishV2Training(state, meterPct, nowMs = Date.now()) {
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);
  if (pet.isDead || pet.isFrozen || pet.stage === STAGE.EGG) return { ok: false, msg: '目前無法訓練' };
  disturbSleepIfNeeded(pet, nowMs);

  const success = meterPct >= 88;
  pet.trainCount += 1;
  pet.weight = Math.max(sp.minWeight, pet.weight - 1);
  if (success) {
    pet.strength = Math.min(4, pet.strength + 1);
    pet.callStrengthAtMs = 0;
    pet.strengthMissedThisEmpty = false;
  }
  return {
    ok: true,
    success,
    meterPct,
    trainCount: pet.trainCount,
    effortHearts: getEffortHearts(pet),
    msg: success ? `力量 ${meterPct}% 擊破沙包！（筋力+1）` : `力量 ${meterPct}% 未擊破（仍計入努力）`,
  };
}

// === DMC BATTLE & QUEST MODE ===

function calcHitRate(playerPower, playerAttr, enemyPower, enemyAttr) {
  const denom = Math.max(1, playerPower + enemyPower);
  const base = (playerPower * 100) / denom;
  const adv = getAttrAdvantage(playerAttr, enemyAttr);
  return clamp(Math.round(base + adv), 5, 95);
}

// Resolve one single DMC battle (First to 3 hits wins!)
function resolveSingleBattle(state, enemy, nowMs = Date.now(), rng = Math.random) {
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);
  if (pet.isDead || pet.isFrozen) return { ok: false, msg: '目前無法出戰' };
  if (sp.stage < STAGE.CHILD) return { ok: false, msg: '需成長期以上先可出戰' };
  if (pet.isInjured) return { ok: false, msg: '受傷中！請先治療' };
  if (pet.dp < 1) return { ok: false, msg: 'DP 體力不足！（睡覺/蛋白質/行路回復）' };

  disturbSleepIfNeeded(pet, nowMs);
  pet.dp = Math.max(0, pet.dp - 1);
  pet.weight = Math.max(sp.minWeight, pet.weight - 2);

  const playerPower = getEffectivePower(pet);
  const enemyPower = enemy.power;
  const pHit = calcHitRate(playerPower, sp.attr, enemyPower, enemy.attr);
  const eHit = calcHitRate(enemyPower, enemy.attr, playerPower, sp.attr);

  let pHits = 0;
  let eHits = 0;
  const log = [];
  for (let turn = 1; turn <= 20 && pHits < 3 && eHits < 3; turn += 1) {
    const pLand = rng() * 100 < pHit;
    const eLand = rng() * 100 < eHit;
    if (pLand) pHits += 1;
    if (eLand) eHits += 1;
    log.push({ turn, pLand, eLand, pHits, eHits });
  }
  const win = pHits > eHits || (pHits === eHits && rng() * 100 < pHit);

  pet.stageBattles += 1;
  pet.totalBattles += 1;
  state.meta.totalBattles += 1;
  const newBgUnlocks = [];
  if (win) {
    pet.stageWins += 1;
    pet.totalWins += 1;
    state.meta.totalWins += 1;
    if (state.meta.totalWins >= 10 && !state.meta.unlockedBgs.includes('d1')) {
      unlockBackground(state, 'd1');
      newBgUnlocks.push('d1');
    }
    if (state.meta.totalWins >= 100 && !state.meta.unlockedBgs.includes('d1_gold')) {
      unlockBackground(state, 'd1_gold');
      newBgUnlocks.push('d1_gold');
    }
  }

  // DMC manual injury check: 20% on win; 10% + 10% * proteinOverdose on loss (max 80%)
  const injRate = win ? 20 : Math.min(80, 10 + 10 * (pet.proteinOverdose || 0));
  let injuredNow = false;
  if (rng() * 100 < injRate) {
    injurePet(pet, nowMs, rng);
    injuredNow = true;
  }

  return {
    ok: true,
    win,
    playerPower,
    enemyPower,
    pHit,
    eHit,
    pHits,
    eHits,
    log,
    injuredNow,
    died: pet.isDead,
    enemy,
    newBgUnlocks,
    msg: win ? `勝利！(命中率 ${pHit}%)` : `落敗… (命中率 ${pHit}%)`,
  };
}

// Run full Quest Area (must beat all rounds consecutively without losing!)
function runQuestArea(state, questVersion, areaNum, nowMs = Date.now(), rng = Math.random) {
  const area = getQuestArea(questVersion, areaNum);
  const clearedKey = questVersion === 2 ? 'v2Cleared' : 'v1Cleared';
  if (areaNum > (state.quests[clearedKey] || 0) + 1) {
    return { ok: false, msg: `請先通關 Area ${areaNum - 1}` };
  }

  const results = [];
  for (let i = 0; i < area.rounds.length; i += 1) {
    const r = resolveSingleBattle(state, area.rounds[i], nowMs, rng);
    if (!r.ok) {
      return { ok: false, results, msg: r.msg };
    }
    results.push(r);
    if (!r.win || r.died || state.active.isInjured) {
      return {
        ok: true,
        cleared: false,
        area,
        results,
        stoppedAtRound: i + 1,
        msg: !r.win
          ? `第 ${i + 1} 戰落敗，須由頭再挑戰 ${area.label}`
          : `第 ${i + 1} 戰後受傷，中止 ${area.label}（請先治療）`,
      };
    }
  }

  // Cleared full area!
  let unlockedBg = null;
  if (areaNum > (state.quests[clearedKey] || 0)) {
    state.quests[clearedKey] = areaNum;
    if (area.unlockBg) {
      unlockBackground(state, area.unlockBg);
      unlockedBg = area.unlockBg;
    }
  }

  return {
    ok: true,
    cleared: true,
    area,
    results,
    unlockedBg,
    msg: unlockedBg
      ? `🎉 ${area.label} 通關！解鎖背景「${BACKGROUNDS[unlockedBg].nameZh}」`
      : `🎉 ${area.label} 通關！`,
  };
}

// Hatch new egg after death (keeping discovered Dex, cleared Quests, unlocked BGs & Backup!)
function rebirth(state, version = 1, nowMs = Date.now()) {
  const useTraited = !!(state.active && state.active.traitedEggDrop);
  state.active = createPetSlot(version, nowMs, useTraited);
  state.lastTickMs = nowMs;
  return {
    ok: true,
    traitedEgg: useTraited,
    msg: useTraited
      ? `✨ 獲得特徵蛋！Ver.${version} 新生命降臨（永久戰鬥力加成）`
      : `孵化 Ver.${version} 新數碼蛋！`,
  };
}

function getWatchfaceSnapshot(state, nowMs = Date.now()) {
  const pet = state.active;
  const sp = getSpecies(pet.speciesId);
  const cleared = pet.version === 2 ? state.quests.v2Cleared : state.quests.v1Cleared;
  const jogReady = canJogress(state);
  const alertInfo = getAlertInfo(pet, jogReady);
  return {
    version: pet.version,
    speciesId: pet.speciesId,
    nameZh: sp.nameZh,
    stage: sp.stage,
    stageName: STAGE_NAMES[sp.stage] || '',
    attr: sp.attr,
    hunger: pet.hunger,
    strength: pet.strength,
    dp: pet.dp,
    maxDp: sp.maxDp,
    poopCount: pet.poopCount,
    isSick: pet.isInjured ? 1 : 0,
    isSleeping: pet.isSleeping ? 1 : 0,
    isFrozen: pet.isFrozen ? 1 : 0,
    isDead: pet.isDead ? 1 : 0,
    deathReason: pet.deathReason || '',
    hasAlert: hasActiveCall(pet) || pet.isInjured || pet.poopCount >= 4 ? 1 : 0,
    alertKind: alertInfo.kind,
    alertLabel: alertInfo.label,
    winRate: getWinRatio(pet),
    zoneIndex: cleared,
    zoneName: `V${pet.version} A${Math.min(8, cleared + 1)}`,
    selectedBg: state.settings.selectedBg,
    timePhase: getTimeOfDayPhase(nowMs),
    canJogress: jogReady ? 1 : 0,
    stageElapsedMs: pet.stageElapsedMs || 0,
    speedMultiplier: state.settings && state.settings.speedMultiplier === 2 ? 2 : 1,
  };
}

// === BEHAVIOR STATE MACHINE (Shared by Watch App & Watchface) ===

function createBehaviorState(initialFacing = 1) {
  return {
    mode: 'walk',
    x: 0,
    y: 0,
    facing: initialFacing < 0 ? -1 : 1,
    dir: initialFacing < 0 ? -1 : 1,
    ticksLeft: 6,
    phase: 0,
    frame: 0,
    heartTicks: 0,
    heartY: 0,
  };
}

function triggerHappyBehavior(beh, ticks = 6) {
  if (!beh) return beh;
  beh.mode = 'happy';
  beh.ticksLeft = Math.max(4, ticks);
  beh.phase = 0;
  beh.heartTicks = Math.max(6, ticks);
  beh.heartY = 0;
  return beh;
}

function stepBehavior(beh, pet, opts = {}, rng = Math.random) {
  const b = beh || createBehaviorState();
  const minX = Number.isFinite(opts.minX) ? opts.minX : -48;
  const maxX = Number.isFinite(opts.maxX) ? opts.maxX : 48;
  const walkStep = Number.isFinite(opts.walkStep) ? opts.walkStep : 12;
  const dashStep = Number.isFinite(opts.dashStep) ? opts.dashStep : 22;
  const hopMax = Number.isFinite(opts.hopMax) ? opts.hopMax : 12;
  const avoidSide = opts.avoidSide === 'left' ? 'left' : 'right';

  b.phase += 1;
  if (b.heartTicks > 0) {
    b.heartTicks -= 1;
    b.heartY = -(Math.min(20, (b.heartY < 0 ? -b.heartY : 0) + 4));
  } else {
    b.heartY = 0;
  }

  const isDead = !!(pet && pet.isDead);
  const isFrozen = !!(pet && pet.isFrozen);
  const isEgg = !!(pet && pet.stage === STAGE.EGG);
  const isSleeping = !!(pet && pet.isSleeping);
  const isInjured = !!(pet && (pet.isInjured || pet.isSick));
  const poopCount = (pet && pet.poopCount) || 0;
  const hasCall = !!(
    pet &&
    (pet.callHungerAtMs ||
      pet.callStrengthAtMs ||
      (pet.callSleepAtMs && !pet.lightsOff) ||
      pet.alertKind === 'hunger' ||
      pet.alertKind === 'strength')
  );

  // Forced terminal / paused states
  if (isDead) {
    b.mode = 'dead';
    b.x = 0;
    b.y = 0;
    b.frame = 0;
    b.heartTicks = 0;
    b.heartY = 0;
    return b;
  }
  if (isFrozen) {
    b.mode = 'frozen';
    b.x = 0;
    b.y = 0;
    b.frame = 0;
    b.heartTicks = 0;
    b.heartY = 0;
    return b;
  }
  if (isEgg) {
    b.mode = 'egg';
    b.frame = b.frame === 0 ? 1 : 0;
    b.x = b.frame === 0 ? -4 : 4;
    b.y = 0;
    b.facing = b.frame === 0 ? -1 : 1;
    return b;
  }
  if (isSleeping) {
    b.mode = 'sleep';
    b.x = 0;
    const slowBeat = b.phase % 4 < 2 ? 0 : 1;
    b.frame = slowBeat;
    b.y = slowBeat ? 1 : 0;
    return b;
  }

  // Cheerful happy burst (from petting / step milestone / evolution)
  if (b.mode === 'happy' && b.ticksLeft > 0) {
    const seq = [
      -hopMax,
      0,
      -Math.round(hopMax * 0.85),
      0,
      -Math.round(hopMax * 0.45),
      0,
    ];
    const idx = (6 - Math.min(6, b.ticksLeft)) % seq.length;
    b.y = seq[idx];
    b.frame = b.y < 0 ? 1 : 0;
    if (b.ticksLeft % 2 === 0) b.facing = -b.facing;
    b.ticksLeft -= 1;
    if (b.ticksLeft === 0) {
      b.mode = 'idle';
      b.ticksLeft = 3;
      b.y = 0;
    }
    return b;
  }

  // State-driven reactive behaviors
  if (isInjured) {
    b.mode = 'sick';
    b.frame = b.phase % 3 === 0 ? 1 : 0;
    const step = Math.max(4, Math.round(walkStep * 0.4));
    if (b.phase % 2 === 0) {
      b.x += b.dir * step;
      if (b.x >= maxX) {
        b.x = maxX;
        b.dir = -1;
      } else if (b.x <= minX) {
        b.x = minX;
        b.dir = 1;
      }
      b.facing = b.dir;
    }
    b.y = b.frame === 1 ? -2 : 0;
    return b;
  }

  if (hasCall) {
    b.mode = 'alert';
    b.frame = b.frame === 0 ? 1 : 0;
    const shake = b.frame === 0 ? -4 : 4;
    b.x = clamp((b.x > maxX - 6 ? maxX - 6 : b.x < minX + 6 ? minX + 6 : Math.round(b.x / 2)) + shake, minX, maxX);
    b.y = b.frame === 1 ? -4 : 0;
    if (b.phase % 4 === 0) b.facing = -b.facing;
    return b;
  }

  if (poopCount >= 4) {
    b.mode = 'avoid_poop';
    b.frame = b.frame === 0 ? 1 : 0;
    const lo = avoidSide === 'left' ? Math.max(8, minX) : minX;
    const hi = avoidSide === 'left' ? maxX : Math.min(-8, maxX);
    const step = Math.max(6, Math.round(walkStep * 0.75));
    b.x += b.dir * step;
    if (b.x >= hi) {
      b.x = hi;
      b.dir = -1;
    } else if (b.x <= lo) {
      b.x = lo;
      b.dir = 1;
    }
    b.facing = b.dir;
    b.y = b.frame === 1 ? -3 : 0;
    return b;
  }

  // Normal autonomous behavior machine: walk / idle / hop / dash
  if (b.ticksLeft <= 0 || !['walk', 'idle', 'hop', 'dash'].includes(b.mode)) {
    const r = rng();
    if (r < 0.45) {
      b.mode = 'walk';
      b.ticksLeft = 5 + Math.floor(rng() * 5);
      if (rng() < 0.35) b.dir = -b.dir;
    } else if (r < 0.68) {
      b.mode = 'idle';
      b.ticksLeft = 3 + Math.floor(rng() * 3);
    } else if (r < 0.85) {
      b.mode = 'hop';
      b.ticksLeft = 4;
    } else {
      b.mode = 'dash';
      b.ticksLeft = 3 + Math.floor(rng() * 3);
      if (rng() < 0.5) b.dir = -b.dir;
    }
  }

  b.frame = b.frame === 0 ? 1 : 0;
  b.ticksLeft -= 1;

  if (b.mode === 'idle') {
    b.y = 0;
    if (b.ticksLeft === 2 && rng() < 0.6) {
      b.facing = -b.facing;
    }
  } else if (b.mode === 'hop') {
    const seq = [
      -Math.round(hopMax * 0.75),
      0,
      -Math.round(hopMax * 0.65),
      0,
    ];
    const idx = (4 - Math.min(4, b.ticksLeft + 1)) % 4;
    b.y = seq[idx];
    b.frame = b.y < 0 ? 1 : 0;
    if (b.ticksLeft === 1) b.facing = -b.facing;
  } else if (b.mode === 'dash') {
    b.x += b.dir * dashStep;
    if (b.x >= maxX) {
      b.x = maxX;
      b.dir = -1;
    } else if (b.x <= minX) {
      b.x = minX;
      b.dir = 1;
    }
    b.facing = b.dir;
    b.y = b.frame === 1 ? -Math.round(hopMax * 0.55) : 0;
  } else {
    // walk
    b.x += b.dir * walkStep;
    if (b.x >= maxX) {
      b.x = maxX;
      b.dir = -1;
    } else if (b.x <= minX) {
      b.x = minX;
      b.dir = 1;
    }
    b.facing = b.dir;
    b.y = b.frame === 1 ? -4 : 0;
  }

  return b;
}

// Resolve Plan C sprite asset path with egg safety & left/right facing fallback
function resolveSpriteSrc(speciesId, opts = {}) {
  const id = typeof speciesId === 'string' && speciesId ? speciesId : 'greymon';
  const isEgg = id.indexOf('egg_') === 0 || opts.stage === 0;
  const facing = opts.facing < 0 ? -1 : 1;
  const side = facing < 0 ? 'l' : '';
  const frame = opts.frame ? 1 : 0;
  const pose = opts.pose || '';

  if (isEgg) {
    return `sprites/${id}_${side}${frame}.png`;
  }
  if (pose === 'atk') {
    return facing < 0 ? `sprites/${id}_latk.png` : `sprites/${id}_atk.png`;
  }
  if (pose === 'happy') {
    return `sprites/${id}_hap.png`;
  }
  if (pose === 'sleep') {
    return `sprites/${id}_slp.png`;
  }
  return `sprites/${id}_${side}${frame}.png`;
}

// Shared PvP Battle Code & Deterministic Duel Module (DMC1 / DMCR)
// Works in Node, Browser WebView (via sync_android.mjs bundle), and Zepp OS.


const PVP_STAGE_BONUS = [0, 0, 0, 8, 18, 30, 42, 55];
const PVP_WEB_BASE = 'https://aps19esec2-oss.github.io/trex3-digivice/pvp.html';
const PVP_SCHEME_BASE = 'digivice://pvp';
const HASH_SALT = 'DMC_PVP_V1_2026';

// Pure-JS UTF-8 base64url encoder/decoder (works without Buffer / TextEncoder)
function utf8ToBytes(str) {
  const out = [];
  for (let i = 0; i < str.length; i += 1) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        cp = ((cp - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (cp < 0x80) {
      out.push(cp);
    } else if (cp < 0x800) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f),
      );
    }
  }
  return out;
}

function bytesToUtf8(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0) {
      const b1 = bytes[i++] || 0;
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0) {
      const b1 = bytes[i++] || 0;
      const b2 = bytes[i++] || 0;
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else {
      const b1 = bytes[i++] || 0;
      const b2 = bytes[i++] || 0;
      const b3 = bytes[i++] || 0;
      const cp = ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      const adj = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
    }
  }
  return out;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function base64UrlEncode(str) {
  const bytes = utf8ToBytes(str);
  let res = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    res += B64_CHARS[(n >> 18) & 63];
    res += B64_CHARS[(n >> 12) & 63];
    if (i + 1 < bytes.length) res += B64_CHARS[(n >> 6) & 63];
    if (i + 2 < bytes.length) res += B64_CHARS[n & 63];
  }
  return res;
}

function base64UrlDecode(input) {
  const clean = String(input || '').replace(/[^A-Za-z0-9\-_]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = B64_CHARS.indexOf(clean[i + 1]);
    const c2 = i + 2 < clean.length ? B64_CHARS.indexOf(clean[i + 2]) : -1;
    const c3 = i + 3 < clean.length ? B64_CHARS.indexOf(clean[i + 3]) : -1;
    if (c0 < 0 || c1 < 0) return null;
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) bytes.push(((c2 & 3) << 6) | c3);
  }
  return bytesToUtf8(bytes);
}

// FNV-1a 32-bit salted checksum -> 6 hex chars
function fnvHex6(payload) {
  const s = HASH_SALT + ':' + payload;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) & 0xffffff).toString(16).padStart(6, '0');
}

// Deterministic seeded PRNG (mulberry32)
function makeSeededRng(seed) {
  let t = (Number(seed) >>> 0) || 0x12345678;
  return function next() {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function sanitizeNick(nick) {
  return String(nick || '')
    .replace(/[|\r\n\t]/g, ' ')
    .trim()
    .slice(0, 12);
}

function clampLegalPower(speciesId, rawPower) {
  const sp = getSpecies(speciesId);
  const bonus = PVP_STAGE_BONUS[sp.stage] || 0;
  const minPw = Math.max(1, Number(sp.basePower) || 1);
  const maxPw = minPw + bonus * 2;
  const p = Number(rawPower);
  if (!Number.isFinite(p)) return minPw;
  return Math.max(minPw, Math.min(maxPw, Math.round(p)));
}

function extractPvpCode(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  // Try URL query param ?c= or &c=
  const urlMatch = text.match(/[?&](?:c|code)=([^&#\s]+)/i);
  if (urlMatch) {
    try {
      const dec = decodeURIComponent(urlMatch[1]);
      if (/^DMC[1R]:/i.test(dec)) return dec.trim();
    } catch (_) {}
  }
  // Extract inline code from WhatsApp/chat share text
  const inline = text.match(/(DMC[1R]:[A-Za-z0-9\-_]+-[0-9a-fA-F]{6})/);
  return inline ? inline[1] : text;
}

function makePvpShareUrl(code) {
  return `${PVP_WEB_BASE}?c=${encodeURIComponent(code)}`;
}

function makePvpDeepLink(code) {
  return `${PVP_SCHEME_BASE}?c=${encodeURIComponent(code)}`;
}

function encodeFighterCode(state, opts = {}) {
  const pet = state && state.active;
  if (!pet) return { ok: false, msg: '找不到目前數碼獸' };
  const sp = getSpecies(pet.speciesId);
  if (pet.isDead) return { ok: false, msg: '已壽終無法產生戰書' };
  if (sp.stage < STAGE.CHILD) return { ok: false, msg: '需進化至成長期以上先可對戰！' };

  const power = getEffectivePower(pet);
  const ver = pet.version === 2 ? 2 : 1;
  const wins = Math.max(0, Math.round(pet.totalWins || 0));
  const battles = Math.max(wins, Math.round(pet.totalBattles || 0));
  const winRate = getWinRatio(pet);
  const seed = Number.isInteger(opts.seed) && opts.seed > 0
    ? (opts.seed % 999999) + 1
    : (Math.floor(Math.random() * 900000) + 100000);
  const nick = sanitizeNick(opts.nick || (state.settings && state.settings.trainerName) || '');
  const payload = [1, pet.speciesId, power, ver, wins, battles, seed, nick].join('|');
  const b64 = base64UrlEncode(payload);
  const chk = fnvHex6(b64);
  const code = `DMC1:${b64}-${chk}`;

  return {
    ok: true,
    type: 'challenge',
    code,
    shareUrl: makePvpShareUrl(code),
    deepLink: makePvpDeepLink(code),
    fighter: {
      speciesId: pet.speciesId,
      nameZh: sp.nameZh,
      stage: sp.stage,
      attr: sp.attr,
      power,
      ver,
      wins,
      battles,
      winRate,
      seed,
      nick,
    },
  };
}

function encodeResultCode(report) {
  if (!report || !report.challengerId || !report.defenderId) {
    return { ok: false, msg: '戰報資料不完整' };
  }
  const cPw = clampLegalPower(report.challengerId, report.challengerPower);
  const dPw = clampLegalPower(report.defenderId, report.defenderPower);
  const seed = Math.max(1, Math.round(Number(report.seed) || 1));
  const cWin = report.challengerWin ? 1 : 0;
  const cHits = Math.max(0, Math.min(3, Math.round(report.challengerHits || 0)));
  const dHits = Math.max(0, Math.min(3, Math.round(report.defenderHits || 0)));
  const cNick = sanitizeNick(report.challengerNick || '');
  const dNick = sanitizeNick(report.defenderNick || '');
  const friendly = report.friendly ? 1 : 0;
  const payload = [1, report.challengerId, cPw, report.defenderId, dPw, seed, cWin, cHits, dHits, friendly, cNick, dNick].join('|');
  const b64 = base64UrlEncode(payload);
  const chk = fnvHex6(b64);
  const code = `DMCR:${b64}-${chk}`;
  return {
    ok: true,
    type: 'report',
    code,
    shareUrl: makePvpShareUrl(code),
  };
}

function decodePvpCode(raw) {
  const code = extractPvpCode(raw);
  const m = code.match(/^(DMC1|DMCR):([A-Za-z0-9\-_]+)-([0-9a-fA-F]{6})$/);
  if (!m) return { ok: false, msg: '代碼格式唔正確（應以 DMC1: 或 DMCR: 開頭）' };
  const [, prefix, b64, chk] = m;
  const expected = fnvHex6(b64);
  if (chk.toLowerCase() !== expected.toLowerCase()) {
    return { ok: false, msg: '對戰碼校驗失敗（可能有抄錯或被改動）' };
  }
  const decoded = base64UrlDecode(b64);
  if (!decoded) return { ok: false, msg: '對戰碼解碼失敗' };
  const parts = decoded.split('|');

  if (prefix === 'DMC1') {
    if (parts.length < 7) return { ok: false, msg: '對戰碼欄位不完整' };
    const speciesId = parts[1];
    const sp = getSpecies(speciesId);
    if (!sp || sp.id !== speciesId || sp.stage < STAGE.CHILD) {
      return { ok: false, msg: '無效的對手數碼獸品種' };
    }
    const power = clampLegalPower(speciesId, parts[2]);
    const ver = parts[3] === '2' ? 2 : 1;
    const wins = Math.max(0, Math.round(Number(parts[4]) || 0));
    const battles = Math.max(wins, Math.round(Number(parts[5]) || 0));
    const seed = Math.max(1, Math.round(Number(parts[6]) || 1));
    const nick = sanitizeNick(parts.slice(7).join('|'));
    const winRate = battles > 0 ? Math.round((wins * 100) / battles) : 0;
    return {
      ok: true,
      type: 'challenge',
      code,
      fighter: {
        speciesId,
        nameZh: sp.nameZh,
        stage: sp.stage,
        attr: sp.attr,
        power,
        rawPower: Math.round(Number(parts[2]) || power),
        clamped: Math.round(Number(parts[2]) || power) !== power,
        ver,
        wins,
        battles,
        winRate,
        seed,
        nick,
      },
    };
  }

  // DMCR (battle report reply)
  if (parts.length < 10) return { ok: false, msg: '戰報碼欄位不完整' };
  const cId = parts[1];
  const dId = parts[3];
  const cSp = getSpecies(cId);
  const dSp = getSpecies(dId);
  if (!cSp || cSp.id !== cId || !dSp || dSp.id !== dId) {
    return { ok: false, msg: '戰報碼內含無效數碼獸' };
  }
  const cPower = clampLegalPower(cId, parts[2]);
  const dPower = clampLegalPower(dId, parts[4]);
  const seed = Math.max(1, Math.round(Number(parts[5]) || 1));
  const friendly = parts[9] === '1';
  const cNick = sanitizeNick(parts[10] || '');
  const dNick = sanitizeNick(parts.slice(11).join('|') || '');

  // Re-simulate deterministically using seed so report cannot lie about result!
  const replay = simulateSeededDuel(cId, cPower, dId, dPower, seed);
  return {
    ok: true,
    type: 'report',
    code,
    report: {
      challengerId: cId,
      challengerName: cSp.nameZh,
      challengerAttr: cSp.attr,
      challengerPower: cPower,
      challengerNick: cNick,
      defenderId: dId,
      defenderName: dSp.nameZh,
      defenderAttr: dSp.attr,
      defenderPower: dPower,
      defenderNick: dNick,
      seed,
      friendly,
      challengerWin: replay.pWin,
      challengerHits: replay.pHits,
      defenderHits: replay.eHits,
      pHit: replay.pHit,
      eHit: replay.eHit,
      log: replay.log,
    },
  };
}

// Pure deterministic 3-hit duel replay (challenger = seat p, defender = seat e)
function simulateSeededDuel(cId, cPower, dId, dPower, seed) {
  const cSp = getSpecies(cId);
  const dSp = getSpecies(dId);
  const rng = makeSeededRng(seed);
  const pHit = calcHitRate(cPower, cSp.attr, dPower, dSp.attr);
  const eHit = calcHitRate(dPower, dSp.attr, cPower, cSp.attr);
  let pHits = 0;
  let eHits = 0;
  const log = [];
  for (let turn = 1; turn <= 20 && pHits < 3 && eHits < 3; turn += 1) {
    const pLand = rng() * 100 < pHit;
    const eLand = rng() * 100 < eHit;
    if (pLand) pHits += 1;
    if (eLand) eHits += 1;
    log.push({ turn, pLand, eLand, pHits, eHits });
  }
  const pWin = pHits > eHits || (pHits === eHits && rng() * 100 < pHit);
  return { pWin, pHits, eHits, pHit, eHit, log };
}

/**
 * Resolve a PvP battle between current player (defender/accepter) and decoded challenger.
 * Returns normalized player-perspective result (`res.win`, `res.pHits`, `res.eHits`, `res.log`)
 * PLUS `res.reportCode` (DMCR:...) to send right back to the challenger!
 */
function resolvePvpDuel(state, challenger, opts = {}) {
  const pet = state && state.active;
  if (!pet) return { ok: false, msg: '找不到目前數碼獸' };
  const mySp = getSpecies(pet.speciesId);
  if (pet.isDead || pet.isFrozen) return { ok: false, msg: '目前無法出戰' };
  if (mySp.stage < STAGE.CHILD) return { ok: false, msg: '需成長期以上先可出戰！' };

  const friendly = !!opts.friendly;
  const nowMs = opts.nowMs || Date.now();
  const cSp = getSpecies(challenger.speciesId);
  const myPower = getEffectivePower(pet);
  const seed = Math.max(1, Math.round(Number(challenger.seed) || 1));

  // Always compute duel in canonical order (challenger -> seat p, defender -> seat e)
  // so both players get the EXACT same battle log when DMCR is replayed!
  const canonical = simulateSeededDuel(
    challenger.speciesId,
    challenger.power,
    pet.speciesId,
    myPower,
    seed,
  );

  // Flip perspective to defender (current player = left side on screen)
  const myWin = !canonical.pWin;
  const myHits = canonical.eHits;
  const oppHits = canonical.pHits;
  const myHitRate = canonical.eHit;
  const oppHitRate = canonical.pHit;
  const log = canonical.log.map((step) => ({
    turn: step.turn,
    pLand: step.eLand,
    eLand: step.pLand,
    pHits: step.eHits,
    eHits: step.pHits,
  }));

  let injuredNow = false;
  let newBgUnlocks = [];
  if (!friendly) {
    if (pet.isInjured) return { ok: false, msg: '受傷中！請先醫治（或改選友誼切磋）' };
    if (pet.dp < 1) return { ok: false, msg: 'DP 體力不足！（或改選友誼切磋）' };

    // Use resolveSingleBattle for official DP cost / stat counters / unlock / injury rules,
    // then override the battle outcome/log with our canonical deterministic duel so DMCR matches 100%!
    const enemy = {
      enemyId: challenger.speciesId,
      attr: cSp.attr,
      power: challenger.power,
      isBoss: false,
    };
    const prevWins = pet.totalWins;
    const official = resolveSingleBattle(state, enemy, nowMs, makeSeededRng(seed ^ 0x5a5a5a));
    if (!official.ok) return official;

    // Align win counters strictly to canonical outcome if RNG differed
    if (official.win !== myWin) {
      if (myWin) {
        pet.stageWins += 1;
        pet.totalWins += 1;
        state.meta.totalWins += 1;
      } else {
        pet.stageWins = Math.max(0, pet.stageWins - 1);
        pet.totalWins = Math.max(prevWins, pet.totalWins - 1);
        state.meta.totalWins = Math.max(0, state.meta.totalWins - 1);
      }
    }
    injuredNow = !!official.injuredNow;
    newBgUnlocks = official.newBgUnlocks || [];
  }

  const myNick = sanitizeNick(opts.myNick || (state.settings && state.settings.trainerName) || '');
  const reportObj = {
    challengerId: challenger.speciesId,
    challengerPower: challenger.power,
    challengerNick: challenger.nick || '',
    defenderId: pet.speciesId,
    defenderPower: myPower,
    defenderNick: myNick,
    seed,
    friendly,
    challengerWin: canonical.pWin,
    challengerHits: canonical.pHits,
    defenderHits: canonical.eHits,
  };
  const encodedReport = encodeResultCode(reportObj);

  return {
    ok: true,
    friendly,
    win: myWin,
    playerPower: myPower,
    enemyPower: challenger.power,
    pHit: myHitRate,
    eHit: oppHitRate,
    pHits: myHits,
    eHits: oppHits,
    log,
    injuredNow,
    died: !!pet.isDead,
    newBgUnlocks,
    enemy: {
      enemyId: challenger.speciesId,
      nameZh: cSp.nameZh,
      attr: cSp.attr,
      power: challenger.power,
      nick: challenger.nick || '',
    },
    seed,
    reportCode: encodedReport.ok ? encodedReport.code : '',
    reportShareUrl: encodedReport.ok ? encodedReport.shareUrl : '',
    msg: myWin
      ? `${friendly ? '[友誼] ' : ''}勝利！(${myHits}-${oppHits})`
      : `${friendly ? '[友誼] ' : ''}落敗… (${myHits}-${oppHits})`,
  };
}

global.DMC = {
  STAGE, STAGE_NAMES, STAGE_EVO_MS, ATTR_NAMES,
  SPECIES, SPECIES_ORDER, DEX_SPECIES, getSpecies,
  BACKGROUNDS, BG_ORDER, QUEST_AREAS_V1, QUEST_AREAS_V2,
  getQuestAreas, getQuestArea, getTimeOfDayPhase, resolveBgAsset,
  createInitialState, hydrateState, tickTime,
  feedMeat, feedProtein, cleanPoop, healPet,
  toggleLights, toggleColdMode, backupAndSwap,
  canJogress, triggerJogress, getAlertInfo,
  getEffortHearts, getWinRatio, getEffectivePower,
  getNextV1TrainPattern, finishV1Training, finishV2Training,
  resolveSingleBattle, unlockBackground, rebirth,
  getSleepWindow, isScheduledSleepHour,
  createBehaviorState, triggerHappyBehavior, stepBehavior, resolveSpriteSrc,
  makeSeededRng, extractPvpCode, makePvpShareUrl, makePvpDeepLink,
  encodeFighterCode, encodeResultCode, decodePvpCode,
  simulateSeededDuel, resolvePvpDuel
};
})(window);
