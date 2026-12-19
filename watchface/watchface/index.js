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
const CLOCK_Y = 58
const SCREEN_W = 480

const STAGE_LABEL = ['蛋', '幼I', '幼II', '成長', '成熟', '完全', '究極']
const WEEK_ZH = ['', '一', '二', '三', '四', '五', '六', '日']

const AOD_SL =
  typeof show_level.ONLY_AOD !== 'undefined' ? show_level.ONLY_AOD : show_level.ONAL_AOD

function fallbackSpeciesForSteps(steps) {
  if (steps >= 10000) return { speciesId: 'warblazemon', nameZh: '戰神暴炎皇', stage: 6 }
  if (steps >= 6000) return { speciesId: 'metalrex', nameZh: '機械暴炎龍', stage: 5 }
  if (steps >= 3000) return { speciesId: 'blazereign', nameZh: '暴炎龍', stage: 4 }
  if (steps >= 500) return { speciesId: 'pyrorex', nameZh: '焰龍獸', stage: 3 }
  return { speciesId: 'korodino', nameZh: '炎牙仔', stage: 2 }
}

WatchFace({
  onInit() {
    this.timeSensor = null
    this.stepSensor = null
    this.hrSensor = null
    this.batterySensor = null
    this.animTimer = null
    this.frame = 0
    this.activeSpeciesId = 'korodino'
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

    // Left arc: Step / Zone Progress (cyan)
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
      y: 120,
      w: 240,
      h: 26,
      color: 0x94a3b8,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // ===== CENTER ANIMATED DIGIMON =====
    this.w.petSprite = createWidget(widget.IMG, {
      x: 176,
      y: 162,
      w: 128,
      h: 128,
      src: 'sprites/korodino_0.png',
      show_level: show_level.ONLY_NORMAL,
    })

    // Low-OPR outline silhouette for AOD
    this.w.petAod = createWidget(widget.IMG, {
      x: 192,
      y: 178,
      w: 96,
      h: 96,
      src: 'aod/korodino.png',
      show_level: AOD_SL,
    })

    // Status icons (alert / sick / zzz / poop) in normal mode
    this.w.alertIcon = createWidget(widget.IMG, {
      x: 318,
      y: 162,
      w: 32,
      h: 32,
      src: 'icons/alert_sm.png',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.alertIcon.setProperty(prop.VISIBLE, false)

    this.w.poopIcon = createWidget(widget.IMG, {
      x: 130,
      y: 256,
      w: 32,
      h: 32,
      src: 'icons/poop_sm.png',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.poopIcon.setProperty(prop.VISIBLE, false)

    // Pet name & stage pill below stage frame
    this.w.petPill = createWidget(widget.TEXT, {
      x: 110,
      y: 318,
      w: 260,
      h: 30,
      color: 0xfde047,
      text_size: 22,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // Bottom biometrics (steps / HR / battery)
    this.w.bioText = createWidget(widget.TEXT, {
      x: 78,
      y: 356,
      w: 324,
      h: 30,
      color: 0xe2e8f0,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    this.w.zoneText = createWidget(widget.TEXT, {
      x: 120,
      y: 392,
      w: 240,
      h: 26,
      color: 0x38bdf8,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '點擊暴龍啟動育成',
      show_level: show_level.ONLY_NORMAL,
    })

    // Transparent interactive hit area over center Digimon stage -> Launch Mini Program
    this.w.tapZone = createWidget(widget.IMG, {
      x: 140,
      y: 152,
      w: 200,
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

    // Lifecycle delegate for resume/pause (stops animation timer when screen off or away)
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
        speciesId,
        nameZh: store.getString('nameZh', ''),
        stage: store.getInt('stage', 0),
        hunger: store.getInt('hunger', 3),
        strength: store.getInt('strength', 3),
        poopCount: store.getInt('poopCount', 0),
        isSick: store.getInt('isSick', 0),
        isSleeping: store.getInt('isSleeping', 0),
        zoneName: store.getString('zoneName', '數位草原'),
        zoneSteps: store.getInt('zoneSteps', 0),
        zoneReq: store.getInt('zoneReq', 500),
        hasAlert: store.getInt('hasAlert', 0),
        hasEncounter: store.getInt('hasEncounter', 0),
        evoReady: store.getInt('evoReady', 0),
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
        `${this.syncData.nameZh} · ${stageTxt}  飽${h} 力${s}`
      )

      if (this.syncData.isSick) {
        this.w.alertIcon.setProperty(prop.MORE, {
          x: 318,
          y: 162,
          w: 32,
          h: 32,
          src: 'icons/sick_sm.png',
        })
        this.w.alertIcon.setProperty(prop.VISIBLE, true)
      } else if (this.syncData.isSleeping) {
        this.w.alertIcon.setProperty(prop.MORE, {
          x: 318,
          y: 162,
          w: 32,
          h: 32,
          src: 'icons/zzz_sm.png',
        })
        this.w.alertIcon.setProperty(prop.VISIBLE, true)
      } else if (this.syncData.hasAlert || this.syncData.evoReady) {
        this.w.alertIcon.setProperty(prop.MORE, {
          x: 318,
          y: 162,
          w: 32,
          h: 32,
          src: 'icons/alert_sm.png',
        })
        this.w.alertIcon.setProperty(prop.VISIBLE, true)
      } else {
        this.w.alertIcon.setProperty(prop.VISIBLE, false)
      }

      this.w.poopIcon.setProperty(prop.VISIBLE, this.syncData.poopCount > 0)

      if (this.syncData.evoReady) {
        this.w.zoneText.setProperty(prop.TEXT, '★ 可進化！點擊開啟 ★')
      } else if (this.syncData.hasEncounter) {
        this.w.zoneText.setProperty(prop.TEXT, '! 發現敵人・點擊對戰 !')
      } else {
        this.w.zoneText.setProperty(
          prop.TEXT,
          `${this.syncData.zoneName} ${this.syncData.zoneSteps}/${this.syncData.zoneReq}`
        )
      }
    } else {
      const fb = fallbackSpeciesForSteps(steps)
      this.activeSpeciesId = fb.speciesId
      this.w.petPill.setProperty(prop.TEXT, `${fb.nameZh} · ${STAGE_LABEL[fb.stage]}`)
      this.w.alertIcon.setProperty(prop.VISIBLE, false)
      this.w.poopIcon.setProperty(prop.VISIBLE, false)
      this.w.zoneText.setProperty(prop.TEXT, '點擊暴龍開啟育成')
    }

    // Update AOD outline sprite to match current companion
    this.w.petAod.setProperty(prop.MORE, {
      x: 192,
      y: 178,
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
    if (this.syncData && this.syncData.zoneReq > 0) {
      stepPct = Math.min(100, Math.round((this.syncData.zoneSteps / this.syncData.zoneReq) * 100))
    }

    this.w.stepArc.setProperty(prop.MORE, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 222,
      end_angle: 318,
      line_width: 8,
      color: 0x00e5ff,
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
    this.w.bioText.setProperty(prop.TEXT, `步 ${steps}   ♥ ${hrStr}   電 ${batt}%`)
  },

  renderPetFrame() {
    this.w.petSprite.setProperty(prop.MORE, {
      x: 176,
      y: 162,
      w: 128,
      h: 128,
      src: `sprites/${this.activeSpeciesId}_${this.frame}.png`,
    })
  },

  startAnim() {
    this.stopAnim()
    this.animTimer = setInterval(() => {
      this.frame = this.frame === 0 ? 1 : 0
      this.renderPetFrame()
    }, 700)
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
