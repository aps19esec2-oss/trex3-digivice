import { createWidget, widget, prop, align, text_style, event, show_level } from '@zos/ui'
import { Time, Step, HeartRate, Battery } from '@zos/sensor'
import { launchApp } from '@zos/router'
import { TypedStorage } from '@zos/share-storage'

const DIGIVICE_APP_ID = 2039801
const SHARE_SCOPE = 'digivice-sync'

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
    this.timeSensor = null
    this.stepSensor = null
    this.hrSensor = null
    this.batterySensor = null
    this.animTimer = null
    this.frame = 0
    this.paceX = 0
    this.paceDir = 1
    this.hopY = 0
    this.activeSpeciesId = 'greymon'
    this.syncData = null
    this.w = {}
  },

  build() {
    this.timeSensor = new Time()
    this.stepSensor = new Step()
    this.hrSensor = new HeartRate()
    this.batterySensor = new Battery()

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
      text_style: text_style.NONE,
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
      text_style: text_style.NONE,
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

    // Sensor listeners
    this.onMinuteCb = () => this.updateClock()
    this.onStepCb = () => this.updateMetrics()
    this.onHrCb = () => this.updateMetrics()
    this.onBattCb = () => this.updateMetrics()

    this.timeSensor.onPerMinute(this.onMinuteCb)
    this.stepSensor.onChange(this.onStepCb)
    try {
      this.hrSensor.onCurrentChange(this.onHrCb)
    } catch (_e) {}
    this.batterySensor.onChange(this.onBattCb)

    // Lifecycle delegate for resume/pause
    createWidget(widget.WIDGET_DELEGATE, {
      resume_call: () => {
        this.refreshSync()
        this.updateClock()
        this.updateMetrics()
        this.startAnim()
      },
      pause_call: () => {
        this.stopAnim()
      },
    })

    this.refreshSync()
    this.updateClock()
    this.updateMetrics()
    this.startAnim()
  },

  readSharedState() {
    try {
      const store = new TypedStorage(DIGIVICE_APP_ID, SHARE_SCOPE)
      const speciesId = store.getString('speciesId', '')
      if (!speciesId) return null
      return {
        version: store.getInt('version', 1),
        speciesId,
        nameZh: store.getString('nameZh', ''),
        stage: store.getInt('stage', 0),
        hunger: store.getInt('hunger', 0),
        strength: store.getInt('strength', 0),
        dp: store.getInt('dp', 0),
        maxDp: store.getInt('maxDp', 15),
        poopCount: store.getInt('poopCount', 0),
        isSick: store.getInt('isSick', 0),
        isSleeping: store.getInt('isSleeping', 0),
        isFrozen: store.getInt('isFrozen', 0),
        hasAlert: store.getInt('hasAlert', 0),
        winRate: store.getInt('winRate', 0),
        zoneName: store.getString('zoneName', 'V1 A1'),
        canJogress: store.getInt('canJogress', 0),
      }
    } catch (_e) {
      return null
    }
  },

  refreshSync() {
    const steps = this.getSteps()
    this.syncData = this.readSharedState()
    if (this.syncData && this.syncData.speciesId) {
      this.activeSpeciesId = this.syncData.speciesId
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
      const fb = fallbackSpeciesForSteps(steps)
      this.activeSpeciesId = fb.speciesId
      this.w.petPill.setProperty(prop.TEXT, `${fb.nameZh} · ${STAGE_LABEL[fb.stage]}`)
      this.w.alertIcon.setProperty(prop.VISIBLE, false)
      this.w.poopIcon.setProperty(prop.VISIBLE, false)
      this.w.zoneText.setProperty(prop.TEXT, '點擊暴龍開啟 DMC Ver.1&2')
    }

    // Update AOD outline sprite to match current companion
    this.w.petAod.setProperty(prop.MORE, {
      x: 192,
      y: 186,
      w: 96,
      h: 96,
      src: `aod/${this.activeSpeciesId}.png`,
    })
    this.renderPetFrame()
  },

  getSteps() {
    try {
      return Math.max(0, Math.floor(this.stepSensor.getCurrent() || 0))
    } catch (_e) {
      return 0
    }
  },

  getHr() {
    try {
      const cur = this.hrSensor.getCurrent()
      if (cur > 0) return Math.floor(cur)
      const last = this.hrSensor.getLast()
      return last > 0 ? Math.floor(last) : 0
    } catch (_e) {
      return 0
    }
  },

  getBattery() {
    try {
      return Math.max(0, Math.min(100, Math.floor(this.batterySensor.getCurrent() || 0)))
    } catch (_e) {
      return 0
    }
  },

  updateClock() {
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
      if (ch === null) {
        this.w.clockNorm[i].setProperty(prop.VISIBLE, false)
        this.w.clockAod[i].setProperty(prop.VISIBLE, false)
      } else {
        const w = ch === ':' ? COLON_W : DIGIT_W
        const fname = ch === ':' ? 'colon.png' : `${ch}.png`
        this.w.clockNorm[i].setProperty(prop.MORE, {
          x: curX,
          y: CLOCK_Y,
          w,
          h: DIGIT_H,
          src: `clock/${fname}`,
        })
        this.w.clockNorm[i].setProperty(prop.VISIBLE, true)

        this.w.clockAod[i].setProperty(prop.MORE, {
          x: curX,
          y: CLOCK_Y,
          w,
          h: DIGIT_H,
          src: `clock_aod/${fname}`,
        })
        this.w.clockAod[i].setProperty(prop.VISIBLE, true)
        curX += w + DIGIT_GAP
      }
    }

    const mo = this.timeSensor.getMonth()
    const da = this.timeSensor.getDay()
    const wk = this.timeSensor.getWeek()
    this.w.dateText.setProperty(prop.TEXT, `${mo}月${da}日  週${WEEK_ZH[wk] || ''}`)
  },

  updateMetrics() {
    const steps = this.getSteps()
    const target = Math.max(1000, this.stepSensor.getTarget() || 8000)
    const hr = this.getHr()
    const batt = this.getBattery()

    let stepPct = Math.min(100, Math.round((steps / target) * 100))
    if (this.syncData && this.syncData.maxDp > 0) {
      stepPct = Math.min(100, Math.round((this.syncData.dp / this.syncData.maxDp) * 100))
    }

    this.w.stepArc.setProperty(prop.MORE, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 222,
      end_angle: 318,
      line_width: 8,
      color: this.syncData && this.syncData.isFrozen ? 0x60a5fa : 0x00e5ff,
      level: stepPct,
    })

    this.w.battArc.setProperty(prop.MORE, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 138,
      end_angle: 42,
      line_width: 8,
      color: batt <= 20 ? 0xf43f5e : 0x4ade80,
      level: batt,
    })

    const hrStr = hr > 0 ? String(hr) : '--'
    this.w.topSteps.setProperty(prop.TEXT, `步 ${steps}`)
    this.w.topHr.setProperty(prop.TEXT, `♥ ${hrStr}`)
    this.w.battText.setProperty(prop.TEXT, `電 ${batt}% · 輕觸暴龍進入育成`)
  },

  renderPetFrame() {
    const isFrozen = !!(this.syncData && this.syncData.isFrozen)
    const f = isFrozen ? 0 : this.frame
    this.w.petSprite.setProperty(prop.MORE, {
      x: PET_BASE_X + this.paceX,
      y: PET_BASE_Y + this.hopY,
      w: 128,
      h: 128,
      src: `sprites/${this.activeSpeciesId}_${f}.png`,
    })
  },

  startAnim() {
    this.stopAnim()
    this.animTimer = setInterval(() => {
      this.frame = this.frame === 0 ? 1 : 0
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

  onDestroy() {
    this.stopAnim()
    try {
      if (this.timeSensor && this.onMinuteCb) this.timeSensor.offPerMinute(this.onMinuteCb)
      if (this.stepSensor && this.onStepCb) this.stepSensor.offChange(this.onStepCb)
      if (this.hrSensor && this.onHrCb) this.hrSensor.offCurrentChange(this.onHrCb)
      if (this.batterySensor && this.onBattCb) this.batterySensor.offChange(this.onBattCb)
    } catch (_e) {}
  },
})
