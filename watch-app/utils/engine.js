// Pure deterministic Digivice game engine (zero DOM / zero Zepp OS imports)
import { SPECIES, getSpecies, getAttrMultiplier } from './species.js';
import { ZONES, getZone } from './zones.js';

export const SAVE_VERSION = 1;
const SLICE_MIN = 15;
const MAX_CATCHUP_MIN = 72 * 60; // 72 hours cap for QuickJS safety

function addUnique(list, value) {
  if (list.indexOf(value) === -1) {
    list.push(value);
  }
}

export function createInitialState(eggId = 'egg_flame', nowMs = Date.now(), watchSteps = 0) {
  const validEgg = SPECIES[eggId] && SPECIES[eggId].stage === 0 ? eggId : 'egg_flame';
  return {
    version: SAVE_VERSION,
    speciesId: validEgg,
    eggChoice: validEgg,
    hatchedAtMs: nowMs,
    stageStartedAtMs: nowMs,
    lastTickMs: nowMs,
    ageMinutes: 0,
    stageMinutes: 0,
    hunger: 3,
    strength: 3,
    weight: 5,
    dp: 20,
    maxDp: 20,
    effort: 0,
    mealsSincePoop: 0,
    poopCount: 0,
    isSick: false,
    sickMinutes: 0,
    sickDosesNeeded: 0,
    lightsOff: false,
    isSleeping: false,
    careMistakes: 0,
    stageMistakes: 0,
    trainCount: 0,
    stageTrain: 0,
    totalBattles: 0,
    totalWins: 0,
    stageBattles: 0,
    stageWins: 0,
    totalSteps: 0,
    stageSteps: 0,
    stepEvoCredit: 0,
    lastWatchSteps: Math.max(0, Math.floor(watchSteps || 0)),
    currentZone: 0,
    unlockedZone: 0,
    zoneSteps: 0,
    clearedBosses: [],
    lastEncounterStepMark: 0,
    pendingEncounter: null,
    evoReadyTarget: null,
    discovered: [validEgg],
    alive: true,
    careAlert: false,
    hungerZeroMin: 0,
    poopFullMin: 0,
    lightsBadMin: 0,
    decayHungerMin: 0,
    decayStrMin: 0,
    poopTimerMin: 0,
    heartRate: 72,
    lastEventMsg: '歡迎來到 T-Rex 暴龍機！',
  };
}

export function hydrateState(raw, nowMs = Date.now()) {
  if (!raw || typeof raw !== 'object' || !SPECIES[raw.speciesId]) {
    return createInitialState('egg_flame', nowMs, 0);
  }
  const base = createInitialState(raw.eggChoice || 'egg_flame', nowMs, raw.lastWatchSteps || 0);
  const merged = Object.assign({}, base, raw);
  if (!Array.isArray(merged.discovered)) merged.discovered = [merged.speciesId];
  if (!Array.isArray(merged.clearedBosses)) merged.clearedBosses = [];
  addUnique(merged.discovered, merged.speciesId);
  return merged;
}

export function isBedtime(species, hour) {
  const s = species.sleepHour;
  const w = species.wakeHour;
  if (s === w) return false;
  if (s > w) {
    return hour >= s || hour < w;
  }
  return hour >= s && hour < w;
}

function getWinRate(wins, battles) {
  if (!battles || battles <= 0) return 0;
  return Math.round((wins / battles) * 100);
}

function meetsEvolutionReq(state, req) {
  if (!req) return true;
  if (typeof req.maxMistakes === 'number' && state.stageMistakes > req.maxMistakes) return false;
  if (typeof req.minMistakes === 'number' && state.stageMistakes < req.minMistakes) return false;
  if (typeof req.minTrain === 'number' && state.stageTrain < req.minTrain) return false;
  if (typeof req.minWins === 'number' && state.stageWins < req.minWins) return false;
  if (typeof req.minSteps === 'number' && state.stageSteps < req.minSteps) return false;
  if (typeof req.minBosses === 'number' && state.clearedBosses.length < req.minBosses) return false;
  if (typeof req.minWinRate === 'number') {
    const rate = getWinRate(state.stageWins, state.stageBattles);
    if (rate < req.minWinRate) return false;
  }
  return true;
}

