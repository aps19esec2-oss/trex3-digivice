import { LocalStorage, ShareLocalStorage, ShareTypedStorage } from '@zos/storage'
import {
  openSync,
  writeSync,
  writeFileSync,
  readFileSync,
  closeSync,
  rmSync,
  O_WRONLY,
  O_RDWR,
  O_CREAT,
  O_TRUNC,
} from '@zos/fs'
import {
  Step,
  HeartRate,
  Vibrator,
  VIBRATOR_SCENE_SHORT_LIGHT,
  VIBRATOR_SCENE_SHORT_STRONG,
} from '@zos/sensor'
import {
  createInitialState,
  hydrateState,
  tickTime,
  getWatchfaceSnapshot,
} from './engine'

const STORAGE_KEY = 'digivice_state_v2'
const SHARE_SCOPE = 'digivice-sync'
const SHARE_LOCAL_FILE = 'digivice-share.json'
const SYNC_FILE = 'digivice_sync.json'
const LIVE_STATE_FILE = 'digivice_state_sync.json'
const SYSPRO_KEY = 'dv_sync_v2'

let _storage = null
let _shareLocal = null
let _shared = null
let _stepSensor = null
let _hrSensor = null
let _vibrator = null
let _vibeTimer = null
let _lastPublishedMs = 0

function getStorage() {
  if (!_storage) {
    try {
      if (typeof LocalStorage === 'function') {
        _storage = new LocalStorage()
      }
    } catch (_e) {
      _storage = null
    }
  }
  return _storage
}

function getShareLocal() {
  if (!_shareLocal) {
    try {
      if (typeof ShareLocalStorage === 'function') {
        _shareLocal = new ShareLocalStorage(SHARE_LOCAL_FILE)
      }
    } catch (_e) {
      _shareLocal = null
    }
  }
  return _shareLocal
}

function getShared() {
  if (!_shared) {
    try {
      if (typeof ShareTypedStorage === 'function') {
        _shared = new ShareTypedStorage(SHARE_SCOPE)
      }
    } catch (_e) {
      _shared = null
    }
  }
  return _shared
}

function toAsciiJson(obj) {
  return JSON.stringify(obj).replace(/[\u007f-\uffff]/g, (ch) => {
    return '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')
  })
}

function asciiToBuffer(str) {
  const buf = new ArrayBuffer(str.length)
  const u8 = new Uint8Array(buf)
  for (let i = 0; i < str.length; i += 1) {
    u8[i] = str.charCodeAt(i) & 0x7f
  }
  return buf
}

export function readWatchSteps() {
  try {
    if (!_stepSensor) _stepSensor = new Step()
    const val = _stepSensor.getCurrent()
    return typeof val === 'number' && val >= 0 ? Math.floor(val) : 0
  } catch (_e) {
    return 0
  }
}

export function readWatchHeartRate() {
  try {
    if (!_hrSensor) _hrSensor = new HeartRate()
    const cur = _hrSensor.getCurrent()
    if (typeof cur === 'number' && cur > 0) return Math.floor(cur)
    const last = _hrSensor.getLast()
    if (typeof last === 'number' && last > 0) return Math.floor(last)
    return 0
  } catch (_e) {
    return 0
  }
}

function playModeOnce(mode) {
  if (!_vibrator) return
  try {
    _vibrator.stop()
  } catch (_e) {}
  try {
    if (typeof _vibrator.setMode === 'function') {
      _vibrator.setMode(mode)
    }
    _vibrator.start()
  } catch (_e) {}
}

export function stopVibe() {
  if (_vibeTimer !== null) {
    clearTimeout(_vibeTimer)
    _vibeTimer = null
  }
  try {
    if (_vibrator && typeof _vibrator.stop === 'function') {
      _vibrator.stop()
    }
  } catch (_e) {}
}

