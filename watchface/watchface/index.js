import { createWidget, widget, prop, align, text_style, event, show_level } from '@zos/ui'
import { Time, Step, HeartRate, Battery } from '@zos/sensor'
import { launchApp } from '@zos/router'
import { openSync, readSync, closeSync, O_RDONLY } from '@zos/fs'
import {
  FileSystem as ShareFileSystem,
  LocalStorage as ShareLocalStorage,
  TypedStorage,
} from '@zos/share-storage'
import { getScene, SCENE_AOD } from '@zos/app'

function makeSensor(Ctor) {
  if (typeof Ctor !== 'function') return null
  try {
    return new Ctor()
  } catch (_e) {
    return null
  }
}

function safeClose(fd) {
  try {
    closeSync({ fd })
  } catch (_e) {
    try {
      closeSync(fd)
    } catch (_e2) {}
  }
}

const DIGIVICE_APP_ID = 2039801
const SHARE_SCOPE = 'digivice-sync'
const SHARE_LOCAL_FILE = 'digivice-share.json'
const SYNC_FILE = 'digivice_sync.json'
const SYSPRO_KEY = 'dv_sync_v2'

const SPECIES_NAME_ZH = {
  egg_v1: 'Ver.1 數碼蛋',
  egg_v2: 'Ver.2 數碼蛋',
  botamon: '黑球獸',
  koromon: '滾球獸',
  agumon: '亞古獸',
  betamon: '比特獸',
  greymon: '暴龍獸',
  tyranomon: '巨龍獸',
  devimon: '惡魔獸',
  meramon: '火焰獸',
  airdramon: '飛龍獸',
  seadramon: '海龍獸',
  numemon: '鼻涕獸',
  metalgreymon_vi: '機械暴龍獸',
  mamemon: '豆豆獸',
  monzaemon: '熊仔獸',
  blitzgreymon: '電光暴龍獸',
  banchomamemon: '番長豆豆獸',
  shinmonzaemon: '真熊仔獸',
  punimon: '布尼獸',
  tsunomon: '獨角獸',
  gabumon: '加布獸',
  elecmon: '艾力獸',
  kabuterimon: '比多獸',
  garurumon: '加魯魯獸',
  angemon: '天使獸',
  yukidarumon: '雪人獸',
  birdramon: '巴多拉獸',
  whamon: '巨鯨獸',
  vegimon: '鼻屎獸',
  skullgreymon: '喪屍暴龍獸',
  metalmamemon: '金屬豆豆獸',
  vademon: '宇宙腦魔獸',
  skullmammon: '喪屍長毛象獸',
  cresgarurumon: '偃月加魯魯獸',
  ebemon: '外星獸',
  omegamon_alters: '奧米加獸 Alter-S',
}

function decodeUtf8(u8, len) {
  let out = ''
  let i = 0
  const end = Math.min(len, u8.length)
  while (i < end) {
    const c = u8[i++]
    if (c === 0 || c === 10 || c === 13) break
    if (c < 0x80) {
      out += String.fromCharCode(c)
    } else if ((c & 0xe0) === 0xc0 && i < end) {
      const c2 = u8[i++] & 0x3f
      out += String.fromCharCode(((c & 0x1f) << 6) | c2)
    } else if ((c & 0xf0) === 0xe0 && i + 1 < end) {
      const c2 = u8[i++] & 0x3f
      const c3 = u8[i++] & 0x3f
      out += String.fromCharCode(((c & 0x0f) << 12) | (c2 << 6) | c3)
    } else if ((c & 0xf8) === 0xf0 && i + 2 < end) {
      const c2 = u8[i++] & 0x3f
      const c3 = u8[i++] & 0x3f
      const c4 = u8[i++] & 0x3f
      let cp = ((c & 0x07) << 18) | (c2 << 12) | (c3 << 6) | c4
      cp -= 0x10000
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff))
    }
  }
  return out
}

function toInt(val, def) {
  const n = Number(val)
  return Number.isFinite(n) ? Math.floor(n) : def
}

function normalizeSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null
  const speciesId = typeof raw.speciesId === 'string' ? raw.speciesId : ''
  if (!speciesId || !SPECIES_NAME_ZH[speciesId]) return null
  const version = toInt(raw.version, 1) === 2 ? 2 : 1
  const zoneIndex = Math.max(0, toInt(raw.zoneIndex, 0))
  const nameZh =
    typeof raw.nameZh === 'string' && raw.nameZh.length > 0
      ? raw.nameZh
      : SPECIES_NAME_ZH[speciesId]
  const zoneName =
    typeof raw.zoneName === 'string' && raw.zoneName.length > 0
      ? raw.zoneName
      : `V${version} A${Math.min(8, zoneIndex + 1)}`
  const updatedAtNum = Number(raw.updatedAt)
  return {
    version,
    speciesId,
    nameZh,
    stage: Math.max(0, Math.min(7, toInt(raw.stage, 0))),
    hunger: Math.max(0, toInt(raw.hunger, 0)),
    strength: Math.max(0, toInt(raw.strength, 0)),
    dp: Math.max(0, toInt(raw.dp, 0)),
    maxDp: Math.max(0, toInt(raw.maxDp, 15)),
    poopCount: Math.max(0, toInt(raw.poopCount, 0)),
    isSick: toInt(raw.isSick, 0) ? 1 : 0,
    isSleeping: toInt(raw.isSleeping, 0) ? 1 : 0,
    isFrozen: toInt(raw.isFrozen, 0) ? 1 : 0,
    hasAlert: toInt(raw.hasAlert, 0) ? 1 : 0,
    winRate: Math.max(0, Math.min(100, toInt(raw.winRate, 0))),
    zoneIndex,
    zoneName,
    canJogress: toInt(raw.canJogress, 0) ? 1 : 0,
    updatedAt: Number.isFinite(updatedAtNum) && updatedAtNum > 0 ? updatedAtNum : 0,
  }
}