export function evaluateEvolution(state) {
  if (!state.alive) {
    state.evoReadyTarget = null;
    return null;
  }
  const sp = getSpecies(state.speciesId);
  if (!sp.evolutions || sp.evolutions.length === 0) {
    state.evoReadyTarget = null;
    return null;
  }
  if (state.stageMinutes < sp.evoMinutes) {
    return null;
  }
  for (let i = 0; i < sp.evolutions.length; i += 1) {
    const evo = sp.evolutions[i];
    if (meetsEvolutionReq(state, evo.req)) {
      state.evoReadyTarget = evo.targetId;
      return evo.targetId;
    }
  }
  return null;
}

function updateCareAlert(state) {
  state.careAlert = Boolean(
    state.alive &&
      (state.hunger <= 0 ||
        state.poopCount >= 4 ||
        state.isSick ||
        state.evoReadyTarget ||
        (state.isSleeping && !state.lightsOff))
  );
}

export function addSteps(state, deltaSteps) {
  const delta = Math.max(0, Math.floor(deltaSteps || 0));
  if (delta <= 0) {
    return { ok: true, msgZh: '沒有新步數', triggered: null, state };
  }
  const zone = getZone(state.currentZone);
  state.totalSteps += delta;
  state.stageSteps += delta;
  state.zoneSteps += delta;

  // Walking accelerates evolution: every 500 steps adds +15 effective stageMinutes
  if (state.alive) {
    const prevCredit = state.stepEvoCredit || 0;
    const totalCreditSteps = prevCredit + delta;
    const chunks = Math.floor(totalCreditSteps / 500);
    state.stepEvoCredit = totalCreditSteps % 500;
    if (chunks > 0) {
      state.stageMinutes += chunks * 15;
    }
  }

  let triggered = null;
  const sp = getSpecies(state.speciesId);
  const canEncounter = state.alive && sp.stage >= 1 && !state.isSleeping;
  if (canEncounter) {
    if (state.zoneSteps >= zone.stepsRequired) {
      if (!state.pendingEncounter || state.pendingEncounter.type !== 'boss') {
        state.pendingEncounter = {
          type: 'boss',
          zoneId: zone.id,
          enemyId: zone.bossId,
        };
        state.lastEncounterStepMark = state.zoneSteps;
        triggered = state.pendingEncounter;
        state.lastEventMsg = `BOSS 警告！${zone.nameZh}首領出現！`;
      }
    } else {
      const interval = Math.max(150, Math.round(zone.stepsRequired * 0.35));
      if (!state.pendingEncounter && state.zoneSteps - state.lastEncounterStepMark >= interval) {
        const pool = zone.wildPool;
        const pickIdx = (state.totalSteps + state.zoneSteps) % pool.length;
        state.pendingEncounter = {
          type: 'wild',
          zoneId: zone.id,
          enemyId: pool[pickIdx],
        };
        state.lastEncounterStepMark = state.zoneSteps;
        triggered = state.pendingEncounter;
        const enemy = getSpecies(state.pendingEncounter.enemyId);
        state.lastEventMsg = `遭遇野生 ${enemy.nameZh}！`;
      }
    }
  }

  evaluateEvolution(state);
  updateCareAlert(state);
  return {
    ok: true,
    delta,
    triggered,
    msgZh: triggered ? state.lastEventMsg : `前行 +${delta} 步`,
    state,
  };
}

