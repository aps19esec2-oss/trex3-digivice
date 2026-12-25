import { createWidget, widget, prop, align, text_style, event, show_level } from '@zos/ui'
import { Time, Step, HeartRate, Battery, Vibrator, VIBRATOR_SCENE_SHORT_STRONG } from '@zos/sensor'
import { launchApp } from '@zos/router'
import { openSync, readSync, closeSync, O_RDONLY } from '@zos/fs'
import {
  FileSystem as ShareFileSystem,
  LocalStorage as ShareLocalStorage,
  TypedStorage,
} from '@zos/share-storage'
import { getScene, SCENE_AOD } from '@zos/app'
import {
  hydrateState,
  tickTime,
  getWatchfaceSnapshot,
  createBehaviorState,
  triggerHappyBehavior,
  stepBehavior,
  resolveSpriteSrc,
} from '../utils/engine'
import { STAGE_EVO_MS } from '../utils/species'
import { resolveBgAsset, getTimeOfDayPhase } from '../utils/quests'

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
const LIVE_STATE_FILE = 'digivice_state_sync.json'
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
  const isSick = toInt(raw.isSick, 0) ? 1 : 0
  const isSleeping = toInt(raw.isSleeping, 0) ? 1 : 0
  const isFrozen = toInt(raw.isFrozen, 0) ? 1 : 0
  const isDead = toInt(raw.isDead, 0) ? 1 : 0
  const hasAlert = toInt(raw.hasAlert, 0) ? 1 : 0
  const poopCount = Math.max(0, toInt(raw.poopCount, 0))
  const canJogress = toInt(raw.canJogress, 0) ? 1 : 0
  let alertKind = typeof raw.alertKind === 'string' ? raw.alertKind : ''
  let alertLabel = typeof raw.alertLabel === 'string' ? raw.alertLabel : ''
  if (!alertKind && !isDead && !isFrozen) {
    if (isSick) {
      alertKind = 'sick'
      alertLabel = '受傷快醫!'
    } else if (hasAlert) {
      alertKind = isSleeping ? 'sleep' : 'hunger'
      alertLabel = isSleeping ? '關燈睡覺!' : '呼叫注意!'
    } else if (poopCount >= 4) {
      alertKind = 'poop'
      alertLabel = `便便x${poopCount}!`
    } else if (canJogress) {
      alertKind = 'jogress'
      alertLabel = '可合體Alter-S!'
    }
  }
  return {
    version,
    speciesId,
    nameZh,
    stage: Math.max(0, Math.min(7, toInt(raw.stage, 0))),
    hunger: Math.max(0, toInt(raw.hunger, 0)),
    strength: Math.max(0, toInt(raw.strength, 0)),
    dp: Math.max(0, toInt(raw.dp, 0)),
    maxDp: Math.max(0, toInt(raw.maxDp, 15)),
    poopCount,
    isSick,
    isSleeping,
    isFrozen,
    isDead,
    deathReason: typeof raw.deathReason === 'string' ? raw.deathReason : '',
    hasAlert,
    alertKind,
    alertLabel,
    winRate: Math.max(0, Math.min(100, toInt(raw.winRate, 0))),
    zoneIndex,
    zoneName,
    selectedBg: typeof raw.selectedBg === 'string' && raw.selectedBg ? raw.selectedBg : 'grasslands',
    canJogress,
    stageElapsedMs: Math.max(0, toInt(raw.stageElapsedMs, 0)),
    speedMultiplier: toInt(raw.speedMultiplier, 1) === 2 ? 2 : 1,
    updatedAt: Number.isFinite(updatedAtNum) && updatedAtNum > 0 ? updatedAtNum : 0,
  }
}

function cleanTextLine(text) {
  if (typeof text !== 'string' || !text) return ''
  const cutNull = text.indexOf('\0')
  let clean = cutNull >= 0 ? text.slice(0, cutNull) : text
  const cutNl = clean.indexOf('\n')
  if (cutNl >= 0) clean = clean.slice(0, cutNl)
  return clean.trim()
}

function parseSyncJson(text) {
  const clean = cleanTextLine(text)
  if (!clean) return null
  try {
    return normalizeSnapshot(JSON.parse(clean))
  } catch (_e) {
    return null
  }
}

