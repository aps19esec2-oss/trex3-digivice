// Digital Monster COLOR (DMC) Ver.1 & Ver.2 Deterministic Engine
// Pure JS (Zero DOM/Zepp API dependencies) — shared across T-Rex 3 Watch App & Web Simulator

import {
  STAGE,
  STAGE_NAMES,
  STAGE_EVO_MS,
  STAGE_POWER_BONUS,
  STAGE_POOP_MS,
  SPECIES,
  DEX_SPECIES,
  getSpecies,
  getAttrAdvantage,
  pickNaturalEvolution,
} from './species.js';
import { getQuestArea, getTimeOfDayPhase, BACKGROUNDS } from './quests.js';

export const SCHEMA_VERSION = 2;

// Exact DMC Ver.1 10-round repeating training pattern (H = High / A, L = Low / B)
// Matches Google Sheet 基本操作說明 ①–⑩ order:
// ① ABBAB, ② AAABA, ③ BBAAB, ④ ABBBA, ⑤ BAABB,
// ⑥ BABAB, ⑦ ABAAA, ⑧ BBBAA, ⑨ ABABB, ⑩ BABBA
export const V1_TRAIN_PATTERNS = [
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

export function createPetSlot(version = 1, nowMs = Date.now(), traitedEgg = false) {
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

export function createInitialState(version = 1, nowMs = Date.now()) {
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

export function hydrateState(raw, nowMs = Date.now()) {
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

export function markDiscovered(state, speciesId) {
  if (!speciesId || speciesId === 'egg_v1' || speciesId === 'egg_v2') return;
  if (!state.meta.discovered.includes(speciesId)) {
    state.meta.discovered.push(speciesId);
  }
  const sp = getSpecies(speciesId);
  if (sp.unlockBg && !state.meta.unlockedBgs.includes(sp.unlockBg)) {
    state.meta.unlockedBgs.push(sp.unlockBg);
  }
}

export function unlockBackground(state, bgId) {
  if (bgId && BACKGROUNDS[bgId] && !state.meta.unlockedBgs.includes(bgId)) {
    state.meta.unlockedBgs.push(bgId);
  }
}

export function getEffortHearts(pet) {
  return Math.min(4, Math.floor((pet.trainCount || 0) / 4));
}

export function getWinRatio(pet) {
  const b = pet.totalBattles || 0;
  if (b <= 0) return 0;
  return Math.round(((pet.totalWins || 0) * 100) / b);
}

export function getEffectivePower(pet) {
  const sp = getSpecies(pet.speciesId);
  const bonus = STAGE_POWER_BONUS[sp.stage] || 0;
  let pw = sp.basePower;
  if (pet.strength >= 4) pw += bonus;
  if (pet.traitedEgg) pw += bonus;
  return pw;
}

export function getSleepWindow(species, sleepOffsetHours = 0) {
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

export function isScheduledSleepHour(species, nowMs, sleepOffsetHours = 0) {
  if (!species || species.bedHour >= 24) return false;
  const off = Number.isFinite(Number(sleepOffsetHours))
    ? clamp(Math.round(Number(sleepOffsetHours)), -4, 4)
    : 0;
  const hr = ((new Date(nowMs).getHours() - off) % 24 + 24) % 24;
  // All Digimon wake up at shifted 08:00 AM
  return hr >= species.bedHour || hr < 8;
}

export function hasActiveCall(pet) {
  return !!(pet.callHungerAtMs || pet.callStrengthAtMs || pet.callSleepAtMs);
}

export function getAlertInfo(pet, canJogressFlag = false) {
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
export function syncWatchSteps(state, watchSteps, nowMs = Date.now()) {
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
export function tickTime(state, nowMs = Date.now(), watchSteps = null, rng = null) {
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

export function feedMeat(state, nowMs = Date.now()) {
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

export function feedProtein(state, nowMs = Date.now()) {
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

export function cleanPoop(state) {
  const pet = state.active;
  if (pet.isDead || pet.isFrozen) return { ok: false, msg: '冷凍或已死亡' };
  const cleaned = pet.poopCount;
  pet.poopCount = 0;
  return { ok: true, cleaned, msg: cleaned > 0 ? `沖走 ${cleaned} 坨大便！` : '已經好乾淨！' };
}

export function healPet(state) {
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

export function toggleLights(state, nowMs = Date.now()) {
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

export function toggleColdMode(state, nowMs = Date.now()) {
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

export function backupAndSwap(state, newEggVersion = 2, nowMs = Date.now()) {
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

export function canJogress(state) {
  if (!state.active || !state.backup || state.active.isDead || state.active.isFrozen) return false;
  const sp = getSpecies(state.active.speciesId);
  return !!(sp.jogressPartner && sp.jogressPartner === state.backup.speciesId && sp.jogressResult);
}

export function triggerJogress(state, nowMs = Date.now()) {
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

export function getNextV1TrainPattern(state) {
  const idx = (state.meta.v1TrainIdx || 0) % V1_TRAIN_PATTERNS.length;
  return { idx, pattern: V1_TRAIN_PATTERNS[idx] };
}

export function finishV1Training(state, choicesStr, nowMs = Date.now()) {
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

export function finishV2Training(state, meterPct, nowMs = Date.now()) {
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

export function calcHitRate(playerPower, playerAttr, enemyPower, enemyAttr) {
  const denom = Math.max(1, playerPower + enemyPower);
  const base = (playerPower * 100) / denom;
  const adv = getAttrAdvantage(playerAttr, enemyAttr);
  return clamp(Math.round(base + adv), 5, 95);
}

// Resolve one single DMC battle (First to 3 hits wins!)
export function resolveSingleBattle(state, enemy, nowMs = Date.now(), rng = Math.random) {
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
export function runQuestArea(state, questVersion, areaNum, nowMs = Date.now(), rng = Math.random) {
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
export function rebirth(state, version = 1, nowMs = Date.now()) {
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

export function getWatchfaceSnapshot(state, nowMs = Date.now()) {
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

export function createBehaviorState(initialFacing = 1) {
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

export function triggerHappyBehavior(beh, ticks = 6) {
  if (!beh) return beh;
  beh.mode = 'happy';
  beh.ticksLeft = Math.max(4, ticks);
  beh.phase = 0;
  beh.heartTicks = Math.max(6, ticks);
  beh.heartY = 0;
  return beh;
}

export function stepBehavior(beh, pet, opts = {}, rng = Math.random) {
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
export function resolveSpriteSrc(speciesId, opts = {}) {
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