export function syncWatchSteps(state, currentWatchSteps) {
  if (typeof currentWatchSteps !== 'number' || Number.isNaN(currentWatchSteps) || currentWatchSteps < 0) {
    return { ok: true, delta: 0, triggered: null, state };
  }
  const cur = Math.floor(currentWatchSteps);
  const prev = Math.max(0, Math.floor(state.lastWatchSteps || 0));
  let delta = 0;
  if (cur < prev) {
    // Handle midnight reset safely
    delta = cur;
  } else {
    delta = cur - prev;
  }
  state.lastWatchSteps = cur;
  if (delta > 0) {
    return addSteps(state, delta);
  }
  return { ok: true, delta: 0, triggered: null, state };
}

export function applyOfflineTime(state, nowMs = Date.now(), currentWatchSteps = null) {
  if (typeof currentWatchSteps === 'number') {
    syncWatchSteps(state, currentWatchSteps);
  }
  if (!state.alive) {
    state.lastTickMs = nowMs;
    return { ok: true, elapsedMinutes: 0, state };
  }

  const rawElapsedMin = Math.floor((nowMs - (state.lastTickMs || nowMs)) / 60000);
  if (rawElapsedMin <= 0) {
    evaluateEvolution(state);
    updateCareAlert(state);
    return { ok: true, elapsedMinutes: 0, state };
  }

  const elapsedMin = Math.min(rawElapsedMin, MAX_CATCHUP_MIN);
  let remaining = elapsedMin;
  let simMs = state.lastTickMs || nowMs - elapsedMin * 60000;

  while (remaining > 0 && state.alive) {
    const dt = Math.min(SLICE_MIN, remaining);
    simMs += dt * 60000;
    remaining -= dt;

    const sp = getSpecies(state.speciesId);
    state.ageMinutes += dt;
    state.stageMinutes += dt;

    // Egg stage auto-hatches once timer passes
    if (sp.stage === 0) {
      if (state.stageMinutes >= sp.evoMinutes && sp.evolutions.length > 0) {
        const nextId = sp.evolutions[0].targetId;
        state.speciesId = nextId;
        state.stageMinutes = 0;
        state.stageStartedAtMs = simMs;
        state.hatchedAtMs = simMs;
        state.evoReadyTarget = null;
        addUnique(state.discovered, nextId);
        state.lastEventMsg = `數碼蛋孵化成 ${getSpecies(nextId).nameZh}！`;
      }
      continue;
    }

    const hour = new Date(simMs).getHours();
    const bedtime = isBedtime(sp, hour);

    if (bedtime) {
      if (state.lightsOff) {
        state.isSleeping = true;
        state.lightsBadMin = 0;
        // Rest restores DP
        state.dp = Math.min(state.maxDp, state.dp + 2);
      } else {
        state.isSleeping = true;
        state.lightsBadMin += dt;
        if (state.lightsBadMin > 30) {
          state.careMistakes += 1;
          state.stageMistakes += 1;
          state.lightsBadMin = 0;
        }
      }
      // Sleeping halts hunger/poop decay
      if (state.isSick) {
        state.sickMinutes += dt;
        if (state.sickMinutes >= 360) {
          state.alive = false;
          state.lastEventMsg = `${sp.nameZh} 傷勢過重，化成數碼資料…`;
        }
      }
      continue;
    }

    // Awake time
    state.isSleeping = false;
    state.lightsBadMin = 0;

    const hungerInterval = sp.stage <= 2 ? 45 : 90;
    state.decayHungerMin += dt;
    if (state.decayHungerMin >= hungerInterval) {
      state.decayHungerMin -= hungerInterval;
      if (state.hunger > 0) state.hunger -= 1;
    }

    state.decayStrMin += dt;
    if (state.decayStrMin >= 120) {
      state.decayStrMin -= 120;
      if (state.strength > 0) state.strength -= 1;
    }

    state.poopTimerMin += dt;
    if (state.poopTimerMin >= 150) {
      state.poopTimerMin -= 150;
      if (state.poopCount < 4) {
        state.poopCount += 1;
      }
    }

    // Neglect checks
    if (state.hunger <= 0) {
      state.hungerZeroMin += dt;
      if (state.hungerZeroMin >= 45) {
        state.careMistakes += 1;
        state.stageMistakes += 1;
        state.hungerZeroMin = 0;
      }
    } else {
      state.hungerZeroMin = 0;
    }

    if (state.poopCount >= 4) {
      state.poopFullMin += dt;
      if (state.poopFullMin >= 90) {
        state.poopFullMin = 0;
        state.careMistakes += 1;
        state.stageMistakes += 1;
        if (!state.isSick) {
          state.isSick = true;
          state.sickDosesNeeded = 2;
          state.sickMinutes = 0;
          state.lastEventMsg = `${sp.nameZh} 因為環境污糟生病了！`;
        }
      }
    } else {
      state.poopFullMin = 0;
    }

    if (state.isSick) {
      state.sickMinutes += dt;
      if (state.sickMinutes >= 360) {
        state.alive = false;
        state.lastEventMsg = `${sp.nameZh} 未能及時醫治，返回數碼界…`;
      }
    } else {
      state.sickMinutes = 0;
    }
  }

  state.lastTickMs = nowMs;
  evaluateEvolution(state);
  updateCareAlert(state);
  return { ok: true, elapsedMinutes: elapsedMin, state };
}

