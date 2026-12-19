import { LocalStorage, ShareTypedStorage } from '@zos/storage'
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

let _storage = null
let _shared = null
let _stepSensor = null
let _hrSensor = null
let _vibrator = null
let _vibeTimer = null

function getStorage() {
  if (!_storage) {
    try {
      _storage = new LocalStorage()
    } catch (_e) {
      _storage = null
    }
  }
  return _storage
}

function getShared() {
  if (!_shared) {
    try {
      _shared = new ShareTypedStorage(SHARE_SCOPE)
    } catch (_e) {
      _shared = null
    }
  }
  return _shared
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
  const shared = getShared()
  if (!shared || !state) return
  try {
    const snap = getWatchfaceSnapshot(state, Date.now())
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
    shared.putInt64('updatedAt', Date.now())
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