function parseLiveStateJson(text) {
  const clean = cleanTextLine(text)
  if (!clean) return null
  try {
    const obj = JSON.parse(clean)
    if (
      !obj ||
      typeof obj !== 'object' ||
      obj.schemaVersion !== 2 ||
      !obj.active ||
      typeof obj.active.speciesId !== 'string' ||
      !SPECIES_NAME_ZH[obj.active.speciesId]
    ) {
      return null
    }
    const updatedAtNum = Number(obj.updatedAt) || Number(obj.lastTickMs) || 0
    return {
      cleanJson: clean,
      updatedAt: Number.isFinite(updatedAtNum) && updatedAtNum > 0 ? updatedAtNum : 0,
    }
  } catch (_e) {
    return null
  }
}

function readAppTextFile(filePath, maxBytes) {
  const results = []
  // 1) @zos/share-storage FileSystem
  try {
    if (typeof ShareFileSystem === 'function') {
      const fs = new ShareFileSystem(DIGIVICE_APP_ID)
      let txt = ''
      try {
        const data = fs.readFileSync({
          path: filePath,
          options: { encoding: 'utf8' },
        })
        if (typeof data === 'string' && data.length > 0) {
          txt = data
        } else if (data && typeof data.byteLength === 'number' && data.byteLength > 0) {
          txt = decodeUtf8(new Uint8Array(data), Math.min(data.byteLength, maxBytes))
        }
      } catch (_e) {}
      if (!txt && typeof fs.openSync === 'function' && typeof fs.readSync === 'function') {
        const fd = fs.openSync({ path: filePath })
        if (typeof fd === 'number' && fd >= 0) {
          try {
            const buffer = new ArrayBuffer(maxBytes)
            const res = fs.readSync({ fd, buffer })
            if (!(typeof res === 'number' && res < 0)) {
              const maxLen = typeof res === 'number' && res > 0 ? Math.min(res, maxBytes) : maxBytes
              txt = decodeUtf8(new Uint8Array(buffer), maxLen)
            }
          } finally {
            try {
              fs.closeSync(fd)
            } catch (_e) {}
          }
        }
      }
      if (txt) results.push({ text: txt, tag: 'SF' })
    }
  } catch (_e) {}

  // 2) @zos/fs openSync with options.appId / options.appid
  const idKeys = ['appId', 'appid']
  for (let k = 0; k < idKeys.length; k += 1) {
    if (results.length > 0 && k > 0) break
    try {
      if (
        typeof openSync === 'function' &&
        typeof readSync === 'function' &&
        typeof closeSync === 'function'
      ) {
        const opt = {}
        opt[idKeys[k]] = DIGIVICE_APP_ID
        const fd = openSync({
          path: filePath,
          flag: typeof O_RDONLY === 'number' ? O_RDONLY : 0,
          options: opt,
        })
        if (typeof fd === 'number' && fd >= 0) {
          try {
            const buffer = new ArrayBuffer(maxBytes)
            const res = readSync({ fd, buffer })
            if (!(typeof res === 'number' && res < 0)) {
              const maxLen = typeof res === 'number' && res > 0 ? Math.min(res, maxBytes) : maxBytes
              const txt = decodeUtf8(new Uint8Array(buffer), maxLen)
              if (txt) results.push({ text: txt, tag: k === 0 ? 'F1' : 'F1b' })
            }
          } finally {
            safeClose(fd)
          }
        }
      }
    } catch (_e) {}
  }

  // 3) Legacy hmFS.open with { appid }
  try {
    if (
      typeof hmFS !== 'undefined' &&
      typeof hmFS.open === 'function' &&
      typeof hmFS.read === 'function'
    ) {
      const flag = typeof hmFS.O_RDONLY === 'number' ? hmFS.O_RDONLY : 0
      const fh = hmFS.open(filePath, flag, { appid: DIGIVICE_APP_ID })
      if (typeof fh === 'number' && fh >= 0) {
        try {
          const buffer = new ArrayBuffer(maxBytes)
          hmFS.read(fh, buffer, 0, maxBytes)
          const txt = decodeUtf8(new Uint8Array(buffer), maxBytes)
          if (txt) results.push({ text: txt, tag: 'HF' })
        } finally {
          try {
            if (typeof hmFS.close === 'function') hmFS.close(fh)
          } catch (_e) {}
        }
      }
    }
  } catch (_e) {}

  return results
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

// Digimon stage center & walking bounds inside enlarged [60, 156, 420, 344]
const PET_BASE_X = 168
const PET_BASE_Y = 176
const PET_PACE_MAX = 72
const PET_PACE_STEP = 18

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
    this.vibrator = null
    this.vibeTimer = null
    this.alertInitialized = false
    this.lastAlertKey = ''
    this.lastAlertVibeMs = 0
    this.alertVibeCount = 0
    this.lastEvoSpeciesId = ''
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
    this.beh = createBehaviorState(1)
    this.lastStepMilestone = -1
    this.lastBgSrc = ''
    this.evoAnim = null
    this.evoTimer = null
    this.activeSpeciesId = 'greymon'
    this.syncData = null
    this.baseLiveJson = ''
    this.baseLiveUpdatedAt = 0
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
    this.vibrator = makeSensor(Vibrator)

    // ===== NORMAL MODE BACKGROUND =====
    createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: 480,
      h: 480,
      src: 'bg_wf.png',
      show_level: show_level.ONLY_NORMAL,
    })

    // Dynamic DMC color stage background inside [60, 156, 420, 344] frame
    const initBgSrc = resolveBgAsset('grasslands', this.getNowMs())
    this.lastBgSrc = initBgSrc
    this.w.stageBg = createWidget(widget.IMG, {
      x: 62,
      y: 158,
      w: 356,
      h: 184,
      auto_scale: true,
      src: initBgSrc,
      show_level: show_level.ONLY_NORMAL,
    })

    // Sleep night tint & Cold Mode frost tint
    this.w.darkOverlay = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 158,
      w: 356,
      h: 184,
      radius: 10,
      color: 0x050914,
      alpha: 175,
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.darkOverlay.setProperty(prop.VISIBLE, false)

    this.w.frostOverlay = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 158,
      w: 356,
      h: 184,
      radius: 10,
      color: 0x1e3a8a,
      alpha: 120,
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.frostOverlay.setProperty(prop.VISIBLE, false)

    // Subtle dark backing strip along bottom edge so pet name pill stays crisp over bright bgs
    createWidget(widget.FILL_RECT, {
      x: 62,
      y: 322,
      w: 356,
      h: 21,
      color: 0x050914,
      alpha: 190,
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

    // ===== CENTER WALKING DIGIMON (enlarged 144x144 HD 48x48 pixel art) =====
    this.w.petSprite = createWidget(widget.IMG, {
      x: PET_BASE_X,
      y: PET_BASE_Y,
      w: 144,
      h: 144,
      auto_scale: true,
      src: 'sprites/greymon_0.png',
      show_level: show_level.ONLY_NORMAL,
    })

    // Low-OPR outline silhouette for AOD
    this.w.petAod = createWidget(widget.IMG, {
      x: 192,
      y: 194,
      w: 96,
      h: 96,
      src: 'aod/greymon.png',
      show_level: AOD_SL,
    })

    // Floating heart reaction icon (step milestone / evolution cheer)
    this.w.heartIcon = createWidget(widget.IMG, {
      x: 228,
      y: 164,
      w: 24,
      h: 24,
      auto_scale: true,
      src: 'icons/heart_on_sm.png',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.heartIcon.setProperty(prop.VISIBLE, false)

    // Evolution / hatch bright flash overlay
    this.w.evoFlash = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 158,
      w: 356,
      h: 184,
      radius: 10,
      color: 0xe0f2fe,
      alpha: 0,
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.evoFlash.setProperty(prop.VISIBLE, false)

    // Status icons (freeze / sick / zzz / alert / poop) inside enlarged wide stage
    this.w.alertIcon = createWidget(widget.IMG, {
      x: 376,
      y: 164,
      w: 32,
      h: 32,
      src: 'icons/alert_sm.png',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.alertIcon.setProperty(prop.VISIBLE, false)

    this.w.poopIcon = createWidget(widget.IMG, {
      x: 74,
      y: 298,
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
        this.stopVibe()
        this.clearResumeTimers()
        this.clearEvoAnim()
        this.stopAnim()
      },
    })

    this.refreshSync(true)
    this.updateClock()
    this.updateMetrics()
    this.startAnim()
  },

  getNowMs() {
    const now = Date.now()
    if (Number.isFinite(now) && now > 0) return now
    try {
      if (this.timeSensor && typeof this.timeSensor.getTime === 'function') {
        const t = Number(this.timeSensor.getTime())
        if (Number.isFinite(t) && t > 0) return t
      }
    } catch (_e) {}
    return 0
  },

  simulateFromBaseLive(nowMs, steps) {
    if (!this.baseLiveJson) return null
    try {
      const parsed = JSON.parse(this.baseLiveJson)
      const effNow = nowMs > 0 ? nowMs : Number(parsed.lastTickMs) || 0
      const live = hydrateState(parsed, effNow)
      tickTime(live, effNow, this.isAodScene ? null : steps)
      const rawSnap = getWatchfaceSnapshot(live, effNow)
      rawSnap.updatedAt = this.baseLiveUpdatedAt || effNow
      return normalizeSnapshot(rawSnap)
    } catch (_e) {
      return null
    }
  },

  readSharedState(pollStorage = true, steps = 0) {
    const nowMs = this.getNowMs()
    if (!pollStorage && this.baseLiveJson) {
      const liveSnap = this.simulateFromBaseLive(nowMs, steps)
      if (liveSnap) return liveSnap
    }

    const liveCandidates = []
    const candidates = []
    const diagParts = []

    const pushLive = (parsed, tag) => {
      if (parsed && parsed.cleanJson) {
        const isFile = tag === 'F1' || tag === 'F1b' || tag === 'HF' || tag === 'SF'
        liveCandidates.push({
          cleanJson: parsed.cleanJson,
          updatedAt: parsed.updatedAt,
          tag,
          isFile,
        })
        return true
      }
      return false
    }

    const pushCand = (snap, tag) => {
      if (snap && snap.speciesId && SPECIES_NAME_ZH[snap.speciesId]) {
        const isFile = tag === 'F1' || tag === 'F1b' || tag === 'HF' || tag === 'SF'
        candidates.push({ snap, tag, isFile })
        return true
      }
      return false
    }

    // Channel 1 (Authoritative): Full live state file + snapshot file in App 2039801 /data/
    const liveFiles = readAppTextFile(LIVE_STATE_FILE, 4096)
    let liveFileOk = false
    for (let i = 0; i < liveFiles.length; i += 1) {
      if (pushLive(parseLiveStateJson(liveFiles[i].text), liveFiles[i].tag)) {
        liveFileOk = true
      }
    }
    diagParts.push(liveFileOk ? 'LF:ok' : 'LF:0')

    const snapFiles = readAppTextFile(SYNC_FILE, 2048)
    let snapFileOk = false
    for (let i = 0; i < snapFiles.length; i += 1) {
      if (pushCand(parseSyncJson(snapFiles[i].text), snapFiles[i].tag)) {
        snapFileOk = true
      }
    }
    diagParts.push(snapFileOk ? 'SF:ok' : 'SF:0')

    // Channel 2 (Secondary): @zos/share-storage LocalStorage (fresh instance avoids stale RAM cache)
    try {
      if (typeof ShareLocalStorage === 'function') {
        const store = new ShareLocalStorage(DIGIVICE_APP_ID, SHARE_LOCAL_FILE)
        if (!store.isExisted || store.isExisted()) {
          let slGot = false
          try {
            const liveStr = store.getItem('liveJson', '')
            if (typeof liveStr === 'string' && liveStr.length > 0) {
              slGot = pushLive(parseLiveStateJson(liveStr), 'SL') || slGot
            }
          } catch (_e) {}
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

    // Channel 3 (Tertiary): @zos/share-storage TypedStorage (fresh instance)
    try {
      if (typeof TypedStorage === 'function') {
        const store = new TypedStorage(DIGIVICE_APP_ID, SHARE_SCOPE)
        let tsGot = false
        try {
          const liveStr = store.getString('liveJson', '')
          if (typeof liveStr === 'string' && liveStr.length > 0) {
            tsGot = pushLive(parseLiveStateJson(liveStr), 'TS') || tsGot
          }
        } catch (_e) {}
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
                  selectedBg: getStrSafe('selectedBg', 'grasslands'),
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

    // Channel 4 (Fallback): Legacy hmFS.SysProGetChars
    try {
      if (typeof hmFS !== 'undefined' && typeof hmFS.SysProGetChars === 'function') {
        const compact = hmFS.SysProGetChars(SYSPRO_KEY)
        if (typeof compact === 'string' && compact.length > 0) {
          pushCand(parseSysPro(compact), 'SP')
        }
      }
    } catch (_e) {}

    let bestLive = null
    for (let i = 0; i < liveCandidates.length; i += 1) {
      const cur = liveCandidates[i]
      if (
        !bestLive ||
        cur.updatedAt > bestLive.updatedAt ||
        (cur.updatedAt === bestLive.updatedAt && cur.isFile && !bestLive.isFile)
      ) {
        bestLive = cur
      }
    }

    let bestStatic = null
    for (let i = 0; i < candidates.length; i += 1) {
      const cur = candidates[i]
      if (
        !bestStatic ||
        cur.snap.updatedAt > bestStatic.snap.updatedAt ||
        (cur.snap.updatedAt === bestStatic.snap.updatedAt && cur.isFile && !bestStatic.isFile)
      ) {
        bestStatic = cur
      }
    }

    const staticTs = bestStatic ? bestStatic.snap.updatedAt : 0
    if (bestLive && bestLive.updatedAt >= staticTs) {
      this.syncDiag = ''
      this.baseLiveJson = bestLive.cleanJson
      this.baseLiveUpdatedAt = bestLive.updatedAt
      const simulated = this.simulateFromBaseLive(nowMs, steps)
      if (simulated) return simulated
    }

    if (bestStatic) {
      this.syncDiag = ''
      if (bestStatic.snap.updatedAt > this.baseLiveUpdatedAt) {
        this.baseLiveJson = ''
        this.baseLiveUpdatedAt = bestStatic.snap.updatedAt
      }
      return bestStatic.snap
    }

    if (this.baseLiveJson) {
      const cachedSim = this.simulateFromBaseLive(nowMs, steps)
      if (cachedSim) {
        this.syncDiag = ''
        return cachedSim
      }
    }

    this.syncDiag = diagParts.join(',')
    return null
  },

  refreshSync(force = false, pollStorage = true) {
    try {
      const steps = this.isAodScene ? 0 : this.getSteps()
      const nextData = this.readSharedState(pollStorage, steps)
      let sig = ''
      let fb = null
      let eggRemSec = 0
      if (nextData && nextData.speciesId) {
        if (nextData.stage === 0 && !nextData.isFrozen && !nextData.isDead) {
          const reqMs = STAGE_EVO_MS[0] || 8000
          const remMs = Math.max(0, reqMs - (nextData.stageElapsedMs || 0))
          const spd = nextData.speedMultiplier === 2 ? 2 : 1
          eggRemSec = Math.max(0, Math.ceil(remMs / (1000 * spd)))
        }
        const bgNowMs = this.getNowMs()
        const bgPhase = getTimeOfDayPhase(bgNowMs)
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
          nextData.isDead,
          nextData.deathReason,
          nextData.hasAlert,
          nextData.alertKind,
          nextData.alertLabel,
          nextData.winRate,
          nextData.zoneName,
          nextData.selectedBg || 'grasslands',
          bgPhase,
          nextData.canJogress,
          eggRemSec,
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

      // Update dynamic DMC stage background + sleep/frost tint overlays
      if (this.w.stageBg) {
        const bgId = (this.syncData && this.syncData.selectedBg) || 'grasslands'
        const bgSrc = resolveBgAsset(bgId, this.getNowMs())
        if (bgSrc !== this.lastBgSrc) {
          this.lastBgSrc = bgSrc
          try {
            this.w.stageBg.setProperty(prop.MORE, {
              x: 62,
              y: 158,
              w: 356,
              h: 184,
              auto_scale: true,
              src: bgSrc,
            })
          } catch (_e) {}
        }
      }
      if (this.w.darkOverlay) {
        try {
          this.w.darkOverlay.setProperty(prop.VISIBLE, !!(this.syncData && this.syncData.isSleeping))
        } catch (_e) {}
      }
      if (this.w.frostOverlay) {
        try {
          this.w.frostOverlay.setProperty(prop.VISIBLE, !!(this.syncData && this.syncData.isFrozen))
        } catch (_e) {}
      }

      if (this.syncData && this.syncData.speciesId) {
        this.checkAlertVibration(this.syncData)
        if (this.syncData.isDead) {
          this.w.petPill.setProperty(prop.TEXT, `V${this.syncData.version} ✝ 數位生命已壽終`)
          this.w.poopIcon.setProperty(prop.VISIBLE, false)
          this.w.zoneText.setProperty(
            prop.TEXT,
            this.syncData.deathReason ? `死因：${this.syncData.deathReason}` : '點擊暴龍孵化新數碼蛋'
          )
        } else {
          const stageTxt = STAGE_LABEL[this.syncData.stage] || ''
          const h = this.syncData.hunger
          const s = this.syncData.strength
          this.w.petPill.setProperty(
            prop.TEXT,
            this.syncData.stage === 0
              ? `V${this.syncData.version} ${this.syncData.nameZh}·${stageTxt}`
              : `V${this.syncData.version} ${this.syncData.nameZh}·${stageTxt} 飽${h}筋${s}`
          )

          this.w.poopIcon.setProperty(prop.VISIBLE, this.syncData.poopCount > 0)

          if (this.syncData.canJogress) {
            this.w.zoneText.setProperty(prop.TEXT, '★ 可合體！Alter-S 啟動 ★')
          } else if (this.syncData.isFrozen) {
            this.w.zoneText.setProperty(prop.TEXT, '❄️ 冰箱冷凍中 · 點擊解凍')
          } else if (this.syncData.alertKind && this.syncData.alertLabel) {
            const dpTxt = this.syncData.maxDp > 0 ? `DP${this.syncData.dp}/${this.syncData.maxDp}` : ''
            this.w.zoneText.setProperty(
              prop.TEXT,
              dpTxt ? `🔔 ${this.syncData.alertLabel} · ${dpTxt}` : `🔔 ${this.syncData.alertLabel}`
            )
          } else if (this.syncData.stage === 0) {
            this.w.zoneText.setProperty(prop.TEXT, `數碼蛋孵化倒數 ${eggRemSec}s`)
          } else {
            const dpTxt = this.syncData.maxDp > 0 ? `DP ${this.syncData.dp}/${this.syncData.maxDp}` : '孵化育成中'
            this.w.zoneText.setProperty(
              prop.TEXT,
              `${this.syncData.zoneName} · ${dpTxt} · 勝${this.syncData.winRate}%`
            )
          }
        }
        this.renderAlertBadge()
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
    const milestone = Math.floor(steps / 1000)
    if (this.lastStepMilestone >= 0 && milestone > this.lastStepMilestone && this.beh) {
      triggerHappyBehavior(this.beh, 6)
    }
    this.lastStepMilestone = milestone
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

  stopVibe() {
    if (this.vibeTimer !== null) {
      clearTimeout(this.vibeTimer)
      this.vibeTimer = null
    }
    try {
      if (this.vibrator && typeof this.vibrator.stop === 'function') {
        this.vibrator.stop()
      }
    } catch (_e) {}
  },

  vibeNotify() {
    if (this.isAodScene || !this.vibrator) return
    try {
      this.stopVibe()
      // API 3.6+ (T-Rex 3 / T-Rex 3 Pro): hardware-timed Action[] avoids 4-pulse start({mode}) quirk
      let types = null
      try {
        if (typeof this.vibrator.getType === 'function') {
          types = this.vibrator.getType()
        }
      } catch (_e) {
        types = null
      }
      if (types && types.CONTINUOUS !== undefined && types.PAUSE !== undefined) {
        this.vibrator.start([
          { type: types.CONTINUOUS, duration: 60 },
          { type: types.PAUSE, duration: 110 },
          { type: types.CONTINUOUS, duration: 60 },
        ])
        return
      }
      // Fallback (< API 3.6): setMode(mode) + start() (never start({ mode }))
      const playOnce = () => {
        try {
          if (typeof this.vibrator.stop === 'function') this.vibrator.stop()
        } catch (_e) {}
        try {
          if (typeof this.vibrator.setMode === 'function') {
            this.vibrator.setMode(VIBRATOR_SCENE_SHORT_STRONG)
          }
          if (typeof this.vibrator.start === 'function') this.vibrator.start()
        } catch (_e) {}
      }
      playOnce()
      this.vibeTimer = setTimeout(() => {
        this.vibeTimer = null
        playOnce()
      }, 180)
    } catch (_e) {}
  },

  checkAlertVibration(data) {
    if (this.isAodScene || !data || !data.speciesId) return
    const nowMs = this.getNowMs()
    const alertKey = data.isDead || data.isFrozen || !data.alertKind
      ? ''
      : `${data.speciesId}|${data.alertKind}`

    if (!this.alertInitialized) {
      this.alertInitialized = true
      this.lastEvoSpeciesId = data.speciesId
      this.lastAlertKey = alertKey
      this.lastAlertVibeMs = alertKey ? nowMs : 0
      this.alertVibeCount = 0
      return
    }

    let shouldVibe = false
    if (this.lastEvoSpeciesId && data.speciesId !== this.lastEvoSpeciesId) {
      const prevEvoId = this.lastEvoSpeciesId
      this.lastEvoSpeciesId = data.speciesId
      shouldVibe = true
      if (!data.isDead && !data.isFrozen) {
        if (this.beh) triggerHappyBehavior(this.beh, 6)
        this.startEvoAnim(prevEvoId, data.speciesId)
      }
    }

    if (!alertKey) {
      this.lastAlertKey = ''
      this.alertVibeCount = 0
    } else if (alertKey !== this.lastAlertKey) {
      this.lastAlertKey = alertKey
      this.lastAlertVibeMs = nowMs
      this.alertVibeCount = 1
      shouldVibe = true
    } else if (this.alertVibeCount < 3 && nowMs - this.lastAlertVibeMs >= 60000) {
      this.lastAlertVibeMs = nowMs
      this.alertVibeCount += 1
      shouldVibe = true
    }

    if (shouldVibe) {
      this.vibeNotify()
    }
  },

  clearEvoAnim() {
    if (this.evoTimer !== null) {
      clearInterval(this.evoTimer)
      this.evoTimer = null
    }
    this.evoAnim = null
    if (this.w.evoFlash) {
      try {
        this.w.evoFlash.setProperty(prop.VISIBLE, false)
      } catch (_e) {}
    }
  },

  startEvoAnim(fromId, toId) {
    if (this.isAodScene || !fromId || !toId || fromId === toId) return
    this.clearEvoAnim()
    this.evoAnim = { fromId, toId, step: 0 }
    this.evoTimer = setInterval(() => {
      if (!this.evoAnim) {
        this.clearEvoAnim()
        return
      }
      const st = this.evoAnim.step
      this.evoAnim.step += 1
      if (st >= 8) {
        this.clearEvoAnim()
        this.renderPetFrame()
        return
      }
      const alphas = [170, 50, 195, 70, 210, 80, 120, 40]
      const flashCol = st % 2 === 0 ? 0xe0f2fe : 0xfde047
      if (this.w.evoFlash) {
        try {
          this.w.evoFlash.setProperty(prop.MORE, {
            x: 62,
            y: 158,
            w: 356,
            h: 184,
            radius: 10,
            color: flashCol,
            alpha: alphas[st] || 0,
          })
          this.w.evoFlash.setProperty(prop.VISIBLE, true)
        } catch (_e) {}
      }
      this.renderPetFrame()
    }, 150)
  },

  renderAlertBadge() {
    if (this.isAodScene || !this.w.alertIcon || !this.syncData) return
    const d = this.syncData
    const setIcon = (src, visible = true) => {
      try {
        if (visible) {
          this.w.alertIcon.setProperty(prop.MORE, {
            x: 376,
            y: 164,
            w: 32,
            h: 32,
            src,
          })
        }
        this.w.alertIcon.setProperty(prop.VISIBLE, visible)
      } catch (_e) {}
    }

    if (d.isDead) {
      setIcon('icons/sick_sm.png', true)
    } else if (d.isFrozen) {
      setIcon('icons/freeze_sm.png', true)
    } else if (d.isSick) {
      setIcon('icons/sick_sm.png', this.frame === 0)
    } else if (d.isSleeping && d.alertKind === 'sleep') {
      // Alternate alert_sm and zzz_sm so sleep light-off call is never hidden behind zzz!
      setIcon(this.frame === 0 ? 'icons/alert_sm.png' : 'icons/zzz_sm.png', true)
    } else if (d.isSleeping) {
      setIcon('icons/zzz_sm.png', true)
    } else if (d.hasAlert || d.canJogress || (d.alertKind && d.alertKind !== '')) {
      setIcon('icons/alert_sm.png', this.frame === 0)
    } else {
      setIcon('icons/alert_sm.png', false)
    }
  },

  renderPetFrame() {
    if (this.isAodScene || !this.w.petSprite) return
    const beh = this.beh || createBehaviorState(1)
    const isStatic = !!(this.syncData && (this.syncData.isFrozen || this.syncData.isDead))
    const f = isStatic ? 0 : beh.frame
    const stageNum = this.syncData ? this.syncData.stage : undefined
    let pose = ''
    let drawSpecies = this.activeSpeciesId
    let drawFacing = beh.facing
    if (this.evoAnim) {
      const s = this.evoAnim.step
      drawSpecies = s < 4 ? (s % 2 === 0 ? this.evoAnim.fromId : this.evoAnim.toId) : this.evoAnim.toId
      pose = s >= 5 ? 'happy' : ''
      drawFacing = 1
    } else if (!isStatic) {
      if (beh.mode === 'happy') pose = 'happy'
      else if (beh.mode === 'sleep') pose = 'sleep'
    }
    const src = resolveSpriteSrc(drawSpecies, {
      stage: drawSpecies === this.activeSpeciesId ? stageNum : undefined,
      facing: drawFacing,
      frame: f,
      pose,
    })
    try {
      this.w.petSprite.setProperty(prop.MORE, {
        x: PET_BASE_X + (this.evoAnim ? 0 : beh.x),
        y: PET_BASE_Y + (this.evoAnim ? (this.evoAnim.step >= 5 ? -10 : 0) : beh.y),
        w: 144,
        h: 144,
        auto_scale: true,
        src,
      })
    } catch (_e) {}

    if (this.w.heartIcon) {
      const showHeart = !!(beh.heartTicks > 0 && !(this.syncData && this.syncData.isDead))
      try {
        if (showHeart) {
          this.w.heartIcon.setProperty(prop.MORE, {
            x: PET_BASE_X + 60 + (this.evoAnim ? 0 : beh.x),
            y: Math.max(156, PET_BASE_Y - 12 + beh.heartY),
            w: 24,
            h: 24,
            auto_scale: true,
            src: 'icons/heart_on_sm.png',
          })
        }
        this.w.heartIcon.setProperty(prop.VISIBLE, showHeart)
      } catch (_e) {}
    }
  },

  startAnim() {
    if (this.isAodScene) return
    this.stopAnim()
    this.animTimer = setInterval(() => {
      this.frame = this.frame === 0 ? 1 : 0
      this.syncTick = (this.syncTick + 1) % 4
      if (this.syncTick === 0) {
        this.refreshSync(false, true)
        this.updateMetrics()
      } else if (this.syncTick === 2) {
        this.refreshSync(false, false)
      }
      if (!this.beh) this.beh = createBehaviorState(1)
      stepBehavior(this.beh, this.syncData, {
        minX: -PET_PACE_MAX,
        maxX: PET_PACE_MAX,
        walkStep: 14,
        dashStep: 24,
        hopMax: 16,
        avoidSide: 'left',
      })
      this.renderPetFrame()
      this.renderAlertBadge()
    }, 550)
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
    this.stopVibe()
    this.clearResumeTimers()
    this.clearEvoAnim()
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