export function hatchEgg(state, nowMs = Date.now()) {
  const sp = getSpecies(state.speciesId);
  if (!state.alive || sp.stage !== 0) {
    return { ok: false, msgZh: '而家唔係數碼蛋', anim: 'none', state };
  }
  const nextId = sp.evolutions[0].targetId;
  state.speciesId = nextId;
  state.stageMinutes = 0;
  state.stageStartedAtMs = nowMs;
  state.hatchedAtMs = nowMs;
  state.lastTickMs = nowMs;
  state.evoReadyTarget = null;
  state.hunger = 3;
  state.strength = 3;
  state.dp = 20;
  state.maxDp = 20;
  addUnique(state.discovered, nextId);
  state.lastEventMsg = `孵化成功！${getSpecies(nextId).nameZh} 誕生！`;
  updateCareAlert(state);
  return { ok: true, msgZh: state.lastEventMsg, anim: 'hatch', state };
}

export function feedMeat(state) {
  const sp = getSpecies(state.speciesId);
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  if (sp.stage === 0) return { ok: false, msgZh: '數碼蛋未孵化', anim: 'none', state };
  if (state.isSleeping) return { ok: false, msgZh: '瞓緊覺唔好吵醒佢', anim: 'none', state };
  if (state.hunger >= 4) return { ok: false, msgZh: '已經好飽啦！', anim: 'shake', state };

  state.hunger = Math.min(4, state.hunger + 1);
  state.hungerZeroMin = 0;
  state.weight = Math.min(99, state.weight + 1);
  state.mealsSincePoop += 1;
  if (state.mealsSincePoop >= 4) {
    state.mealsSincePoop = 0;
    if (state.poopCount < 4) state.poopCount += 1;
  }
  state.lastEventMsg = `食咗塊烤肉！飽食 ${state.hunger}/4`;
  updateCareAlert(state);
  return { ok: true, msgZh: state.lastEventMsg, anim: 'eat', state };
}

