// Shared PvP Battle Code & Deterministic Duel Module (DMC1 / DMCR)
// Works in Node, Browser WebView (via sync_android.mjs bundle), and Zepp OS.
import { STAGE, getSpecies } from './species.js';
import { getEffectivePower, getWinRatio, resolveSingleBattle, calcHitRate } from './engine.js';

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
export function makeSeededRng(seed) {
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

export function extractPvpCode(raw) {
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

export function makePvpShareUrl(code) {
  return `${PVP_WEB_BASE}?c=${encodeURIComponent(code)}`;
}

export function makePvpDeepLink(code) {
  return `${PVP_SCHEME_BASE}?c=${encodeURIComponent(code)}`;
}

export function encodeFighterCode(state, opts = {}) {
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

export function encodeResultCode(report) {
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

export function decodePvpCode(raw) {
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
export function simulateSeededDuel(cId, cPower, dId, dPower, seed) {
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
export function resolvePvpDuel(state, challenger, opts = {}) {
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
