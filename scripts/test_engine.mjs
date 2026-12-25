import assert from 'node:assert/strict';
import {
  STAGE,
  SPECIES,
  SPECIES_ORDER,
  DEX_SPECIES,
  getAttrAdvantage,
  pickNaturalEvolution,
} from '../shared/species.js';
import { QUEST_AREAS_V1, QUEST_AREAS_V2 } from '../shared/quests.js';
import {
  createInitialState,
  tickTime,
  feedMeat,
  feedProtein,
  cleanPoop,
  healPet,
  toggleLights,
  toggleColdMode,
  backupAndSwap,
  canJogress,
  triggerJogress,
  getNextV1TrainPattern,
  finishV1Training,
  finishV2Training,
  getEffectivePower,
  calcHitRate,
  resolveSingleBattle,
  runQuestArea,
  rebirth,
  syncWatchSteps,
  getWatchfaceSnapshot,
  getSleepWindow,
  isScheduledSleepHour,
  createBehaviorState,
  triggerHappyBehavior,
  stepBehavior,
  resolveSpriteSrc,
} from '../shared/engine.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed += 1;
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('Running DMC Ver.1 & Ver.2 engine tests...');

test('35 unique Digimon + 2 eggs & 16 Quest Areas integrity', () => {
  assert.equal(DEX_SPECIES.length, 35);
  assert.equal(SPECIES_ORDER.length, 37);
  assert.equal(QUEST_AREAS_V1.length, 8);
  assert.equal(QUEST_AREAS_V2.length, 8);
  for (const area of [...QUEST_AREAS_V1, ...QUEST_AREAS_V2]) {
    assert.ok(area.rounds.length >= 3);
    for (const r of area.rounds) {
      assert.ok(SPECIES[r.enemyId], `Missing enemy ${r.enemyId}`);
    }
  }
});

test('DMC attribute triangle (+5% / -5% / 0%)', () => {
  assert.equal(getAttrAdvantage('Va', 'Vi'), 5);
  assert.equal(getAttrAdvantage('Vi', 'Da'), 5);
  assert.equal(getAttrAdvantage('Da', 'Va'), 5);
  assert.equal(getAttrAdvantage('Vi', 'Va'), -5);
  assert.equal(getAttrAdvantage('Fr', 'Vi'), 0);
});

test('Egg hatches in 8s -> Botamon (V1) / Punimon (V2) -> Koromon / Tsunomon in 10m', () => {
  const t0 = new Date('2026-12-19T10:00:00Z').getTime();
  const s1 = createInitialState(1, t0);
  const evs = tickTime(s1, t0 + 9000);
  assert.equal(s1.active.speciesId, 'botamon');
  assert.equal(s1.active.hunger, 0); // Hungry on hatch!
  assert.ok(evs.some((e) => e.type === 'call' && e.kind === 'hunger'));
  assert.equal(getWatchfaceSnapshot(s1, t0 + 9000).alertKind, 'hunger');
  feedMeat(s1, t0 + 10000);
  tickTime(s1, t0 + 10000 + 10 * 60 * 1000);
  assert.equal(s1.active.speciesId, 'koromon');

  const s2 = createInitialState(2, t0);
  tickTime(s2, t0 + 9000);
  assert.equal(s2.active.speciesId, 'punimon');
  feedMeat(s2, t0 + 10000);
  tickTime(s2, t0 + 10000 + 10 * 60 * 1000);
  assert.equal(s2.active.speciesId, 'tsunomon');
});