export function feedProtein(state) {
  const sp = getSpecies(state.speciesId);
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  if (sp.stage === 0) return { ok: false, msgZh: '數碼蛋未孵化', anim: 'none', state };
  if (state.isSleeping) return { ok: false, msgZh: '瞓緊覺唔好吵醒佢', anim: 'none', state };

  const wasFull = state.strength >= 4;
  state.strength = Math.min(4, state.strength + 1);
  state.weight = Math.min(99, state.weight + 2);
  state.dp = Math.min(state.maxDp, state.dp + 4);

  if (wasFull && state.weight >= 35) {
    state.isSick = true;
    state.sickDosesNeeded = Math.max(1, state.sickDosesNeeded);
    state.sickMinutes = 0;
    state.lastEventMsg = '食得太多維他命，肚痛啦！';
    updateCareAlert(state);
    return { ok: true, msgZh: state.lastEventMsg, anim: 'sick', state };
  }

  state.lastEventMsg = `活力 +1！DP ${state.dp}/${state.maxDp}`;
  updateCareAlert(state);
  return { ok: true, msgZh: state.lastEventMsg, anim: 'eat', state };
}

export function completeTraining(state, score0to100) {
  const sp = getSpecies(state.speciesId);
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  if (sp.stage === 0) return { ok: false, msgZh: '先孵化數碼蛋啦', anim: 'none', state };
  if (state.isSleeping) return { ok: false, msgZh: '瞓覺中無法訓練', anim: 'none', state };

  const score = Math.max(0, Math.min(100, Math.round(score0to100 || 0)));
  if (score >= 40) {
    state.strength = Math.min(4, state.strength + 1);
    state.effort = Math.min(99, state.effort + (score >= 85 ? 2 : 1));
    state.trainCount += 1;
    state.stageTrain += 1;
    state.weight = Math.max(5, state.weight - 2);
    state.stageMinutes += 5;
    state.lastEventMsg = score >= 85 ? `完美訓練 ${score}%！活力與努力UP` : `訓練成功 ${score}%！活力 +1`;
    evaluateEvolution(state);
    updateCareAlert(state);
    return { ok: true, success: true, score, msgZh: state.lastEventMsg, anim: 'happy', state };
  }

  state.weight = Math.max(5, state.weight - 1);
  state.lastEventMsg = `集氣得 ${score}%，再加把勁！`;
  updateCareAlert(state);
  return { ok: true, success: false, score, msgZh: state.lastEventMsg, anim: 'shake', state };
}

export function cleanPoop(state) {
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  if (state.poopCount <= 0) {
    return { ok: false, msgZh: '而家好乾淨，唔使沖廁', anim: 'none', state };
  }
  state.poopCount = 0;
  state.poopFullMin = 0;
  state.lastEventMsg = '沖乾淨啦！閃令令 ✨';
  updateCareAlert(state);
  return { ok: true, msgZh: state.lastEventMsg, anim: 'clean', state };
}

export function healPet(state) {
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  if (!state.isSick) {
    return { ok: false, msgZh: '好健康，唔使打針！', anim: 'none', state };
  }
  state.sickDosesNeeded = Math.max(0, (state.sickDosesNeeded || 1) - 1);
  if (state.sickDosesNeeded <= 0) {
    state.isSick = false;
    state.sickMinutes = 0;
    state.lastEventMsg = '醫好啦！回復精神！';
  } else {
    state.lastEventMsg = `打咗一針，仲需 ${state.sickDosesNeeded} 針`;
  }
  updateCareAlert(state);
  return { ok: true, msgZh: state.lastEventMsg, anim: 'heal', state };
}

export function toggleLights(state, nowMs = Date.now()) {
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  state.lightsOff = !state.lightsOff;
  const sp = getSpecies(state.speciesId);
  const hour = new Date(nowMs).getHours();
  if (state.lightsOff && isBedtime(sp, hour)) {
    state.isSleeping = true;
    state.lightsBadMin = 0;
    state.lastEventMsg = '熄燈瞓覺，晚安 💤';
  } else if (state.lightsOff) {
    state.lastEventMsg = '已關燈（未到瞓覺時間）';
  } else {
    state.isSleeping = false;
    state.lastEventMsg = '已開燈 ☀';
  }
  updateCareAlert(state);
  return { ok: true, msgZh: state.lastEventMsg, anim: 'light', state };
}