export function vibe(kind = 'light') {
  try {
    if (!_vibrator) _vibrator = new Vibrator()
    if (_vibeTimer !== null) {
      clearTimeout(_vibeTimer)
      _vibeTimer = null
    }
    try {
      _vibrator.stop()
    } catch (_e) {}

    // API 3.6+ (T-Rex 3 / T-Rex 3 Pro): hardware-timed Action[] avoids firmware 4-pulse start({mode}) quirk
    let types = null
    try {
      if (typeof _vibrator.getType === 'function') {
        types = _vibrator.getType()
      }
    } catch (_e) {
      types = null
    }

    if (types && types.CONTINUOUS !== undefined && types.PAUSE !== undefined) {
      if (kind === 'double') {
        _vibrator.start([
          { type: types.CONTINUOUS, duration: 40 },
          { type: types.PAUSE, duration: 95 },
          { type: types.CONTINUOUS, duration: 40 },
        ])
        return
      }
      if (kind === 'notify') {
        _vibrator.start([
          { type: types.CONTINUOUS, duration: 60 },
          { type: types.PAUSE, duration: 110 },
          { type: types.CONTINUOUS, duration: 60 },
        ])
        return
      }
      const dur = kind === 'strong' ? 65 : 35
      _vibrator.start([{ type: types.CONTINUOUS, duration: dur }])
      return
    }

    // Fallback (< API 3.6): setMode(mode) + start() (never start({ mode }))
    const mode =
      kind === 'strong' || kind === 'notify'
        ? VIBRATOR_SCENE_SHORT_STRONG
        : VIBRATOR_SCENE_SHORT_LIGHT
    playModeOnce(mode)
    if (kind === 'double' || kind === 'notify') {
      _vibeTimer = setTimeout(() => {
        _vibeTimer = null
        playModeOnce(mode)
      }, kind === 'notify' ? 180 : 140)
    }
  } catch (_e) {}
}

function writeTextSyncVerified(filePath, payload, token) {
  try {
    let wrote = false
    if (typeof writeFileSync === 'function') {
      try {
        writeFileSync({
          path: filePath,
          data: payload,
          options: { encoding: 'utf8' },
        })
        if (typeof readFileSync === 'function') {
          const check = readFileSync({
            path: filePath,
            options: { encoding: 'utf8' },
          })
          wrote = typeof check === 'string' && check.indexOf(token) >= 0
        } else {
          wrote = true
        }
      } catch (_e) {
        wrote = false
      }
    }
    if (
      !wrote &&
      typeof openSync === 'function' &&
      typeof writeSync === 'function' &&
      typeof closeSync === 'function' &&
      typeof O_CREAT === 'number' &&
      typeof O_TRUNC === 'number'
    ) {
      try {
        if (typeof rmSync === 'function') rmSync({ path: filePath })
      } catch (_e) {}
      const buf = asciiToBuffer(payload)
      const writeMode = typeof O_RDWR === 'number' ? O_RDWR : O_WRONLY
      if (typeof writeMode === 'number') {
        const fd = openSync({
          path: filePath,
          flag: writeMode | O_CREAT | O_TRUNC,
        })
        if (typeof fd === 'number' && fd >= 0) {
          try {
            writeSync({
              fd,
              buffer: buf,
              options: { offset: 0, length: buf.byteLength },
            })
            wrote = true
          } finally {
            try {
              closeSync({ fd })
            } catch (_e) {
              try {
                closeSync(fd)
              } catch (_e2) {}
            }
          }
        }
      }
    }
    return wrote
  } catch (_e) {
    return false
  }
}

function buildLiveSyncPayload(state, nowMs) {
  return {
    schemaVersion: state.schemaVersion || 2,
    updatedAt: nowMs,
    lastTickMs: state.lastTickMs || nowMs,
    active: state.active,
    backup: state.backup
      ? {
          version: state.backup.version,
          speciesId: state.backup.speciesId,
          stage: state.backup.stage,
        }
      : null,
    settings: {
      speedMultiplier: state.settings && state.settings.speedMultiplier === 2 ? 2 : 1,
      stepDpEnabled: !(state.settings && state.settings.stepDpEnabled === false),
      selectedBg: (state.settings && state.settings.selectedBg) || 'grasslands',
      sleepOffsetHours:
        state.settings && Number.isFinite(Number(state.settings.sleepOffsetHours))
          ? Math.max(-4, Math.min(4, Math.round(Number(state.settings.sleepOffsetHours))))
          : 0,
    },
    quests: {
      v1Cleared: (state.quests && state.quests.v1Cleared) || 0,
      v2Cleared: (state.quests && state.quests.v2Cleared) || 0,
    },
    meta: {
      lastStepTotal: (state.meta && state.meta.lastStepTotal) || 0,
      stepDpRemainder: (state.meta && state.meta.stepDpRemainder) || 0,
      lastStepDateKey: (state.meta && state.meta.lastStepDateKey) || '',
    },
  }
}