test('Exact DMC Ver.1 Stage III -> IV branches (Greymon, Devimon, Tyranomon, Meramon, Airdramon, Seadramon, Numemon)', () => {
  assert.equal(pickNaturalEvolution({ speciesId: 'agumon', careMistakes: 2, trainCount: 32, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'greymon');
  assert.equal(pickNaturalEvolution({ speciesId: 'agumon', careMistakes: 2, trainCount: 10, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'devimon');
  assert.equal(pickNaturalEvolution({ speciesId: 'agumon', careMistakes: 4, trainCount: 10, overfeedCount: 3, sleepDisturbances: 2 }).nextId, 'tyranomon');
  assert.equal(pickNaturalEvolution({ speciesId: 'agumon', careMistakes: 4, trainCount: 20, overfeedCount: 3, sleepDisturbances: 5 }).nextId, 'meramon');
  assert.equal(pickNaturalEvolution({ speciesId: 'betamon', careMistakes: 1, trainCount: 48, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'devimon');
  assert.equal(pickNaturalEvolution({ speciesId: 'betamon', careMistakes: 4, trainCount: 12, overfeedCount: 2, sleepDisturbances: 9 }).nextId, 'airdramon');
  assert.equal(pickNaturalEvolution({ speciesId: 'betamon', careMistakes: 4, trainCount: 12, overfeedCount: 4, sleepDisturbances: 3 }).nextId, 'seadramon');
  assert.equal(pickNaturalEvolution({ speciesId: 'betamon', careMistakes: 4, trainCount: 32, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'numemon');
});

test('Exact DMC Ver.2 Stage III -> IV branches (Kabuterimon, Angemon, Garurumon, Yukidarumon, Birdramon, Whamon, Vegimon)', () => {
  assert.equal(pickNaturalEvolution({ speciesId: 'gabumon', careMistakes: 0, trainCount: 48, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'kabuterimon');
  assert.equal(pickNaturalEvolution({ speciesId: 'gabumon', careMistakes: 1, trainCount: 20, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'angemon');
  assert.equal(pickNaturalEvolution({ speciesId: 'gabumon', careMistakes: 4, trainCount: 16, overfeedCount: 3, sleepDisturbances: 2 }).nextId, 'garurumon');
  assert.equal(pickNaturalEvolution({ speciesId: 'gabumon', careMistakes: 4, trainCount: 35, overfeedCount: 3, sleepDisturbances: 4 }).nextId, 'yukidarumon');
  assert.equal(pickNaturalEvolution({ speciesId: 'elecmon', careMistakes: 2, trainCount: 10, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'birdramon');
  assert.equal(pickNaturalEvolution({ speciesId: 'elecmon', careMistakes: 4, trainCount: 20, overfeedCount: 6, sleepDisturbances: 2 }).nextId, 'whamon');
  assert.equal(pickNaturalEvolution({ speciesId: 'elecmon', careMistakes: 5, trainCount: 2, overfeedCount: 0, sleepDisturbances: 0 }).nextId, 'vegimon');
});

test('Stage IV -> V & V -> VI battle win-rate tiers & ShinMonzaemon/Ebemon', () => {
  // 80% win rate + 15 battles -> 100% evo
  const r1 = pickNaturalEvolution({ speciesId: 'greymon', careMistakes: 2, stageBattles: 15, totalBattles: 20, totalWins: 16 }, () => 0.99);
  assert.equal(r1.nextId, 'metalgreymon_vi');
  // Stage V -> VI requires M <= 1
  const r2 = pickNaturalEvolution({ speciesId: 'monzaemon', careMistakes: 1, stageBattles: 15, totalBattles: 20, totalWins: 18 }, () => 0.99);
  assert.equal(r2.nextId, 'shinmonzaemon');
  const r3 = pickNaturalEvolution({ speciesId: 'monzaemon', careMistakes: 2, stageBattles: 15, totalBattles: 20, totalWins: 20 }, () => 0.01);
  assert.equal(r3.nextId, null);
  const r4 = pickNaturalEvolution({ speciesId: 'vademon', careMistakes: 0, stageBattles: 15, totalBattles: 20, totalWins: 18 }, () => 0.99);
  assert.equal(r4.nextId, 'ebemon');
});

test('Ver.1 High/Low pattern training & Ver.2 Power Meter training', () => {
  const t0 = new Date('2026-12-19T12:00:00Z').getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'agumon';
  s.active.stage = STAGE.CHILD;
  s.active.strength = 1;
  s.active.weight = 25;

  const { pattern } = getNextV1TrainPattern(s);
  assert.equal(pattern, 'HLLHL'); // ① ABBAB per Google Sheet
  const res1 = finishV1Training(s, pattern, t0);
  assert.equal(res1.success, true);
  assert.equal(res1.hits, 5);
  assert.equal(s.active.strength, 2);
  assert.equal(s.active.weight, 24);

  const res2 = finishV2Training(s, 95, t0);
  assert.equal(res2.success, true);
  assert.equal(s.active.strength, 3);
  const res3 = finishV2Training(s, 40, t0);
  assert.equal(res3.success, false);
  assert.equal(s.active.trainCount, 3); // Failed training still counts!
});

test('Overfeed (+10 meat past full), Protein Overdose (+1 DP per 4), Poop & Heal', () => {
  const t0 = new Date('2026-12-19T12:00:00Z').getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'agumon';
  s.active.stage = STAGE.CHILD;
  s.active.hunger = 4;
  s.active.dp = 10;

  for (let i = 0; i < 9; i += 1) {
    const r = feedMeat(s, t0);
    assert.equal(r.overfed, false);
  }
  const r10 = feedMeat(s, t0);
  assert.equal(r10.overfed, true);
  assert.equal(s.active.overfeedCount, 1);

  for (let i = 0; i < 4; i += 1) feedProtein(s, t0);
  assert.equal(s.active.dp, 11);
  assert.equal(s.active.proteinOverdose, 1);

  s.active.poopCount = 5;
  assert.equal(cleanPoop(s).cleaned, 5);
  assert.equal(s.active.poopCount, 0);
});

test('Cold Mode freezes aging, hunger, poop & evolution completely', () => {
  const t0 = new Date('2026-12-19T10:00:00Z').getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'agumon';
  s.active.stage = STAGE.CHILD;
  s.active.hunger = 4;
  s.active.strength = 4;
  toggleColdMode(s, t0);
  assert.equal(s.active.isFrozen, true);

  tickTime(s, t0 + 48 * 60 * 60 * 1000);
  assert.equal(s.active.speciesId, 'agumon');
  assert.equal(s.active.hunger, 4);
  assert.equal(s.active.poopCount, 0);
  assert.equal(s.active.careMistakes, 0);
});

test('Backup Slot swaps Ver.1/Ver.2 and triggers solo Omegamon Alter-S Jogress', () => {
  const t0 = new Date('2026-12-19T12:00:00Z').getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'blitzgreymon';
  s.active.stage = STAGE.ULTIMATE;
  s.active.traitedEgg = true;

  // Backup BlitzGreymon -> spawns Ver.2 egg
  const b1 = backupAndSwap(s, 2, t0);
  assert.equal(b1.ok, true);
  assert.equal(s.active.speciesId, 'egg_v2');
  assert.equal(s.backup.speciesId, 'blitzgreymon');

  // Raise Ver.2 active to CresGarurumon -> Jogress!
  s.active.speciesId = 'cresgarurumon';
  s.active.stage = STAGE.ULTIMATE;
  assert.equal(canJogress(s), true);
  const jog = triggerJogress(s, t0);
  assert.equal(jog.ok, true);
  assert.equal(s.active.speciesId, 'omegamon_alters');
  assert.equal(s.active.stage, STAGE.ULTRA);
  assert.equal(s.backup.speciesId, 'blitzgreymon'); // Backup preserved!
});

test('Power bonus, DMC HitRate formula, Quest Area clear unlocks BG & Step-to-DP', () => {
  const t0 = new Date('2026-12-19T12:00:00Z').getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'greymon';
  s.active.stage = STAGE.ADULT;
  s.active.strength = 4;
  s.active.traitedEgg = true;
  s.active.dp = 20;

  // Base 50 + 8 (full str) + 8 (traited) = 66
  assert.equal(getEffectivePower(s.active), 66);
  // Greymon (Va, 66) vs Betamon (Vi, 15): round(6600/81) + 5 = 81 + 5 = 86%
  assert.equal(calcHitRate(66, 'Va', 15, 'Vi'), 86);

  // Run Area 1 with deterministic high-roll wins (rng returning 0.35 hits at 89% and misses injury? Let's control rng cleanly)
  let seq = 0;
  const fixedRng = () => {
    // Alternating low for player hits, high for enemy misses & no injury
    const vals = [0.05, 0.99, 0.05, 0.99, 0.05, 0.99, 0.99];
    return vals[seq++ % vals.length];
  };
  const q = runQuestArea(s, 1, 1, t0, fixedRng);
  assert.equal(q.ok, true);
  assert.equal(q.cleared, true);
  assert.equal(s.quests.v1Cleared, 1);
  assert.ok(s.meta.unlockedBgs.includes('grid'));

  // Step-to-DP: +2 DP per 1000 steps
  s.active.dp = 10;
  syncWatchSteps(s, 2500, t0);
  assert.equal(s.active.dp, 14);

  const snap = getWatchfaceSnapshot(s, t0);
  assert.equal(snap.speciesId, 'greymon');
  assert.equal(snap.dp, 14);
});

test('Rebirth inherits Traited Egg & preserves Dex/Quests', () => {
  const t0 = new Date('2026-12-19T12:00:00Z').getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'metalgreymon_vi';
  s.active.stage = STAGE.PERFECT;
  s.active.isDead = true;
  s.active.traitedEggDrop = true;
  s.meta.discovered.push('metalgreymon_vi');
  s.quests.v1Cleared = 4;

  const rb = rebirth(s, 2, t0);
  assert.equal(rb.traitedEgg, true);
  assert.equal(s.active.speciesId, 'egg_v2');
  assert.equal(s.active.traitedEgg, true);
  assert.equal(s.quests.v1Cleared, 4);
  assert.ok(s.meta.discovered.includes('metalgreymon_vi'));
});

test('Sleep offset (-4h ~ +4h) shifts bed/wake schedule safely across midnight', () => {
  const sp = SPECIES.agumon; // bedHour: 20, wake: 8
  assert.deepEqual(getSleepWindow(sp, 0), { offset: 0, bedHour: 20, wakeHour: 8 });
  assert.deepEqual(getSleepWindow(sp, 4), { offset: 4, bedHour: 0, wakeHour: 12 });
  assert.deepEqual(getSleepWindow(sp, -4), { offset: -4, bedHour: 16, wakeHour: 4 });
  assert.deepEqual(getSleepWindow(sp, 9), { offset: 4, bedHour: 0, wakeHour: 12 });

  const localTime = (hr) => new Date(2026, 11, 22, hr, 0, 0).getTime();
  assert.equal(isScheduledSleepHour(sp, localTime(23), 4), false);
  assert.equal(isScheduledSleepHour(sp, localTime(0), 4), true);
  assert.equal(isScheduledSleepHour(sp, localTime(11), 4), true);
  assert.equal(isScheduledSleepHour(sp, localTime(12), 4), false);

  assert.equal(isScheduledSleepHour(sp, localTime(15), -4), false);
  assert.equal(isScheduledSleepHour(sp, localTime(16), -4), true);
  assert.equal(isScheduledSleepHour(sp, localTime(3), -4), true);
  assert.equal(isScheduledSleepHour(sp, localTime(4), -4), false);
});

test('Relaxed M > 10 death rule, +1 Care Mistake cap per empty cycle & deathReason snapshot', () => {
  // M = 10 survives Stage IV deadline; M = 11 dies with clear reason
  const r10 = pickNaturalEvolution({ speciesId: 'greymon', careMistakes: 10, stageBattles: 0, totalBattles: 0, totalWins: 0 });
  assert.equal(r10.died, false);
  const r11 = pickNaturalEvolution({ speciesId: 'greymon', careMistakes: 11, stageBattles: 0, totalBattles: 0, totalWins: 0 });
  assert.equal(r11.died, true);
  assert.equal(r11.reason, '照顧失誤超過 10 次');

  // Simultaneous empty hunger + strength over 4 hours only adds +1 Care Mistake (not runaway +2/+4/+6)
  const t0 = new Date(2026, 11, 24, 10, 0, 0).getTime();
  const s = createInitialState(1, t0);
  s.active.speciesId = 'agumon';
  s.active.stage = STAGE.CHILD;
  s.active.hunger = 0;
  s.active.strength = 0;
  s.active.callHungerAtMs = t0;
  s.active.callStrengthAtMs = t0;
  s.active.emptySinceMs = t0;
  tickTime(s, t0 + 4 * 60 * 60 * 1000);
  assert.equal(s.active.careMistakes, 1);

  // Feeding resets the empty flag so a later miss adds +1 again
  feedMeat(s, t0 + 4 * 60 * 60 * 1000);
  s.active.hunger = 0;
  s.active.callHungerAtMs = t0 + 4 * 60 * 60 * 1000;
  tickTime(s, t0 + 4 * 60 * 60 * 1000 + 20 * 60 * 1000);
  assert.equal(s.active.careMistakes, 2);

  // Stage VI survives 48h with M = 10, dies with M = 11 and exposes deathReason in snapshot
  const u0 = new Date(2026, 11, 24, 10, 0, 0).getTime();
  const su = createInitialState(1, u0);
  su.active.speciesId = 'blitzgreymon';
  su.active.stage = STAGE.ULTIMATE;
  su.active.stageElapsedMs = 48 * 60 * 60 * 1000;
  su.active.careMistakes = 10;
  tickTime(su, u0 + 5 * 60 * 1000);
  assert.equal(su.active.isDead, false);

  su.active.careMistakes = 11;
  tickTime(su, u0 + 10 * 60 * 1000);
  assert.equal(su.active.isDead, true);
  assert.equal(su.active.deathReason, '究極體照顧失誤超過 10 次');
  assert.equal(getWatchfaceSnapshot(su, u0 + 10 * 60 * 1000).deathReason, '究極體照顧失誤超過 10 次');
});

test('Behavior state machine (facing, happy heart, poop avoidance, alert, sleep, frozen)', () => {
  const b = createBehaviorState(1);
  // Happy burst sets floating heartTicks & alternates facing
  triggerHappyBehavior(b, 6);
  stepBehavior(b, { stage: STAGE.CHILD }, { minX: -50, maxX: 50, hopMax: 12 });
  assert.equal(b.mode, 'happy');
  assert.ok(b.heartTicks > 0 && b.heartY < 0);
  assert.ok(b.y < 0);

  // Clear happy and test poop avoidance on right side (watch-app)
  const b2 = createBehaviorState(1);
  b2.x = 40;
  for (let i = 0; i < 6; i += 1) {
    stepBehavior(b2, { stage: STAGE.CHILD, poopCount: 5 }, { minX: -50, maxX: 50, avoidSide: 'right' });
  }
  assert.equal(b2.mode, 'avoid_poop');
  assert.ok(b2.x <= -8, `Expected pet on left clean side, got ${b2.x}`);
  assert.equal(b2.facing, b2.dir);

  // Poop avoidance on left side (watchface)
  const b3 = createBehaviorState(-1);
  b3.x = -40;
  for (let i = 0; i < 6; i += 1) {
    stepBehavior(b3, { stage: STAGE.CHILD, poopCount: 4 }, { minX: -50, maxX: 50, avoidSide: 'left' });
  }
  assert.equal(b3.mode, 'avoid_poop');
  assert.ok(b3.x >= 8, `Expected pet on right clean side, got ${b3.x}`);

  // Alert shake, sleep, and frozen
  stepBehavior(b3, { stage: STAGE.CHILD, callHungerAtMs: 100 }, { minX: -50, maxX: 50 });
  assert.equal(b3.mode, 'alert');
  stepBehavior(b3, { stage: STAGE.CHILD, isSleeping: true }, { minX: -50, maxX: 50 });
  assert.equal(b3.mode, 'sleep');
  assert.equal(b3.x, 0);
  stepBehavior(b3, { stage: STAGE.CHILD, isFrozen: true }, { minX: -50, maxX: 50 });
  assert.equal(b3.mode, 'frozen');
  assert.equal(b3.y, 0);
});

test('resolveSpriteSrc maps Plan C poses (atk/latk/happy/sleep) and protects eggs', () => {
  assert.equal(resolveSpriteSrc('agumon', { facing: 1, frame: 0 }), 'sprites/agumon_0.png');
  assert.equal(resolveSpriteSrc('agumon', { facing: -1, frame: 1 }), 'sprites/agumon_l1.png');
  assert.equal(resolveSpriteSrc('agumon', { facing: 1, pose: 'atk' }), 'sprites/agumon_atk.png');
  assert.equal(resolveSpriteSrc('agumon', { facing: -1, pose: 'atk' }), 'sprites/agumon_latk.png');
  assert.equal(resolveSpriteSrc('agumon', { facing: -1, pose: 'happy' }), 'sprites/agumon_hap.png');
  assert.equal(resolveSpriteSrc('agumon', { facing: 1, pose: 'sleep' }), 'sprites/agumon_slp.png');
  // Eggs always stay on base wobble frames
  assert.equal(resolveSpriteSrc('egg_v1', { facing: 1, frame: 1, pose: 'happy' }), 'sprites/egg_v1_1.png');
  assert.equal(resolveSpriteSrc('botamon', { stage: 0, facing: -1, frame: 0, pose: 'atk' }), 'sprites/botamon_l0.png');
});

console.log(`\nAll ${passed} tests passed!`);
