// Digital Monster COLOR (DMC) Ver.1 & Ver.2 — 35 Unique Digimon + 2 Digi-Eggs
// Authentic attributes, evolution requirements, DP, Base Power, sleep schedules & heal doses

export const STAGE = {
  EGG: 0,
  BABY1: 1,
  BABY2: 2,
  CHILD: 3,
  ADULT: 4,
  PERFECT: 5,
  ULTIMATE: 6,
  ULTRA: 7, // VI+ Jogress (Omegamon Alter-S)
};

export const STAGE_NAMES = {
  0: '數碼蛋',
  1: '幼年期 I',
  2: '幼年期 II',
  3: '成長期',
  4: '成熟期',
  5: '完全體',
  6: '究極體',
  7: '合體究極',
};

export const ATTR = {
  FR: 'Fr', // 自由
  VA: 'Va', // 疫苗
  DA: 'Da', // 資料
  VI: 'Vi', // 病毒
};

export const ATTR_NAMES = {
  Fr: '自由',
  Va: '疫苗',
  Da: '資料',
  Vi: '病毒',
};

// DMC Color official attribute advantage: +5% / -5% hitrate
// Va > Vi > Da > Va; Fr = 0
export function getAttrAdvantage(attackerAttr, defenderAttr) {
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
export const STAGE_EVO_MS = {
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
export const STAGE_POWER_BONUS = {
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
export const STAGE_POOP_MS = {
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
export const SPECIES = {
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
    basePower: 25, maxDp: 20, hungerMin: 48, strengthMin: 48, bedHour: 20, minWeight: 20, healDoses: 1,
    evolvesTo: ['greymon', 'devimon', 'meramon', 'tyranomon', 'numemon'],
  },
  betamon: {
    id: 'betamon', ver: 1, stage: 3, attr: 'Vi',
    nameZh: '比特獸', nameEn: 'Betamon',
    basePower: 20, maxDp: 20, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 20, healDoses: 1,
    evolvesTo: ['devimon', 'meramon', 'airdramon', 'seadramon', 'numemon'],
  },
  greymon: {
    id: 'greymon', ver: 1, stage: 4, attr: 'Va',
    nameZh: '暴龍獸', nameEn: 'Greymon',
    basePower: 65, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 21, minWeight: 30, healDoses: 1,
    evolvesTo: ['metalgreymon_vi'],
  },
  tyranomon: {
    id: 'tyranomon', ver: 1, stage: 4, attr: 'Da',
    nameZh: '巨龍獸', nameEn: 'Tyranomon',
    basePower: 55, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 22, minWeight: 20, healDoses: 2,
    evolvesTo: ['mamemon'],
  },
  devimon: {
    id: 'devimon', ver: 1, stage: 4, attr: 'Vi',
    nameZh: '惡魔獸', nameEn: 'Devimon',
    basePower: 60, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 40, healDoses: 1,
    evolvesTo: ['metalgreymon_vi'],
  },
  meramon: {
    id: 'meramon', ver: 1, stage: 4, attr: 'Da',
    nameZh: '火焰獸', nameEn: 'Meramon',
    basePower: 50, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 23, minWeight: 18, healDoses: 2,
    evolvesTo: ['mamemon'],
  },
  airdramon: {
    id: 'airdramon', ver: 1, stage: 4, attr: 'Va',
    nameZh: '飛龍獸', nameEn: 'Airdramon',
    basePower: 60, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 20, healDoses: 1,
    evolvesTo: ['metalgreymon_vi'],
  },
  seadramon: {
    id: 'seadramon', ver: 1, stage: 4, attr: 'Da',
    nameZh: '海龍獸', nameEn: 'Seadramon',
    basePower: 50, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 22, minWeight: 20, healDoses: 2,
    evolvesTo: ['mamemon'],
  },
  numemon: {
    id: 'numemon', ver: 1, stage: 4, attr: 'Vi',
    nameZh: '鼻涕獸', nameEn: 'Numemon',
    basePower: 35, maxDp: 25, hungerMin: 38, strengthMin: 38, bedHour: 23, minWeight: 10, healDoses: 3,
    evolvesTo: ['monzaemon'],
  },
  metalgreymon_vi: {
    id: 'metalgreymon_vi', ver: 1, stage: 5, attr: 'Vi',
    nameZh: '機械暴龍獸', nameEn: 'MetalGreymon',
    basePower: 115, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 40, healDoses: 1,
    evolvesTo: ['blitzgreymon'],
  },
  mamemon: {
    id: 'mamemon', ver: 1, stage: 5, attr: 'Da',
    nameZh: '豆豆獸', nameEn: 'Mamemon',
    basePower: 105, maxDp: 40, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 5, healDoses: 2,
    evolvesTo: ['banchomamemon'],
  },
  monzaemon: {
    id: 'monzaemon', ver: 1, stage: 5, attr: 'Va',
    nameZh: '熊仔獸', nameEn: 'Monzaemon',
    basePower: 100, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 21, minWeight: 40, healDoses: 1,
    evolvesTo: ['shinmonzaemon'],
  },
  blitzgreymon: {
    id: 'blitzgreymon', ver: 1, stage: 6, attr: 'Vi',
    nameZh: '電光暴龍獸', nameEn: 'BlitzGreymon',
    basePower: 165, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 45, healDoses: 1,
    jogressPartner: 'cresgarurumon', jogressResult: 'omegamon_alters',
    evolvesTo: ['omegamon_alters'],
  },
  banchomamemon: {
    id: 'banchomamemon', ver: 1, stage: 6, attr: 'Da',
    nameZh: '番長豆豆獸', nameEn: 'BanchoMamemon',
    basePower: 155, maxDp: 50, hungerMin: 48, strengthMin: 48, bedHour: 22, minWeight: 10, healDoses: 2,
    evolvesTo: [],
  },
  shinmonzaemon: {
    id: 'shinmonzaemon', ver: 1, stage: 6, attr: 'Va',
    nameZh: '真熊仔獸', nameEn: 'ShinMonzaemon',
    basePower: 160, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 21, minWeight: 45, healDoses: 1,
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
    basePower: 25, maxDp: 20, hungerMin: 48, strengthMin: 48, bedHour: 20, minWeight: 20, healDoses: 1,
    evolvesTo: ['kabuterimon', 'angemon', 'garurumon', 'yukidarumon', 'vegimon'],
  },
  elecmon: {
    id: 'elecmon', ver: 2, stage: 3, attr: 'Da',
    nameZh: '艾力獸', nameEn: 'Elecmon',
    basePower: 20, maxDp: 20, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 20, healDoses: 1,
    evolvesTo: ['angemon', 'birdramon', 'yukidarumon', 'whamon', 'vegimon'],
  },
  kabuterimon: {
    id: 'kabuterimon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '比多獸', nameEn: 'Kabuterimon',
    basePower: 65, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 30, healDoses: 1,
    evolvesTo: ['skullgreymon'],
  },
  garurumon: {
    id: 'garurumon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '加魯魯獸', nameEn: 'Garurumon',
    basePower: 55, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 22, minWeight: 20, healDoses: 2,
    evolvesTo: ['metalmamemon'],
  },
  angemon: {
    id: 'angemon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '天使獸', nameEn: 'Angemon',
    basePower: 60, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 21, minWeight: 20, healDoses: 1,
    evolvesTo: ['skullgreymon'],
  },
  yukidarumon: {
    id: 'yukidarumon', ver: 2, stage: 4, attr: 'Da',
    nameZh: '雪人獸', nameEn: 'Yukidarumon',
    basePower: 50, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 30, healDoses: 2,
    evolvesTo: ['metalmamemon'],
  },
  birdramon: {
    id: 'birdramon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '巴多拉獸', nameEn: 'Birdramon',
    basePower: 60, maxDp: 30, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 30, healDoses: 1,
    evolvesTo: ['skullgreymon'],
  },
  whamon: {
    id: 'whamon', ver: 2, stage: 4, attr: 'Va',
    nameZh: '巨鯨獸', nameEn: 'Whamon',
    basePower: 50, maxDp: 30, hungerMin: 48, strengthMin: 48, bedHour: 22, minWeight: 40, healDoses: 2,
    evolvesTo: ['metalmamemon'],
  },
  vegimon: {
    id: 'vegimon', ver: 2, stage: 4, attr: 'Vi',
    nameZh: '鼻屎獸', nameEn: 'Vegimon',
    basePower: 35, maxDp: 25, hungerMin: 38, strengthMin: 38, bedHour: 23, minWeight: 10, healDoses: 3,
    evolvesTo: ['vademon'],
  },
  skullgreymon: {
    id: 'skullgreymon', ver: 2, stage: 5, attr: 'Vi',
    nameZh: '喪屍暴龍獸', nameEn: 'SkullGreymon',
    basePower: 115, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 30, healDoses: 1,
    evolvesTo: ['skullmammon'],
  },
  metalmamemon: {
    id: 'metalmamemon', ver: 2, stage: 5, attr: 'Da',
    nameZh: '金屬豆豆獸', nameEn: 'MetalMamemon',
    basePower: 105, maxDp: 40, hungerMin: 48, strengthMin: 48, bedHour: 21, minWeight: 5, healDoses: 2,
    evolvesTo: ['cresgarurumon'],
  },
  vademon: {
    id: 'vademon', ver: 2, stage: 5, attr: 'Vi',
    nameZh: '宇宙腦魔獸', nameEn: 'Vademon',
    basePower: 100, maxDp: 40, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 20, healDoses: 1,
    evolvesTo: ['ebemon'],
  },
  skullmammon: {
    id: 'skullmammon', ver: 2, stage: 6, attr: 'Va',
    nameZh: '喪屍長毛象獸', nameEn: 'SkullMammon',
    basePower: 165, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 45, healDoses: 1,
    evolvesTo: [],
  },
  cresgarurumon: {
    id: 'cresgarurumon', ver: 2, stage: 6, attr: 'Da',
    nameZh: '偃月加魯魯獸', nameEn: 'CresGarurumon',
    basePower: 165, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 35, healDoses: 1,
    jogressPartner: 'blitzgreymon', jogressResult: 'omegamon_alters',
    evolvesTo: ['omegamon_alters'],
  },
  ebemon: {
    id: 'ebemon', ver: 2, stage: 6, attr: 'Vi',
    nameZh: '外星獸', nameEn: 'Ebemon',
    basePower: 155, maxDp: 50, hungerMin: 59, strengthMin: 59, bedHour: 23, minWeight: 25, healDoses: 1,
    unlockBg: 'anniv_25',
    evolvesTo: [],
  },

  // ================== SHARED JOGRESS VI+ ==================
  omegamon_alters: {
    id: 'omegamon_alters', ver: 0, stage: 7, attr: 'Vi',
    nameZh: '奧米加獸 Alter-S', nameEn: 'Omegamon Alter-S',
    basePower: 210, maxDp: 60, hungerMin: 59, strengthMin: 59, bedHour: 22, minWeight: 50, healDoses: 1,
    evolvesTo: [],
  },
};

export const SPECIES_ORDER = [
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

export const DEX_SPECIES = SPECIES_ORDER.filter((id) => id !== 'egg_v1' && id !== 'egg_v2');

export function getSpecies(id) {
  return SPECIES[id] || SPECIES.botamon;
}

// Evaluate natural DMC Ver.1 / Ver.2 evolution target
export function pickNaturalEvolution(pet, rng = Math.random) {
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

    // DMC manual rule: 5+ Care Mistakes at Stage IV/V evolution deadline -> death
    if (M >= 5) {
      return { nextId: null, died: true, reason: '照顧失誤過多 (5+)' };
    }
    return { nextId: null, died: false };
  }

  return { nextId: null, died: false };
}