export function triggerEvolution(state, nowMs = Date.now()) {
  if (!state.alive) return { ok: false, msgZh: '請先重生數碼蛋', anim: 'none', state };
  if (!state.evoReadyTarget) {
    evaluateEvolution(state);
  }
  const targetId = state.evoReadyTarget;
  if (!targetId || !SPECIES[targetId]) {
    return { ok: false, msgZh: '未夠進化條件', anim: 'none', state };
  }
  const oldSp = getSpecies(state.speciesId);
  const newSp = getSpecies(targetId);
  state.speciesId = targetId;
  state.stageMinutes = 0;
  state.stageStartedAtMs = nowMs;
  state.stageMistakes = 0;
  state.stageTrain = 0;
  state.stageBattles = 0;
  state.stageWins = 0;
  state.stageSteps = 0;
  state.maxDp = 20 + newSp.stage * 6;
  state.dp = state.maxDp;
  state.evoReadyTarget = null;
  if (oldSp.stage === 0) {
    state.hatchedAtMs = nowMs;
  }
  addUnique(state.discovered, targetId);
  state.lastEventMsg = `進化成功！${oldSp.nameZh} → ${newSp.nameZh}`;
  updateCareAlert(state);
  return { ok: true, targetId, msgZh: state.lastEventMsg, anim: 'evolve', state };
}

export function selectZone(state, zoneIdx) {
  if (zoneIdx < 0 || zoneIdx >= ZONES.length) {
    return { ok: false, msgZh: '區域不存在', state };
  }
  if (zoneIdx > state.unlockedZone) {
    return { ok: false, msgZh: '請先擊敗上一區 BOSS 解鎖', state };
  }
  if (state.currentZone === zoneIdx) {
    return { ok: true, msgZh: `已喺 ${getZone(zoneIdx).nameZh}`, state };
  }
  state.currentZone = zoneIdx;
  state.zoneSteps = 0;
  state.lastEncounterStepMark = 0;
  state.pendingEncounter = null;
  state.lastEventMsg = `出發前往 ${getZone(zoneIdx).nameZh}！`;
  return { ok: true, msgZh: state.lastEventMsg, state };
}

export function rebirth(state, eggId = 'egg_flame', nowMs = Date.now()) {
  const discovered = Array.isArray(state.discovered) ? state.discovered.slice() : [];
  const clearedBosses = Array.isArray(state.clearedBosses) ? state.clearedBosses.slice() : [];
  const unlockedZone = state.unlockedZone || 0;
  const totalSteps = state.totalSteps || 0;
  const lastWatchSteps = state.lastWatchSteps || 0;
  const next = createInitialState(eggId, nowMs, lastWatchSteps);
  addUnique(discovered, next.speciesId);
  next.discovered = discovered;
  next.clearedBosses = clearedBosses;
  next.unlockedZone = unlockedZone;
  next.currentZone = Math.min(unlockedZone, state.currentZone || 0);
  next.totalSteps = totalSteps;
  next.lastEventMsg = `已重置為 ${getSpecies(next.speciesId).nameZh}！圖鑑保留`;
  return { ok: true, msgZh: next.lastEventMsg, anim: 'hatch', state: next };
}

// === Battle Subsystem ===

function computeFighterStats(species, effortBonus = 0, scale = 1.0) {
  return {
    id: species.id,
    nameZh: species.nameZh,
    stage: species.stage,
    attr: species.attr,
    hp: Math.max(30, Math.round((species.hp + effortBonus * 4) * scale)),
    atk: Math.max(8, Math.round((species.atk + effortBonus * 1.5) * scale)),
    def: Math.max(5, Math.round((species.def + effortBonus * 1.2) * scale)),
    spd: Math.max(5, Math.round((species.spd + effortBonus * 0.8) * scale)),
    skillZh: species.skillZh,
    skillColor: species.skillColor,
  };
}