export function publishWatchfaceSnapshot(state) {
  if (!state) return
  const rawNow = Date.now()
  const nowMs = rawNow > _lastPublishedMs ? rawNow : _lastPublishedMs + 1
  _lastPublishedMs = nowMs
  const token = String(nowMs)

  let snap = null
  let asciiJson = ''
  let filePayload = ''
  let liveAsciiJson = ''
  let liveFilePayload = ''
  let compact = ''
  try {
    snap = getWatchfaceSnapshot(state, nowMs)
    snap.updatedAt = nowMs
    asciiJson = toAsciiJson(snap)
    filePayload = `${asciiJson}\n`
    liveAsciiJson = toAsciiJson(buildLiveSyncPayload(state, nowMs))
    liveFilePayload = `${liveAsciiJson}\n`
    compact = [
      'v2',
      nowMs,
      snap.version,
      snap.speciesId,
      snap.stage,
      snap.hunger,
      snap.strength,
      snap.dp,
      snap.maxDp,
      snap.poopCount,
      snap.isSick,
      snap.isSleeping,
      snap.isFrozen,
      snap.hasAlert,
      snap.winRate,
      snap.zoneIndex,
      snap.canJogress,
    ].join('|')
  } catch (_e) {
    return
  }

  // Channel 1 (Authoritative): @zos/fs UTF-8 files in App 2039801 /data/
  writeTextSyncVerified(LIVE_STATE_FILE, liveFilePayload, token)
  writeTextSyncVerified(SYNC_FILE, filePayload, token)

  // Channel 2 (Secondary): @zos/storage ShareLocalStorage
  try {
    const sl = getShareLocal()
    if (sl) {
      try {
        sl.setItem('liveJson', liveAsciiJson)
      } catch (_e) {}
      try {
        sl.setItem('compact', compact)
      } catch (_e) {}
      try {
        sl.setItem('snapJson', asciiJson)
      } catch (_e) {}
      try {
        sl.setItem('snap', snap)
      } catch (_e) {}
    }
  } catch (_e) {}

  // Channel 3 (Tertiary): @zos/storage ShareTypedStorage
  try {
    const shared = getShared()
    if (shared) {
      try {
        shared.putString('compact', compact)
      } catch (_e) {}
      try {
        shared.putString('updatedAtStr', token)
      } catch (_e) {}
      try {
        shared.putString('snapJson', asciiJson)
      } catch (_e) {}
      try {
        shared.putString('liveJson', liveAsciiJson)
      } catch (_e) {}
      try {
        shared.putInt('version', snap.version)
        shared.putString('speciesId', String(snap.speciesId))
        shared.putString('nameZh', String(snap.nameZh))
        shared.putInt('stage', snap.stage)
        shared.putString('attr', String(snap.attr))
        shared.putInt('hunger', snap.hunger)
        shared.putInt('strength', snap.strength)
        shared.putInt('dp', snap.dp)
        shared.putInt('maxDp', snap.maxDp)
        shared.putInt('poopCount', snap.poopCount)
        shared.putInt('isSick', snap.isSick)
        shared.putInt('isSleeping', snap.isSleeping)
        shared.putInt('isFrozen', snap.isFrozen)
        shared.putInt('hasAlert', snap.hasAlert)
        shared.putInt('winRate', snap.winRate)
        shared.putInt('zoneIndex', snap.zoneIndex)
        shared.putString('zoneName', String(snap.zoneName))
        shared.putString('selectedBg', String(snap.selectedBg))
        shared.putInt('canJogress', snap.canJogress)
      } catch (_e) {}
      try {
        shared.putInt64('updatedAt', nowMs)
      } catch (_e) {}
    }
  } catch (_e) {}

  // Channel 4 (Quaternary): Legacy hmFS.SysProSetChars fallback
  try {
    if (typeof hmFS !== 'undefined' && typeof hmFS.SysProSetChars === 'function') {
      hmFS.SysProSetChars(SYSPRO_KEY, compact)
    }
  } catch (_e) {}
}

export function loadState() {
  const nowMs = Date.now()
  const steps = readWatchSteps()
  let state = null
  try {
    const store = getStorage()
    const raw = store ? store.getItem(STORAGE_KEY) : null
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
      state = hydrateState(parsed, nowMs)
    }
  } catch (_e) {
    state = null
  }
  if (!state) {
    state = createInitialState(1, nowMs)
  }
  tickTime(state, nowMs, steps)
  saveState(state)
  return state
}

export function saveState(state) {
  if (!state) return
  try {
    const store = getStorage()
    if (store) {
      store.setItem(STORAGE_KEY, JSON.stringify(state))
    }
  } catch (_e) {}
  publishWatchfaceSnapshot(state)
}

export function flushAppState(state) {
  if (!state) return
  try {
    tickTime(state, Date.now(), readWatchSteps())
  } catch (_e) {}
  saveState(state)
}

export function getAppState() {
  const app = getApp()
  if (!app.globalData.state) {
    app.globalData.state = loadState()
  }
  return app.globalData.state
}

export function setAppState(nextState) {
  const app = getApp()
  app.globalData.state = nextState
  saveState(nextState)
  return nextState
}
