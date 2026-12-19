import { LocalStorage, ShareLocalStorage, ShareTypedStorage } from '@zos/storage'
import {
  openSync,
  writeSync,
  writeFileSync,
  closeSync,
  O_WRONLY,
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
const SYSPRO_KEY = 'dv_sync_v2'

let _storage = null
let _shareLocal = null
let _shared = null
let _stepSensor = null
let _hrSensor = null
let _vibrator = null
let _vibeTimer = null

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

export function vibe(kind = 'light') {
  try {
    if (!_vibrator) _vibrator = new Vibrator()
    if (_vibeTimer !== null) {
      clearTimeout(_vibeTimer)
      _vibeTimer = null
    }
    if (kind === 'notify') {
      // Two crisp pulses instead of system 3-pulse notification pattern
      _vibrator.start({ mode: VIBRATOR_SCENE_SHORT_STRONG })
      _vibeTimer = setTimeout(() => {
        _vibeTimer = null
        try {
          if (_vibrator) _vibrator.start({ mode: VIBRATOR_SCENE_SHORT_STRONG })
        } catch (_e) {}
      }, 220)
      return
    }
    const mode = kind === 'strong' ? VIBRATOR_SCENE_SHORT_STRONG : VIBRATOR_SCENE_SHORT_LIGHT
    _vibrator.start({ mode })
  } catch (_e) {}
}

export function publishWatchfaceSnapshot(state) {
  if (!state) return
  const nowMs = Date.now()
  let snap = null
  let asciiJson = ''
  let filePayload = ''
  try {
    snap = getWatchfaceSnapshot(state, nowMs)
    snap.updatedAt = nowMs
    asciiJson = toAsciiJson(snap)
    filePayload = `${asciiJson}\n`
  } catch (_e) {
    return
  }

  // Channel 1 (Primary): @zos/fs persistent file in App 2039801 /data/digivice_sync.json
  try {
    let wrote = false
    if (
      typeof openSync === 'function' &&
      typeof writeSync === 'function' &&
      typeof closeSync === 'function' &&
      typeof O_WRONLY === 'number' &&
      typeof O_CREAT === 'number' &&
      typeof O_TRUNC === 'number'
    ) {
      const fd = openSync({
        path: SYNC_FILE,
        flag: O_WRONLY | O_CREAT | O_TRUNC,
      })
      if (typeof fd === 'number' && fd >= 0) {
        try {
          const buf = asciiToBuffer(filePayload)
          writeSync({ fd, buffer: buf })
          wrote = true
        } finally {
          try {
            closeSync({ fd })
          } catch (_e) {}
        }
      }
    }
    if (!wrote && typeof writeFileSync === 'function') {
      writeFileSync({
        path: SYNC_FILE,
        data: filePayload,
        options: { encoding: 'utf8' },
      })
    }
  } catch (_e) {}

  // Channel 2 (Secondary): @zos/storage ShareLocalStorage
  try {
    const sl = getShareLocal()
    if (sl) {
      sl.setItem('snap', snap)
    }
  } catch (_e) {}

  // Channel 3 (Tertiary): @zos/storage ShareTypedStorage
  try {
    const shared = getShared()
    if (shared) {
      shared.putString('snapJson', asciiJson)
      shared.putString('updatedAtStr', String(nowMs))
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
      shared.putInt64('updatedAt', nowMs)
    }
  } catch (_e) {}

  // Channel 4 (Quaternary): Legacy hmFS.SysProSetChars fallback
  try {
    if (typeof hmFS !== 'undefined' && typeof hmFS.SysProSetChars === 'function') {
      const compact = [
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
