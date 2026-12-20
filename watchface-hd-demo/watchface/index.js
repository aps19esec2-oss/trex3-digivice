import { createWidget, widget, prop, align, text_style, event, show_level } from '@zos/ui'
import { Time, Step, HeartRate, Battery } from '@zos/sensor'
import { getScene, SCENE_AOD } from '@zos/app'

function makeSensor(Ctor) {
  if (typeof Ctor !== 'function') return null
  try {
    return new Ctor()
  } catch (_e) {
    return null
  }
}

const SCREEN_W = 480
const DIGIT_W = 40
const COLON_W = 16
const DIGIT_H = 56
const DIGIT_GAP = 4
const CLOCK_Y = 58

// Large 192x192 HD pixel-art monster center stage
const PET_SIZE = 192
const PET_BASE_X = 144 // (480 - 192) / 2
const PET_BASE_Y = 152
const PET_PACE_MAX = 48
const PET_PACE_STEP = 12

const MONSTERS = [
  { id: 'agumon', label: '亞古獸 · HD 像素風 (192px)' },
  { id: 'greymon', label: '暴龍獸 · HD 像素風 (192px)' },
]

const WEEK_ZH = ['', '一', '二', '三', '四', '五', '六', '日']
const AOD_SL =
  typeof show_level.ONLY_AOD !== 'undefined' ? show_level.ONLY_AOD : show_level.ONAL_AOD

