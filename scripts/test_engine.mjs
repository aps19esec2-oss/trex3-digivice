import assert from 'node:assert/strict';
import { SPECIES, SPECIES_ORDER, getAttrMultiplier, getSpecies } from '../shared/species.js';
import { ZONES } from '../shared/zones.js';
import {
  createInitialState,
  hydrateState,
  hatchEgg,
  feedMeat,
  feedProtein,
  completeTraining,
  cleanPoop,
  healPet,
  toggleLights,
  addSteps,
  syncWatchSteps,
  applyOfflineTime,
  evaluateEvolution,
  triggerEvolution,
  selectZone,
  rebirth,
  createBattle,
  resolveBattleRound,
  finalizeBattle,
  getWatchfaceSnapshot,
} from '../shared/engine.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('Running T-Rex 3 Digivice engine tests...');

test('22 species & 7 zones integrity', () => {
  assert.equal(SPECIES_ORDER.length, 22);
  assert.equal(ZONES.length, 7);
  for (const id of SPECIES_ORDER) {
    const sp = SPECIES[id];
    assert.ok(sp, `missing ${id}`);
    assert.ok(sp.nameZh.length > 0);
    for (const evo of sp.evolutions) {
      assert.ok(SPECIES[evo.targetId], `invalid evo target ${evo.targetId} on ${id}`);
    }
  }
});

test('Attribute triangle multipliers', () => {
  assert.equal(getAttrMultiplier('VACCINE', 'VIRUS'), 1.25);
  assert.equal(getAttrMultiplier('VIRUS', 'DATA'), 1.25);
  assert.equal(getAttrMultiplier('DATA', 'VACCINE'), 1.25);
  assert.equal(getAttrMultiplier('VIRUS', 'VACCINE'), 0.85);
  assert.equal(getAttrMultiplier('DATA', 'VIRUS'), 0.85);
  assert.equal(getAttrMultiplier('VACCINE', 'DATA'), 0.85);
  assert.equal(getAttrMultiplier('FREE', 'VIRUS'), 1.0);
});

test('Hatching egg & flame line evolution', () => {
  const t0 = new Date(2026, 11, 19, 10, 0, 0).getTime();
  const s = createInitialState('egg_flame', t0, 1000);
  const h = hatchEgg(s, t0);
  assert.equal(h.ok, true);
  assert.equal(s.speciesId, 'embermon');
  assert.ok(s.discovered.includes('embermon'));

  // Advance 15 min -> korodino ready
  applyOfflineTime(s, t0 + 15 * 60000);
  assert.equal(s.evoReadyTarget, 'korodino');
  const e1 = triggerEvolution(s, t0 + 15 * 60000);
  assert.equal(e1.ok, true);
  assert.equal(s.speciesId, 'korodino');

  // Keep clean & advance 60 min -> pyrorex
  s.hunger = 4;
  s.strength = 4;
  s.stageMistakes = 0;
  s.stageMinutes = 60;
  assert.equal(evaluateEvolution(s), 'pyrorex');
  triggerEvolution(s, t0 + 75 * 60000);
  assert.equal(s.speciesId, 'pyrorex');
});

test('Frost egg branch & bad-care sludgemon -> kinggoo redemption', () => {
  const t0 = new Date(2026, 11, 19, 10, 0, 0).getTime();
  const s = createInitialState('egg_frost', t0, 0);
  hatchEgg(s, t0);
  assert.equal(s.speciesId, 'puffmon');
  s.stageMinutes = 15;
  assert.equal(evaluateEvolution(s), 'tsunocub');
  triggerEvolution(s, t0 + 15 * 60000);
  s.stageMistakes = 4;
  s.stageMinutes = 60;
  assert.equal(evaluateEvolution(s), 'aquafin');
  triggerEvolution(s, t0 + 75 * 60000);
  // 5+ mistakes -> sludgemon
  s.stageMistakes = 5;
  s.stageMinutes = 360;
  assert.equal(evaluateEvolution(s), 'sludgemon');
  triggerEvolution(s, t0 + 500 * 60000);
  assert.equal(s.speciesId, 'sludgemon');
  // Redemption! 3+ wins & 1500+ steps -> kinggoo
  s.stageWins = 3;
  s.stageSteps = 1600;
  s.stageMinutes = 720;
  assert.equal(evaluateEvolution(s), 'kinggoo');
});

test('Secret mega aegisknight evolution', () => {
  const t0 = new Date(2026, 11, 19, 10, 0, 0).getTime();
  const s = createInitialState('egg_flame', t0, 0);
  s.speciesId = 'metalrex';
  s.stageMistakes = 0;
  s.stageWins = 8;
  s.stageSteps = 3200;
  s.stageMinutes = 1080;
  assert.equal(evaluateEvolution(s), 'aegisknight');
});

test('Feed meat, overfeed protein, poop -> clean, sickness -> heal', () => {
  const t0 = new Date(2026, 11, 19, 12, 0, 0).getTime();
  const s = createInitialState('egg_flame', t0, 0);
  hatchEgg(s, t0);
  s.hunger = 0;
  for (let i = 0; i < 4; i += 1) {
    assert.equal(feedMeat(s).ok, true);
  }
  assert.equal(s.hunger, 4);
  assert.equal(s.poopCount, 1);
  assert.equal(cleanPoop(s).ok, true);
  assert.equal(s.poopCount, 0);

  s.strength = 4;
  s.weight = 35;
  const ov = feedProtein(s);
  assert.equal(ov.ok, true);
  assert.equal(s.isSick, true);
  assert.equal(healPet(s).ok, true);
  assert.equal(s.isSick, false);
});