function parseSyncJson(text) {
  if (typeof text !== 'string' || !text) return null
  const cutNull = text.indexOf('\0')
  let clean = cutNull >= 0 ? text.slice(0, cutNull) : text
  const cutNl = clean.indexOf('\n')
  if (cutNl >= 0) clean = clean.slice(0, cutNl)
  clean = clean.trim()
  if (!clean) return null
  try {
    return normalizeSnapshot(JSON.parse(clean))
  } catch (_e) {
    return null
  }
}

function parseSysPro(str) {
  if (typeof str !== 'string' || !str) return null
  const parts = str.split('|')
  if (parts.length < 17 || parts[0] !== 'v2') return null
  return normalizeSnapshot({
    updatedAt: Number(parts[1]),
    version: parts[2],
    speciesId: parts[3],
    stage: parts[4],
    hunger: parts[5],
    strength: parts[6],
    dp: parts[7],
    maxDp: parts[8],
    poopCount: parts[9],
    isSick: parts[10],
    isSleeping: parts[11],
    isFrozen: parts[12],
    hasAlert: parts[13],
    winRate: parts[14],
    zoneIndex: parts[15],
    canJogress: parts[16],
  })
}

// Clock digit pixel dimensions (5x7 * cell 8 = 40x56, colon = 16x56)
const DIGIT_W = 40
const COLON_W = 16
const DIGIT_H = 56
const DIGIT_GAP = 4
const CLOCK_Y = 74
const SCREEN_W = 480

// Digimon stage center & walking bounds inside [84, 160, 396, 322]
const PET_BASE_X = 176
const PET_BASE_Y = 170
const PET_PACE_MAX = 64
const PET_PACE_STEP = 16

const STAGE_LABEL = ['蛋', '幼I', '幼II', '成長', '成熟', '完全', '究極', '超究']
const WEEK_ZH = ['', '一', '二', '三', '四', '五', '六', '日']

const AOD_SL =
  typeof show_level.ONLY_AOD !== 'undefined' ? show_level.ONLY_AOD : show_level.ONAL_AOD

function fallbackSpeciesForSteps(steps) {
  if (steps >= 12000) return { speciesId: 'omegamon_alters', nameZh: '奧米加獸Alter-S', stage: 7 }
  if (steps >= 9000) return { speciesId: 'blitzgreymon', nameZh: '電光暴龍獸', stage: 6 }
  if (steps >= 6000) return { speciesId: 'metalgreymon_vi', nameZh: '機械暴龍獸', stage: 5 }
  if (steps >= 3000) return { speciesId: 'greymon', nameZh: '暴龍獸', stage: 4 }
  if (steps >= 500) return { speciesId: 'agumon', nameZh: '亞古獸', stage: 3 }
  return { speciesId: 'koromon', nameZh: '滾球獸', stage: 2 }
}