WatchFace({
  onInit() {
    this.isAodScene = false
    this.timeSensor = null
    this.stepSensor = null
    this.hrSensor = null
    this.batterySensor = null
    this.animTimer = null
    this.frame = 0
    this.monsterIdx = 0 // 0 = Agumon (default), 1 = Greymon
    this.paceX = 0
    this.paceDir = 1 // 1 = right, -1 = left
    this.hopY = 0
    this.lastSteps = ''
    this.lastHr = ''
    this.lastBatt = ''
    this.lastStepArc = ''
    this.lastBattArc = ''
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

    // Lightweight AOD scene (low OPR <= 10%, no health sensors or animation timer)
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
        y: 192,
        w: 96,
        h: 96,
        src: 'aod/agumon.png',
        show_level: AOD_SL,
      })

      this.onMinuteCb = () => this.updateClock()
      try {
        if (this.timeSensor && typeof this.timeSensor.onPerMinute === 'function') {
          this.timeSensor.onPerMinute(this.onMinuteCb)
        }
      } catch (_e) {}
      this.updateClock()
      return
    }

    this.stepSensor = makeSensor(Step)
    this.hrSensor = makeSensor(HeartRate)
    this.batterySensor = makeSensor(Battery)

    // ===== PURE AMOLED BLACK BACKGROUND + CYBER STAGE =====
    createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: 480,
      h: 480,
      src: 'bg_demo.png',
      show_level: show_level.ONLY_NORMAL,
    })

    // Left arc: Step progress
    this.w.stepArc = createWidget(widget.ARC_PROGRESS, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 222,
      end_angle: 318,
      line_width: 6,
      color: 0x00e5ff,
      level: 0,
      show_level: show_level.ONLY_NORMAL,
    })

    // Right arc: Battery %
    this.w.battArc = createWidget(widget.ARC_PROGRESS, {
      center_x: 240,
      center_y: 240,
      radius: 224,
      start_angle: 138,
      end_angle: 42,
      line_width: 6,
      color: 0x4ade80,
      level: 100,
      show_level: show_level.ONLY_NORMAL,
    })

    // Top biometrics
    this.w.topSteps = createWidget(widget.TEXT, {
      x: 112,
      y: 26,
      w: 132,
      h: 26,
      color: 0x38bdf8,
      text_size: 20,
      align_h: align.RIGHT,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '步 0',
      show_level: show_level.ONLY_NORMAL,
    })

    this.w.topHr = createWidget(widget.TEXT, {
      x: 256,
      y: 26,
      w: 112,
      h: 26,
      color: 0xfb7185,
      text_size: 20,
      align_h: align.LEFT,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '♥ --',
      show_level: show_level.ONLY_NORMAL,
    })

    // Dynamic pixel clock (Normal + AOD)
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

    // Date text
    this.w.dateText = createWidget(widget.TEXT, {
      x: 120,
      y: 118,
      w: 240,
      h: 24,
      color: 0x94a3b8,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // ===== LARGE 192x192 HD PIXEL-ART MONSTER =====
    this.w.petSprite = createWidget(widget.IMG, {
      x: PET_BASE_X,
      y: PET_BASE_Y,
      w: PET_SIZE,
      h: PET_SIZE,
      src: 'sprites/agumon_r0.png',
      show_level: show_level.ONLY_NORMAL,
    })

    this.w.petAod = createWidget(widget.IMG, {
      x: 192,
      y: 192,
      w: 96,
      h: 96,
      src: 'aod/agumon.png',
      show_level: AOD_SL,
    })

    // Monster label below stage
    this.w.petLabel = createWidget(widget.TEXT, {
      x: 70,
      y: 358,
      w: 340,
      h: 28,
      color: 0xfde047,
      text_size: 21,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: MONSTERS[0].label,
      show_level: show_level.ONLY_NORMAL,
    })

    this.w.hintText = createWidget(widget.TEXT, {
      x: 90,
      y: 388,
      w: 300,
      h: 24,
      color: 0x38bdf8,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '輕觸怪獸切換：亞古獸 / 暴龍獸',
      show_level: show_level.ONLY_NORMAL,
    })

    this.w.battText = createWidget(widget.TEXT, {
      x: 120,
      y: 416,
      w: 240,
      h: 22,
      color: 0x94a3b8,
      text_size: 17,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
      show_level: show_level.ONLY_NORMAL,
    })

    // Tap zone over monster stage -> toggle Agumon / Greymon
    this.w.tapZone = createWidget(widget.IMG, {
      x: 84,
      y: 150,
      w: 312,
      h: 204,
      src: '',
      show_level: show_level.ONLY_NORMAL,
    })
    this.w.tapZone.addEventListener(event.CLICK_DOWN, () => {
      this.monsterIdx = (this.monsterIdx + 1) % MONSTERS.length
      this.frame = 0
      const m = MONSTERS[this.monsterIdx]
      this.w.petLabel.setProperty(prop.TEXT, m.label)
      if (this.w.petAod) {
        try {
          this.w.petAod.setProperty(prop.MORE, {
            x: 192,
            y: 192,
            w: 96,
            h: 96,
            src: `aod/${m.id}.png`,
          })
        } catch (_e) {}
      }
      this.renderPetFrame()
    })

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

    this.w.delegate = createWidget(widget.WIDGET_DELEGATE, {
      resume_call: () => {
        this.updateClock()
        this.updateMetrics()
        this.startAnim()
      },
      pause_call: () => {
        this.stopAnim()
      },
    })

    this.updateClock()
    this.updateMetrics()
    this.startAnim()
  },

  getSteps() {
    try {
      if (!this.stepSensor || typeof this.stepSensor.getCurrent !== 'function') return 0
      const v = Number(this.stepSensor.getCurrent())
      return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
    } catch (_e) {
      return 0
    }
  },

  getStepTarget() {
    try {
      if (!this.stepSensor || typeof this.stepSensor.getTarget !== 'function') return 8000
      const v = Number(this.stepSensor.getTarget())
      return Number.isFinite(v) && v > 0 ? Math.max(1000, Math.floor(v)) : 8000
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
    return 0
  },

  getBattery() {
    try {
      if (!this.batterySensor || typeof this.batterySensor.getCurrent !== 'function') return 0
      const v = Number(this.batterySensor.getCurrent())
      return Number.isFinite(v) ? Math.max(0, Math.min(100, Math.floor(v))) : 0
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
            normW.setProperty(prop.MORE, { x: curX, y: CLOCK_Y, w, h: DIGIT_H, src: `clock/${fname}` })
            normW.setProperty(prop.VISIBLE, true)
          }
          if (aodW) {
            aodW.setProperty(prop.MORE, { x: curX, y: CLOCK_Y, w, h: DIGIT_H, src: `clock_aod/${fname}` })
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

    const stepPct = Math.min(100, Math.round((steps / target) * 100))
    const stepKey = `${stepPct}`
    if (this.w.stepArc && stepKey !== this.lastStepArc) {
      this.lastStepArc = stepKey
      try {
        this.w.stepArc.setProperty(prop.MORE, {
          center_x: 240,
          center_y: 240,
          radius: 224,
          start_angle: 222,
          end_angle: 318,
          line_width: 6,
          color: 0x00e5ff,
          level: stepPct,
        })
      } catch (_e) {}
    }

    const battColor = batt <= 20 ? 0xf43f5e : 0x4ade80
    const battKey = `${battColor}|${batt}`
    if (this.w.battArc && battKey !== this.lastBattArc) {
      this.lastBattArc = battKey
      try {
        this.w.battArc.setProperty(prop.MORE, {
          center_x: 240,
          center_y: 240,
          radius: 224,
          start_angle: 138,
          end_angle: 42,
          line_width: 6,
          color: battColor,
          level: batt,
        })
      } catch (_e) {}
    }

    const sTxt = `步 ${steps}`
    if (this.w.topSteps && sTxt !== this.lastSteps) {
      this.lastSteps = sTxt
      try { this.w.topSteps.setProperty(prop.TEXT, sTxt) } catch (_e) {}
    }

    const hTxt = `♥ ${hr > 0 ? hr : '--'}`
    if (this.w.topHr && hTxt !== this.lastHr) {
      this.lastHr = hTxt
      try { this.w.topHr.setProperty(prop.TEXT, hTxt) } catch (_e) {}
    }

    const bTxt = `電 ${batt}% · HD Demo`
    if (this.w.battText && bTxt !== this.lastBatt) {
      this.lastBatt = bTxt
      try { this.w.battText.setProperty(prop.TEXT, bTxt) } catch (_e) {}
    }
  },

  renderPetFrame() {
    if (this.isAodScene || !this.w.petSprite) return
    const m = MONSTERS[this.monsterIdx]
    const dir = this.paceDir >= 0 ? 'r' : 'l'
    const src = `sprites/${m.id}_${dir}${this.frame}.png`
    try {
      this.w.petSprite.setProperty(prop.MORE, {
        x: PET_BASE_X + this.paceX,
        y: PET_BASE_Y + this.hopY,
        w: PET_SIZE,
        h: PET_SIZE,
        src,
      })
    } catch (_e) {}
  },

  startAnim() {
    if (this.isAodScene) return
    this.stopAnim()
    this.animTimer = setInterval(() => {
      this.frame = this.frame === 0 ? 1 : 0
      this.paceX += this.paceDir * PET_PACE_STEP
      if (this.paceX >= PET_PACE_MAX) {
        this.paceX = PET_PACE_MAX
        this.paceDir = -1
      } else if (this.paceX <= -PET_PACE_MAX) {
        this.paceX = -PET_PACE_MAX
        this.paceDir = 1
      }
      this.hopY = this.frame === 1 ? -4 : 0
      this.renderPetFrame()
    }, 520)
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