export function createBattle(state, mode = 'wild', enemyId = null) {
  const playerSp = getSpecies(state.speciesId);
  const zone = getZone(state.currentZone);
  let targetEnemyId = enemyId;
  let scale = zone.enemyScale;

  if (mode === 'boss') {
    targetEnemyId = targetEnemyId || zone.bossId;
    scale = zone.enemyScale * 1.06;
  } else if (mode === 'arena_easy') {
    const easyPool = ['pyrorex', 'sparkcub', 'glacipup', 'aquafin'];
    targetEnemyId = targetEnemyId || easyPool[state.totalBattles % easyPool.length];
    scale = 0.78;
  } else if (mode === 'arena_normal') {
    const midPool = ['blazereign', 'darktyran', 'cryowolf', 'tidalshell', 'sludgemon'];
    targetEnemyId = targetEnemyId || midPool[state.totalBattles % midPool.length];
    scale = 0.92;
  } else if (mode === 'arena_hard') {
    const hardPool = ['metalrex', 'skullwyrm', 'werefrost', 'kinggoo', 'warblazemon', 'metalfrost'];
    targetEnemyId = targetEnemyId || hardPool[state.totalBattles % hardPool.length];
    scale = 1.02;
  } else {
    targetEnemyId = targetEnemyId || zone.wildPool[state.totalSteps % zone.wildPool.length];
  }

  const enemySp = getSpecies(targetEnemyId);
  const strengthBonus = Math.max(0, state.strength - 2) * 0.06;
  const player = computeFighterStats(playerSp, state.effort, 1 + strengthBonus);
  const enemy = computeFighterStats(enemySp, 0, scale);

  return {
    mode,
    zoneId: zone.id,
    player,
    enemy,
    round: 1,
    maxRounds: 5,
    playerHp: player.hp,
    playerMaxHp: player.hp,
    enemyHp: enemy.hp,
    enemyMaxHp: enemy.hp,
    playerMult: getAttrMultiplier(player.attr, enemy.attr),
    enemyMult: getAttrMultiplier(enemy.attr, player.attr),
    log: [],
    finished: false,
    won: false,
  };
}

export function resolveBattleRound(battle, chargePct) {
  if (battle.finished) {
    return battle;
  }
  const charge = Math.max(0, Math.min(100, Math.round(chargePct || 0)));
  const isGiga = charge >= 100;
  const chargeFactor = 0.75 + (charge / 100) * 0.75;
  const gigaFactor = isGiga ? 1.65 : 1.0;

  // Player damage
  const pBase = Math.max(6, battle.player.atk - battle.enemy.def * 0.35);
  const pDmg = Math.max(5, Math.round(pBase * battle.playerMult * chargeFactor * gigaFactor));

  // Enemy damage
  const eBase = Math.max(5, battle.enemy.atk - battle.player.def * 0.35);
  const eRoundMod = 0.92 + ((battle.round % 3) * 0.06);
  const eDmg = Math.max(4, Math.round(eBase * battle.enemyMult * eRoundMod));

  const playerFirst = battle.player.spd >= battle.enemy.spd || isGiga;

  let roundNote = '';
  if (playerFirst) {
    battle.enemyHp = Math.max(0, battle.enemyHp - pDmg);
    if (battle.enemyHp <= 0) {
      roundNote = `${isGiga ? '★爆氣！' : ''}${battle.player.skillZh} -${pDmg} KO!`;
      battle.finished = true;
      battle.won = true;
    } else {
      battle.playerHp = Math.max(0, battle.playerHp - eDmg);
      roundNote = `${isGiga ? '★' : ''}造成 ${pDmg} / 受到 ${eDmg}`;
      if (battle.playerHp <= 0) {
        battle.finished = true;
        battle.won = false;
      }
    }
  } else {
    battle.playerHp = Math.max(0, battle.playerHp - eDmg);
    if (battle.playerHp <= 0) {
      roundNote = `遭搶攻 -${eDmg} 落敗…`;
      battle.finished = true;
      battle.won = false;
    } else {
      battle.enemyHp = Math.max(0, battle.enemyHp - pDmg);
      roundNote = `受到 ${eDmg} / 反擊 ${pDmg}`;
      if (battle.enemyHp <= 0) {
        battle.finished = true;
        battle.won = true;
      }
    }
  }

  battle.log.push({
    round: battle.round,
    charge,
    isGiga,
    pDmg,
    eDmg,
    playerFirst,
    note: roundNote,
  });

  if (!battle.finished) {
    if (battle.round >= battle.maxRounds) {
      battle.finished = true;
      battle.won = battle.playerHp / battle.playerMaxHp >= battle.enemyHp / battle.enemyMaxHp;
    } else {
      battle.round += 1;
    }
  }

  return battle;
}