WatchFace({
  onInit() {
    this.isAodScene = false
    this.timeSensor = null
    this.stepSensor = null
    this.hrSensor = null
    this.batterySensor = null
    this.animTimer = null
    this.resumeTimer1 = null
    this.resumeTimer2 = null
    this.frame = 0
    this.syncTick = 0
    this.lastSyncSig = ''
    this.syncDiag = ''
    this.lastTodayHrCheckMs = 0
    this.cachedTodayHr = 0
    this.lastTopSteps = ''
    this.lastTopHr = ''
    this.lastBattText = ''
    this.lastStepArcKey = ''
    this.lastBattArcKey = ''
    this.paceX = 0
    this.paceDir = 1
    this.hopY = 0
    this.activeSpeciesId = 'greymon'
    this.syncData = null
    this.w = {}
  },

  build() {
    try {
      this.isAodScene =
        typeof getScene === 'function' &&
        typeof SCENE_AOD !== 'undefined' &&
        getScene() === SCENE_AOD
    } catch (_e) {
      this.isAodScene = false
    }

    this.timeSensor = makeSensor(Time)

    // Separate lightweight AOD scene instance (OPR <= 10%, no health sensors or anim timer)
    if (this.isAodScene) {
      this.w.clockAod = []
      for (let i = 0; i < 5; i += 1) {
        const cw = i === 2 ? COLON_W : DIGIT_W
        this.w.clockAod.push(
          createWidget(widget.IMG, {
            x: 100 + i * 44,
            y: CLOCK_Y,
            w: cw,
            h: DIGIT_H,
            src: i === 2 ? 'clock_aod/colon.png' : 'clock_aod/0.png',
            show_level: AOD_SL,
          })
        )
      }
      this.w.petAod = createWidget(widget.IMG, {
        x: 192,
        y: 186,
        w: 96,
        h: 96,
        src: 'aod/greymon.png',
        show_level: AOD_SL,
      })

      this.w.delegate = createWidget(widget.WIDGET_DELEGATE, {
        resume_call: () => {
          this.refreshSync(true)
          this.updateClock()
        },
      })

      this.onMinuteCb = () => {
        this.updateClock()
        this.refreshSync(false)
      }
      try {
        if (this.timeSensor && typeof this.timeSensor.onPerMinute === 'function') {
          this.timeSensor.onPerMinute(this.onMinuteCb)
        }
      } catch (_e) {}

      this.refreshSync(true)
      this.updateClock()
      return
    }

    this.stepSensor = makeSensor(Step)
    this.hrSensor = makeSensor(HeartRate)
    this.batterySensor = makeSensor(Battery)

    // ===== NORMAL MODE BACKGROUND =====
    createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: 480,
      h: 480,
      src: 'bg_wf.png',
      show_level: show_level.ONLY_NORMAL,
    })

    // Left arc: Step / DP Progress (cyan)
    this.w.stepArc = createWidget(widget.ARC_PROGRESS, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 222,
      end_angle: 318,
      line_width: 8,
      color: 0x00e5ff,
      level: 0,
      show_level: show_level.ONLY_NORMAL,
    })

    // Right arc: Battery % (emerald)
    this.w.battArc = createWidget(widget.ARC_PROGRESS, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 138,
      end_angle: 42,
      line_width: 8,
      color: 0x4ade80,
      level: 100,
      show_level: show_level.ONLY_NORMAL,
    })

    // ===== TOP BIOMETRICS (STEPS + HEART RATE) =====
    this.w.topSteps = createWidget(widget.TEXT, {
      x: 112,
      y: 42,
      w: 132,
      h: 28,
      color: 0x38bdf8,
      text_size: 21,
      align_h: align.RIGHT,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '步 0',
      show_level: show_level.ONLY_NORMAL,
    })

    this.w.topHr = createWidget(widget.TEXT, {
      x: 256,
      y: 42,
      w: 112,
      h: 28,
      color: 0xfb7185,
      text_size: 21,
      align_h: align.LEFT,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '♥ --',
      show_level: show_level.ONLY_NORMAL,
    })

    // ===== DYNAMIC PIXEL CLOCK (NORMAL + AOD) =====
    this.w.clockNorm = []
    this.w.clockAod = []
    for (let i = 0; i < 5; i += 1) {
      const cw = i === 2 ? COLON_W : DIGIT_W
      this.w.clockNorm.push(
        createWidget(widget.IMG, {
          x: 100 + i * 44,
          y: CLOCK_Y,
          w: cw,
          h: DIGIT_H,
          src: i === 2 ? 'clock/colon.png' : 'clock/0.png',
          show_level: show_level.ONLY_NORMAL,
        })
      )
      this.w.clockAod.push(
        createWidget(widget.IMG, {
          x: 100 + i * 44,
          y: CLOCK_Y,
          w: cw,
          h: DIGIT_H,
          src: i === 2 ? 'clock_aod/colon.png' : 'clock_aod/0.png',
          show_level: AOD_SL,
        })
      )
    }

    // Date line below clock (normal mode)
    this.w.dateText = createWidget(widget.TEXT, {
      x: 120,
      y: 132,
      w: 240,
      h: 26,
      color: 0x94a3b8,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // ===== CENTER WALKING DIGIMON =====
    this.w.petSprite = createWidget(widget.IMG, {
      x: PET_BASE_X,
      y: PET_BASE_Y,
      w: 128,
      h: 128,
      src: 'sprites/greymon_0.png',
      show_level: show_level.ONLY_NORMAL,
    })

    // Low-OPR outline silhouette for AOD
    this.w.petAod = createWidget(widget.IMG, {
      x: 192,
      y: 186,
      w: 96,
      h: 96,
      src: 'aod/greymon.png',
      show_level: AOD_SL,
    })

    // Status icons (freeze / sick / zzz / alert / poop) inside wide stage
    this.w.alertIcon = createWidget(widget.IMG, {
      x: 352,
      y: 168,
      w: 32,
      h: 32,
      src: 'icons/alert_sm.png',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.alertIcon.setProperty(prop.VISIBLE, false)

    this.w.poopIcon = createWidget(widget.IMG, {
      x: 96,
      y: 276,
      w: 32,
      h: 32,
      src: 'icons/poop_sm.png',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.poopIcon.setProperty(prop.VISIBLE, false)

    // Pet name & stage pill below stage frame
    this.w.petPill = createWidget(widget.TEXT, {
      x: 90,
      y: 328,
      w: 300,
      h: 28,
      color: 0xfde047,
      text_size: 21,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // Zone / DP / Win% line
    this.w.zoneText = createWidget(widget.TEXT, {
      x: 90,
      y: 360,
      w: 300,
      h: 28,
      color: 0x38bdf8,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '點擊暴龍開啟 DMC 育成',
      show_level: show_level.ONLY_NORMAL,
    })

    // Bottom battery & launch hint
    this.w.battText = createWidget(widget.TEXT, {
      x: 118,
      y: 394,
      w: 244,
      h: 26,
      color: 0x94a3b8,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // Transparent interactive hit area over full walking stage -> Launch Mini Program
    this.w.tapZone = createWidget(widget.IMG, {
      x: 84,
      y: 160,
      w: 312,
      h: 162,
      src: '',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.tapZone.addEventListener(event.CLICK_DOWN, () => {
      try {
        launchApp({
          appId: DIGIVICE_APP_ID,
          url: 'page/index',
          native: false,
        })
      } catch (_e) {}
    })

    // Sensor listeners (individually guarded so one missing API cannot break the rest)
    this.onMinuteCb = () => this.updateClock()
    this.onStepCb = () => this.updateMetrics()
    this.onHrCb = () => this.updateMetrics()
    this.onBattCb = () => this.updateMetrics()

    try {
      if (this.timeSensor && typeof this.timeSensor.onPerMinute === 'function') {
        this.timeSensor.onPerMinute(this.onMinuteCb)
      }
    } catch (_e) {}
    try {
      if (this.stepSensor && typeof this.stepSensor.onChange === 'function') {
        this.stepSensor.onChange(this.onStepCb)
      }
    } catch (_e) {}
    try {
      if (this.hrSensor && typeof this.hrSensor.onLastChange === 'function') {
        this.hrSensor.onLastChange(this.onHrCb)
      }
    } catch (_e) {}
    try {
      if (this.batterySensor && typeof this.batterySensor.onChange === 'function') {
        this.batterySensor.onChange(this.onBattCb)
      }
    } catch (_e) {}

    // Lifecycle delegate for resume/pause
    this.w.delegate = createWidget(widget.WIDGET_DELEGATE, {
      resume_call: () => {
        this.refreshSync(true)
        this.updateClock()
        this.updateMetrics()
        this.startAnim()
        this.scheduleResumeRecheck()
      },
      pause_call: () => {
        this.clearResumeTimers()
        this.stopAnim()
      },
    })

    this.refreshSync(true)
    this.updateClock()
    this.updateMetrics()
    this.startAnim()
  },

  readSharedState() {
    const candidates = []
    const diagParts = []
    const pushCand = (snap, tag) => {
      if (snap && snap.speciesId && SPECIES_NAME_ZH[snap.speciesId]) {
        const isFile = tag === 'F1' || tag === 'F1b' || tag === 'HF' || tag === 'SF'
        candidates.push({ snap, tag, isFile })
        return true
      }
      return false
    }

    // Channel 1a (Primary): @zos/fs openSync with options.appId (API 3.0+)
    let fsGot = false
    try {
      if (
        typeof openSync === 'function' &&
        typeof readSync === 'function' &&
        typeof closeSync === 'function'
      ) {
        const fd = openSync({
          path: SYNC_FILE,
          flag: typeof O_RDONLY === 'number' ? O_RDONLY : 0,
          options: { appId: DIGIVICE_APP_ID },
        })
        if (typeof fd === 'number' && fd >= 0) {
          try {
            const buffer = new ArrayBuffer(2048)
            const res = readSync({ fd, buffer })
            if (!(typeof res === 'number' && res < 0)) {
              const maxLen = typeof res === 'number' && res > 0 ? Math.min(res, 2048) : 2048
              const text = decodeUtf8(new Uint8Array(buffer), maxLen)
              fsGot = pushCand(parseSyncJson(text), 'F1')
              diagParts.push(fsGot ? 'F1:ok' : `F1:p${text.length}`)
            } else {
              diagParts.push(`F1:r${res}`)
            }
          } finally {
            safeClose(fd)
          }
        } else {
          diagParts.push(`F1:${typeof fd === 'number' ? fd : 'n'}`)
        }
      } else {
        diagParts.push('F1:na')
      }
    } catch (_e) {
      diagParts.push('F1:err')
    }

    // Channel 1b: @zos/fs openSync with lowercase options.appid fallback
    if (!fsGot) {
      try {
        if (
          typeof openSync === 'function' &&
          typeof readSync === 'function' &&
          typeof closeSync === 'function'
        ) {
          const fd = openSync({
            path: SYNC_FILE,
            flag: typeof O_RDONLY === 'number' ? O_RDONLY : 0,
            options: { appid: DIGIVICE_APP_ID },
          })
          if (typeof fd === 'number' && fd >= 0) {
            try {
              const buffer = new ArrayBuffer(2048)
              const res = readSync({ fd, buffer })
              if (!(typeof res === 'number' && res < 0)) {
                const maxLen = typeof res === 'number' && res > 0 ? Math.min(res, 2048) : 2048
                const text = decodeUtf8(new Uint8Array(buffer), maxLen)
                fsGot = pushCand(parseSyncJson(text), 'F1b')
              }
            } finally {
              safeClose(fd)
            }
          }
        }
      } catch (_e) {}
    }

    // Channel 1c: Legacy hmFS.open with { appid }
    try {
      if (
        typeof hmFS !== 'undefined' &&
        typeof hmFS.open === 'function' &&
        typeof hmFS.read === 'function'
      ) {
        const flag = typeof hmFS.O_RDONLY === 'number' ? hmFS.O_RDONLY : 0
        const fh = hmFS.open(SYNC_FILE, flag, { appid: DIGIVICE_APP_ID })
        if (typeof fh === 'number' && fh >= 0) {
          try {
            const buffer = new ArrayBuffer(2048)
            hmFS.read(fh, buffer, 0, 2048)
            const text = decodeUtf8(new Uint8Array(buffer), 2048)
            pushCand(parseSyncJson(text), 'HF')
          } finally {
            try {
              if (typeof hmFS.close === 'function') hmFS.close(fh)
            } catch (_e) {}
          }
        }
      }
    } catch (_e) {}

    // Channel 2 (Secondary): @zos/share-storage FileSystem
    try {
      if (typeof ShareFileSystem === 'function') {
        const fs = new ShareFileSystem(DIGIVICE_APP_ID)
        let sfGot = false
        try {
          const data = fs.readFileSync({
            path: SYNC_FILE,
            options: { encoding: 'utf8' },
          })
          if (typeof data === 'string' && data.length > 0) {
            sfGot = pushCand(parseSyncJson(data), 'SF')
          } else if (data && typeof data.byteLength === 'number' && data.byteLength > 0) {
            const text = decodeUtf8(new Uint8Array(data), data.byteLength)
            sfGot = pushCand(parseSyncJson(text), 'SF')
          }
        } catch (_e) {}
        if (!sfGot && typeof fs.openSync === 'function' && typeof fs.readSync === 'function') {
          const fd = fs.openSync({ path: SYNC_FILE })
          if (typeof fd === 'number' && fd >= 0) {
            try {
              const buffer = new ArrayBuffer(2048)
              const res = fs.readSync({ fd, buffer })
              if (!(typeof res === 'number' && res < 0)) {
                const maxLen = typeof res === 'number' && res > 0 ? Math.min(res, 2048) : 2048
                const text = decodeUtf8(new Uint8Array(buffer), maxLen)
                sfGot = pushCand(parseSyncJson(text), 'SF')
              }
            } finally {
              try {
                fs.closeSync(fd)
              } catch (_e) {}
            }
          }
        }
        diagParts.push(sfGot ? 'SF:ok' : 'SF:0')
      } else {
        diagParts.push('SF:na')
      }
    } catch (_e) {
      diagParts.push('SF:err')
    }

    // Channel 3 (Tertiary): @zos/share-storage LocalStorage (fresh instance avoids stale RAM cache)
    try {
      if (typeof ShareLocalStorage === 'function') {
        const store = new ShareLocalStorage(DIGIVICE_APP_ID, SHARE_LOCAL_FILE)
        if (!store.isExisted || store.isExisted()) {
          let slGot = false
          try {
            const compact = store.getItem('compact', '')
            if (typeof compact === 'string' && compact.length > 0) {
              slGot = pushCand(parseSysPro(compact), 'SL') || slGot
            }
          } catch (_e) {}
          try {
            const jsonStr = store.getItem('snapJson', '')
            if (typeof jsonStr === 'string' && jsonStr.length > 0) {
              slGot = pushCand(parseSyncJson(jsonStr), 'SL') || slGot
            }
          } catch (_e) {}
          try {
            const raw = store.getItem('snap', null)
            if (raw) {
              slGot = pushCand(normalizeSnapshot(raw), 'SL') || slGot
            }
          } catch (_e) {}
          diagParts.push(slGot ? 'SL:ok' : 'SL:0')
        }
      }
    } catch (_e) {
      diagParts.push('SL:err')
    }

    // Channel 4 (Quaternary): @zos/share-storage TypedStorage (fresh instance)
    try {
      if (typeof TypedStorage === 'function') {
        const store = new TypedStorage(DIGIVICE_APP_ID, SHARE_SCOPE)
        let tsGot = false
        try {
          const compact = store.getString('compact', '')
          if (typeof compact === 'string' && compact.length > 0) {
            tsGot = pushCand(parseSysPro(compact), 'TS') || tsGot
          }
        } catch (_e) {}
        if (!tsGot) {
          try {
            const jsonSnap = parseSyncJson(store.getString('snapJson', ''))
            if (jsonSnap) {
              tsGot = pushCand(jsonSnap, 'TS') || tsGot
            }
          } catch (_e) {}
        }
        if (!tsGot) {
          try {
            const speciesId = store.getString('speciesId', '')
            if (speciesId) {
              let updatedAt = 0
              try {
                updatedAt = Number(store.getString('updatedAtStr', '0')) || 0
              } catch (_e) {}
              if (!updatedAt) {
                try {
                  updatedAt = store.getInt64('updatedAt', 0) || 0
                } catch (_e) {}
              }
              const getIntSafe = (k, d) => {
                try {
                  return store.getInt(k, d)
                } catch (_e) {
                  return d
                }
              }
              const getStrSafe = (k, d) => {
                try {
                  return store.getString(k, d)
                } catch (_e) {
                  return d
                }
              }
              tsGot = pushCand(
                normalizeSnapshot({
                  version: getIntSafe('version', 1),
                  speciesId,
                  nameZh: getStrSafe('nameZh', ''),
                  stage: getIntSafe('stage', 0),
                  hunger: getIntSafe('hunger', 0),
                  strength: getIntSafe('strength', 0),
                  dp: getIntSafe('dp', 0),
                  maxDp: getIntSafe('maxDp', 15),
                  poopCount: getIntSafe('poopCount', 0),
                  isSick: getIntSafe('isSick', 0),
                  isSleeping: getIntSafe('isSleeping', 0),
                  isFrozen: getIntSafe('isFrozen', 0),
                  hasAlert: getIntSafe('hasAlert', 0),
                  winRate: getIntSafe('winRate', 0),
                  zoneIndex: getIntSafe('zoneIndex', 0),
                  zoneName: getStrSafe('zoneName', 'V1 A1'),
                  canJogress: getIntSafe('canJogress', 0),
                  updatedAt,
                }),
                'TS'
              )
            }
          } catch (_e) {}
        }
        diagParts.push(tsGot ? 'TS:ok' : 'TS:0')
      } else {
        diagParts.push('TS:na')
      }
    } catch (_e) {
      diagParts.push('TS:err')
    }

    // Channel 5 (Fallback): Legacy hmFS.SysProGetChars
    try {
      if (typeof hmFS !== 'undefined' && typeof hmFS.SysProGetChars === 'function') {
        const compact = hmFS.SysProGetChars(SYSPRO_KEY)
        if (typeof compact === 'string' && compact.length > 0) {
          pushCand(parseSysPro(compact), 'SP')
        }
      }
    } catch (_e) {}

    if (candidates.length === 0) {
      this.syncDiag = diagParts.join(',')
      return null
    }
    this.syncDiag = ''
    let best = candidates[0]
    for (let i = 1; i < candidates.length; i += 1) {
      const cur = candidates[i]
      if (
        cur.snap.updatedAt > best.snap.updatedAt ||
        (cur.snap.updatedAt === best.snap.updatedAt && cur.isFile && !best.isFile)
      ) {
        best = cur
      }
    }
    return best.snap
  },

  refreshSync(force = false) {
    try {
      const steps = this.isAodScene ? 0 : this.getSteps()
      const nextData = this.readSharedState()
      let sig = ''
      let fb = null
      if (nextData && nextData.speciesId) {
        sig = [
          'S',
          nextData.speciesId,
          nextData.version,
          nextData.stage,
          nextData.hunger,
          nextData.strength,
          nextData.dp,
          nextData.maxDp,
          nextData.poopCount,
          nextData.isSick,
          nextData.isSleeping,
          nextData.isFrozen,
          nextData.hasAlert,
          nextData.winRate,
          nextData.zoneName,
          nextData.canJogress,
          nextData.updatedAt,
        ].join('|')
      } else {
        fb = fallbackSpeciesForSteps(steps)
        sig = `F|${fb.speciesId}|${fb.stage}|${this.syncDiag}`
      }

      if (!force && sig === this.lastSyncSig) {
        return false
      }
      this.lastSyncSig = sig
      this.syncData = nextData

      const prevSpecies = this.activeSpeciesId
      if (this.syncData && this.syncData.speciesId) {
        this.activeSpeciesId = this.syncData.speciesId
      } else if (fb) {
        this.activeSpeciesId = fb.speciesId
      }
      if (this.activeSpeciesId !== prevSpecies) {
        this.frame = 0
      }

      // Always keep AOD outline sprite in sync
      if (this.w.petAod) {
        try {
          this.w.petAod.setProperty(prop.MORE, {
            x: 192,
            y: 186,
            w: 96,
            h: 96,
            src: `aod/${this.activeSpeciesId}.png`,
          })
        } catch (_e) {}
      }

      if (this.isAodScene) {
        return true
      }

      if (this.syncData && this.syncData.speciesId) {
        const stageTxt = STAGE_LABEL[this.syncData.stage] || ''
        const h = this.syncData.hunger
        const s = this.syncData.strength
        this.w.petPill.setProperty(
          prop.TEXT,
          `V${this.syncData.version} ${this.syncData.nameZh}·${stageTxt} 飽${h}筋${s}`
        )

        if (this.syncData.isFrozen) {
          this.w.alertIcon.setProperty(prop.MORE, {
            x: 352,
            y: 168,
            w: 32,
            h: 32,
            src: 'icons/freeze_sm.png',
          })
          this.w.alertIcon.setProperty(prop.VISIBLE, true)
        } else if (this.syncData.isSick) {
          this.w.alertIcon.setProperty(prop.MORE, {
            x: 352,
            y: 168,
            w: 32,
            h: 32,
            src: 'icons/sick_sm.png',
          })
          this.w.alertIcon.setProperty(prop.VISIBLE, true)
        } else if (this.syncData.isSleeping) {
          this.w.alertIcon.setProperty(prop.MORE, {
            x: 352,
            y: 168,
            w: 32,
            h: 32,
            src: 'icons/zzz_sm.png',
          })
          this.w.alertIcon.setProperty(prop.VISIBLE, true)
        } else if (this.syncData.hasAlert || this.syncData.canJogress) {
          this.w.alertIcon.setProperty(prop.MORE, {
            x: 352,
            y: 168,
            w: 32,
            h: 32,
            src: 'icons/alert_sm.png',
          })
          this.w.alertIcon.setProperty(prop.VISIBLE, true)
        } else {
          this.w.alertIcon.setProperty(prop.VISIBLE, false)
        }

        this.w.poopIcon.setProperty(prop.VISIBLE, this.syncData.poopCount > 0)

        if (this.syncData.canJogress) {
          this.w.zoneText.setProperty(prop.TEXT, '★ 可合體！Alter-S 啟動 ★')
        } else if (this.syncData.isFrozen) {
          this.w.zoneText.setProperty(prop.TEXT, '❄️ 冰箱冷凍中 · 點擊解凍')
        } else {
          const dpTxt = this.syncData.maxDp > 0 ? `DP ${this.syncData.dp}/${this.syncData.maxDp}` : '孵化育成中'
          this.w.zoneText.setProperty(
            prop.TEXT,
            `${this.syncData.zoneName} · ${dpTxt} · 勝${this.syncData.winRate}%`
          )
        }
      } else {
        this.w.petPill.setProperty(prop.TEXT, `${fb.nameZh} · ${STAGE_LABEL[fb.stage]}`)
        this.w.alertIcon.setProperty(prop.VISIBLE, false)
        this.w.poopIcon.setProperty(prop.VISIBLE, false)
        const diagLabel = this.syncDiag ? `未同步(${this.syncDiag}) · ` : ''
        this.w.zoneText.setProperty(prop.TEXT, `${diagLabel}點擊暴龍開啟App`)
      }

      this.renderPetFrame()
      if (!force) {
        this.updateMetrics()
      }
      return true
    } catch (_e) {
      return false
    }
  },

  getSteps() {
    try {
      if (!this.stepSensor || typeof this.stepSensor.getCurrent !== 'function') return 0
      const val = Number(this.stepSensor.getCurrent())
      return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0
    } catch (_e) {
      return 0
    }
  },

  getStepTarget() {
    try {
      if (!this.stepSensor || typeof this.stepSensor.getTarget !== 'function') return 8000
      const val = Number(this.stepSensor.getTarget())
      return Number.isFinite(val) && val > 0 ? Math.max(1000, Math.floor(val)) : 8000
    } catch (_e) {
      return 8000
    }
  },

  getHr() {
    if (!this.hrSensor) return 0
    try {
      if (typeof this.hrSensor.getLast === 'function') {
        const last = Number(this.hrSensor.getLast())
        if (Number.isFinite(last) && last > 0) return Math.floor(last)
      }
    } catch (_e) {}
    try {
      if (typeof this.hrSensor.getCurrent === 'function') {
        const cur = Number(this.hrSensor.getCurrent())
        if (Number.isFinite(cur) && cur > 0) return Math.floor(cur)
      }
    } catch (_e) {}
    try {
      const now = Date.now()
      if (now - this.lastTodayHrCheckMs >= 60000 || this.lastTodayHrCheckMs === 0) {
        this.lastTodayHrCheckMs = now
        if (typeof this.hrSensor.getToday === 'function') {
          const arr = this.hrSensor.getToday()
          if (Array.isArray(arr) && arr.length > 0) {
            let found = 0
            for (let i = arr.length - 1; i >= 0; i -= 1) {
              const v = Number(arr[i])
              if (Number.isFinite(v) && v > 0) {
                found = Math.floor(v)
                break
              }
            }
            this.cachedTodayHr = found
          }
        }
      }
      return this.cachedTodayHr > 0 ? this.cachedTodayHr : 0
    } catch (_e) {
      return this.cachedTodayHr > 0 ? this.cachedTodayHr : 0
    }
  },

  getBattery() {
    try {
      if (!this.batterySensor || typeof this.batterySensor.getCurrent !== 'function') return 0
      const val = Number(this.batterySensor.getCurrent())
      return Number.isFinite(val) ? Math.max(0, Math.min(100, Math.floor(val))) : 0
    } catch (_e) {
      return 0
    }
  },

  updateClock() {
    try {
      if (!this.timeSensor) return
      const is12h = this.timeSensor.getHourFormat() === 0
      const rawH = this.timeSensor.getFormatHour()
      const hStr = is12h ? String(rawH) : String(rawH).padStart(2, '0')
      const mStr = String(this.timeSensor.getMinutes()).padStart(2, '0')
      const chars = [
        hStr.length === 2 ? hStr[0] : null,
        hStr.length === 2 ? hStr[1] : hStr[0],
        ':',
        mStr[0],
        mStr[1],
      ]

      let totalW = 0
      let count = 0
      for (let i = 0; i < chars.length; i += 1) {
        if (chars[i] !== null) {
          totalW += chars[i] === ':' ? COLON_W : DIGIT_W
          count += 1
        }
      }
      totalW += DIGIT_GAP * Math.max(0, count - 1)
      let curX = Math.round((SCREEN_W - totalW) / 2)

      for (let i = 0; i < 5; i += 1) {
        const ch = chars[i]
        const normW = this.w.clockNorm && this.w.clockNorm[i]
        const aodW = this.w.clockAod && this.w.clockAod[i]
        if (ch === null) {
          if (normW) normW.setProperty(prop.VISIBLE, false)
          if (aodW) aodW.setProperty(prop.VISIBLE, false)
        } else {
          const w = ch === ':' ? COLON_W : DIGIT_W
          const fname = ch === ':' ? 'colon.png' : `${ch}.png`
          if (normW) {
            normW.setProperty(prop.MORE, {
              x: curX,
              y: CLOCK_Y,
              w,
              h: DIGIT_H,
              src: `clock/${fname}`,
            })
            normW.setProperty(prop.VISIBLE, true)
          }
          if (aodW) {
            aodW.setProperty(prop.MORE, {
              x: curX,
              y: CLOCK_Y,
              w,
              h: DIGIT_H,
              src: `clock_aod/${fname}`,
            })
            aodW.setProperty(prop.VISIBLE, true)
          }
          curX += w + DIGIT_GAP
        }
      }

      if (this.w.dateText) {
        const mo = this.timeSensor.getMonth()
        const da = this.timeSensor.getDay()
        const wk = this.timeSensor.getWeek()
        this.w.dateText.setProperty(prop.TEXT, `${mo}月${da}日  週${WEEK_ZH[wk] || ''}`)
      }
    } catch (_e) {}

    this.refreshSync(false)
    if (!this.isAodScene) {
      this.updateMetrics()
    }
  },

  updateMetrics() {
    if (this.isAodScene) return
    const steps = this.getSteps()
    const target = this.getStepTarget()
    const hr = this.getHr()
    const batt = this.getBattery()

    let stepPct = Math.min(100, Math.round((steps / target) * 100))
    if (this.syncData && this.syncData.maxDp > 0) {
      stepPct = Math.min(100, Math.round((this.syncData.dp / this.syncData.maxDp) * 100))
    }

    const stepColor = this.syncData && this.syncData.isFrozen ? 0x60a5fa : 0x00e5ff
    const stepArcKey = `${stepColor}|${stepPct}`
    if (this.w.stepArc && stepArcKey !== this.lastStepArcKey) {
      this.lastStepArcKey = stepArcKey
      try {
        this.w.stepArc.setProperty(prop.MORE, {
          center_x: 240,
          center_y: 240,
          radius: 224,
          start_angle: 222,
          end_angle: 318,
          line_width: 8,
          color: stepColor,
          level: stepPct,
        })
      } catch (_e) {}
    }

    const battColor = batt <= 20 ? 0xf43f5e : 0x4ade80
    const battArcKey = `${battColor}|${batt}`
    if (this.w.battArc && battArcKey !== this.lastBattArcKey) {
      this.lastBattArcKey = battArcKey
      try {
        this.w.battArc.setProperty(prop.MORE, {
          center_x: 240,
          center_y: 240,
          radius: 224,
          start_angle: 138,
          end_angle: 42,
          line_width: 8,
          color: battColor,
          level: batt,
        })
      } catch (_e) {}
    }

    const stepsText = `步 ${steps}`
    if (this.w.topSteps && stepsText !== this.lastTopSteps) {
      this.lastTopSteps = stepsText
      try {
        this.w.topSteps.setProperty(prop.TEXT, stepsText)
      } catch (_e) {}
    }

    const hrStr = hr > 0 ? String(hr) : '--'
    const hrText = `♥ ${hrStr}`
    if (this.w.topHr && hrText !== this.lastTopHr) {
      this.lastTopHr = hrText
      try {
        this.w.topHr.setProperty(prop.TEXT, hrText)
      } catch (_e) {}
    }

    const battStr = `電 ${batt}% · 輕觸暴龍進入育成`
    if (this.w.battText && battStr !== this.lastBattText) {
      this.lastBattText = battStr
      try {
        this.w.battText.setProperty(prop.TEXT, battStr)
      } catch (_e) {}
    }
  },

  renderPetFrame() {
    if (this.isAodScene || !this.w.petSprite) return
    const isFrozen = !!(this.syncData && this.syncData.isFrozen)
    const f = isFrozen ? 0 : this.frame
    try {
      this.w.petSprite.setProperty(prop.MORE, {
        x: PET_BASE_X + this.paceX,
        y: PET_BASE_Y + this.hopY,
        w: 128,
        h: 128,
        src: `sprites/${this.activeSpeciesId}_${f}.png`,
      })
    } catch (_e) {}
  },

  startAnim() {
    if (this.isAodScene) return
    this.stopAnim()
    this.animTimer = setInterval(() => {
      this.frame = this.frame === 0 ? 1 : 0
      this.syncTick = (this.syncTick + 1) % 4
      if (this.syncTick === 0) {
        this.refreshSync(false)
        this.updateMetrics()
      }
      const isFrozen = !!(this.syncData && this.syncData.isFrozen)
      const isSleeping = !!(this.syncData && this.syncData.isSleeping)
      const isEgg = !!(this.syncData && this.syncData.stage === 0)

      if (isFrozen || isSleeping) {
        this.paceX = 0
        this.hopY = 0
      } else if (isEgg) {
        this.paceX = this.frame === 0 ? -4 : 4
        this.hopY = 0
      } else {
        this.paceX += this.paceDir * PET_PACE_STEP
        if (this.paceX >= PET_PACE_MAX) {
          this.paceX = PET_PACE_MAX
          this.paceDir = -1
        } else if (this.paceX <= -PET_PACE_MAX) {
          this.paceX = -PET_PACE_MAX
          this.paceDir = 1
        }
        this.hopY = this.frame === 1 ? -6 : 0
      }
      this.renderPetFrame()
    }, 650)
  },

  stopAnim() {
    if (this.animTimer !== null) {
      clearInterval(this.animTimer)
      this.animTimer = null
    }
  },

  clearResumeTimers() {
    if (this.resumeTimer1 !== null) {
      clearTimeout(this.resumeTimer1)
      this.resumeTimer1 = null
    }
    if (this.resumeTimer2 !== null) {
      clearTimeout(this.resumeTimer2)
      this.resumeTimer2 = null
    }
  },

  scheduleResumeRecheck() {
    if (this.isAodScene) return
    this.clearResumeTimers()
    this.resumeTimer1 = setTimeout(() => {
      this.resumeTimer1 = null
      this.refreshSync(true)
      this.updateMetrics()
    }, 350)
    this.resumeTimer2 = setTimeout(() => {
      this.resumeTimer2 = null
      this.refreshSync(true)
      this.updateMetrics()
    }, 1200)
  },

  onDestroy() {
    this.clearResumeTimers()
    this.stopAnim()
    try {
      if (this.timeSensor && this.onMinuteCb && typeof this.timeSensor.offPerMinute === 'function') {
        this.timeSensor.offPerMinute(this.onMinuteCb)
      }
    } catch (_e) {}
    try {
      if (this.stepSensor && this.onStepCb && typeof this.stepSensor.offChange === 'function') {
        this.stepSensor.offChange(this.onStepCb)
      }
    } catch (_e) {}
    try {
      if (this.hrSensor && this.onHrCb && typeof this.hrSensor.offLastChange === 'function') {
        this.hrSensor.offLastChange(this.onHrCb)
      }
    } catch (_e) {}
    try {
      if (this.batterySensor && this.onBattCb && typeof this.batterySensor.offChange === 'function') {
        this.batterySensor.offChange(this.onBattCb)
      }
    } catch (_e) {}
  },
})