test('Offline 6h & 24h catch-up (hunger decay, poop, sleep/lights)', () => {
  const dayStart = new Date(2026, 11, 19, 9, 0, 0).getTime();
  const s = createInitialState('egg_flame', dayStart, 0);
  hatchEgg(s, dayStart);
  s.speciesId = 'pyrorex';
  s.stageMinutes = 0;
  s.hunger = 4;
  s.strength = 4;

  // 6 hours awake (09:00 -> 15:00)
  applyOfflineTime(s, dayStart + 6 * 3600000);
  assert.ok(s.hunger < 4, 'hunger should decay');
  assert.ok(s.poopCount >= 2, 'poop should accumulate');

  // Test bedtime with lights on triggers mistake
  const night = new Date(2026, 11, 19, 22, 0, 0).getTime();
  const s2 = createInitialState('egg_flame', night, 0);
  hatchEgg(s2, night);
  s2.speciesId = 'pyrorex';
  s2.lastTickMs = night;
  s2.lightsOff = false;
  applyOfflineTime(s2, night + 60 * 60000);
  assert.equal(s2.isSleeping, true);
  assert.ok(s2.careMistakes >= 1, 'leaving lights on past bedtime should add mistake');

  // Turn lights off
  const res = toggleLights(s2, night + 60 * 60000);
  assert.equal(res.ok, true);
  assert.equal(s2.lightsOff, true);
});

test('Step sync, midnight reset, wild encounter & Boss unlock', () => {
  const t0 = new Date(2026, 11, 19, 10, 0, 0).getTime();
  const s = createInitialState('egg_flame', t0, 1000);
  hatchEgg(s, t0);
  // Same day walk +200 steps -> triggers wild encounter in Zone 0 (500 req, 35% = 175)
  const r1 = syncWatchSteps(s, 1200);
  assert.equal(r1.delta, 200);
  assert.equal(s.zoneSteps, 200);
  assert.ok(s.pendingEncounter && s.pendingEncounter.type === 'wild');

  // Midnight reset (watch reports 150 steps < 1200)
  const r2 = syncWatchSteps(s, 150);
  assert.equal(r2.delta, 150);
  assert.equal(s.zoneSteps, 350);

  // Reach 500 -> boss encounter!
  const r3 = addSteps(s, 160);
  assert.ok(r3.triggered && r3.triggered.type === 'boss');
});

test('Training boosts strength & effort', () => {
  const t0 = Date.now();
  const s = createInitialState('egg_flame', t0, 0);
  hatchEgg(s, t0);
  s.strength = 2;
  const rFail = completeTraining(s, 20);
  assert.equal(rFail.success, false);
  const rWin = completeTraining(s, 92);
  assert.equal(rWin.success, true);
  assert.equal(s.strength, 3);
  assert.equal(s.effort, 2);
  assert.equal(s.trainCount, 1);
});

test('Battle charge, Giga Burst, Boss victory unlocks Zone 1', () => {
  const t0 = Date.now();
  const s = createInitialState('egg_flame', t0, 0);
  hatchEgg(s, t0);
  s.speciesId = 'warblazemon';
  s.effort = 10;
  s.pendingEncounter = { type: 'boss', zoneId: 0, enemyId: 'blazereign' };
  const b = createBattle(s, 'boss', 'blazereign');
  let guard = 0;
  while (!b.finished && guard < 10) {
    resolveBattleRound(b, 100); // Giga Burst!
    guard += 1;
  }
  assert.equal(b.finished, true);
  assert.equal(b.won, true);
  assert.ok(b.log[0].isGiga);
  const fin = finalizeBattle(s, b);
  assert.equal(fin.unlockedNext, true);
  assert.equal(s.unlockedZone, 1);
  assert.equal(s.pendingEncounter, null);
  assert.equal(selectZone(s, 1).ok, true);
  assert.equal(selectZone(s, 2).ok, false);
});

test('Rebirth preserves discovered Dex & zones + snapshot', () => {
  const t0 = Date.now();
  const s = createInitialState('egg_flame', t0, 500);
  hatchEgg(s, t0);
  s.discovered.push('pyrorex', 'warblazemon');
  s.unlockedZone = 2;
  s.clearedBosses = [0, 1];
  const snap = getWatchfaceSnapshot(s);
  assert.equal(snap.speciesId, 'embermon');

  const rb = rebirth(s, 'egg_frost', t0 + 1000);
  assert.equal(rb.state.speciesId, 'egg_frost');
  assert.ok(rb.state.discovered.includes('warblazemon'));
  assert.ok(rb.state.discovered.includes('egg_frost'));
  assert.equal(rb.state.unlockedZone, 2);
  assert.deepEqual(rb.state.clearedBosses, [0, 1]);

  // Hydration sanity
  const rehydrated = hydrateState(JSON.parse(JSON.stringify(rb.state)), t0 + 2000);
  assert.equal(rehydrated.speciesId, 'egg_frost');
});

console.log(`\nAll ${passed} tests passed!`);