export function finalizeBattle(state, battle) {
  state.totalBattles += 1;
  state.stageBattles += 1;
  addUnique(state.discovered, battle.enemy.id);

  if (state.dp > 0) {
    state.dp = Math.max(0, state.dp - 2);
  }

  let unlockedNext = false;
  if (battle.won) {
    state.totalWins += 1;
    state.stageWins += 1;
    state.effort = Math.min(99, state.effort + 1);
    state.stageMinutes += 10;

    if (battle.mode === 'boss') {
      addUnique(state.clearedBosses, battle.zoneId);
      if (battle.zoneId >= state.unlockedZone && battle.zoneId + 1 < ZONES.length) {
        state.unlockedZone = battle.zoneId + 1;
        unlockedNext = true;
      }
      state.lastEventMsg = unlockedNext
        ? `擊敗 BOSS！解鎖 ${getZone(state.unlockedZone).nameZh}！`
        : `再次制霸 ${getZone(battle.zoneId).nameZh} BOSS！`;
    } else {
      state.lastEventMsg = `對戰勝利！擊敗 ${battle.enemy.nameZh}`;
    }
  } else {
    // 25% deterministic injury chance on defeat
    if (state.totalBattles % 4 === 0 && !state.isSick) {
      state.isSick = true;
      state.sickDosesNeeded = 1;
      state.sickMinutes = 0;
    }
    state.lastEventMsg = `惜敗於 ${battle.enemy.nameZh}，再訓練變強吧！`;
  }

  if (battle.mode === 'wild' || battle.mode === 'boss') {
    state.pendingEncounter = null;
  }

  evaluateEvolution(state);
  updateCareAlert(state);
  return { ok: true, won: battle.won, unlockedNext, msgZh: state.lastEventMsg, state };
}

export function getWatchfaceSnapshot(state) {
  const sp = getSpecies(state.speciesId);
  const zone = getZone(state.currentZone);
  return {
    speciesId: state.speciesId,
    nameZh: sp.nameZh,
    stage: sp.stage,
    hunger: state.hunger,
    strength: state.strength,
    poopCount: state.poopCount,
    isSick: state.isSick ? 1 : 0,
    isSleeping: state.isSleeping ? 1 : 0,
    zoneIndex: state.currentZone,
    zoneName: zone.nameZh,
    zoneSteps: state.zoneSteps,
    zoneReq: zone.stepsRequired,
    hasAlert: state.careAlert || state.pendingEncounter ? 1 : 0,
    hasEncounter: state.pendingEncounter ? 1 : 0,
    evoReady: state.evoReadyTarget ? 1 : 0,
    totalWins: state.totalWins,
    updatedAt: Date.now(),
  };
}

export function formatAgeText(ageMinutes) {
  const days = Math.floor(ageMinutes / 1440);
  const hours = Math.floor((ageMinutes % 1440) / 60);
  if (days > 0) return `${days}日${hours}時`;
  if (hours > 0) return `${hours}時${Math.floor(ageMinutes % 60)}分`;
  return `${Math.max(0, Math.floor(ageMinutes))}分`;
}
