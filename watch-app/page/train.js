import {
  createWidget,
  widget,
  prop,
  align,
} from '@zos/ui'
import { onKey, offKey, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { back } from '@zos/router'
import { Accelerometer, FREQ_MODE_NORMAL } from '@zos/sensor'
import { setPageBrightTime, resetPageBrightTime } from '@zos/display'
import { getAppState, saveState, vibe } from '../utils/bridge'
import { completeTraining } from '../utils/engine'

Page({
  state: {
    power: 0,
    timeLeft: 4.0,
    active: false,
    done: false,
    timerId: null,
    accel: null,
    accelCb: null,
    widgets: {},
  },

  build() {
    try {
      setPageBrightTime({ brightTime: 30000 })
    } catch (_e) {}

    const st = getAppState()
    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    createWidget(widget.TEXT, {
      x: 90,
      y: 44,
      w: 300,
      h: 36,
      color: 0x38bdf8,
      text_size: 26,
      align_h: align.CENTER_H,
      text: '搖錶 / 連撳訓練',
    })

    this.state.widgets.pet = createWidget(widget.IMG, {
      x: 176,
      y: 120,
      w: 128,
      h: 128,
      src: `sprites/${st.speciesId}_0.png`,
    })

    this.state.widgets.pctText = createWidget(widget.TEXT, {
      x: 100,
      y: 256,
      w: 280,
      h: 42,
      color: 0xfde047,
      text_size: 32,
      align_h: align.CENTER_H,
      text: '0%',
    })

    // Power bar background & fill
    createWidget(widget.FILL_RECT, {
      x: 80,
      y: 304,
      w: 320,
      h: 24,
      radius: 12,
      color: 0x1e293b,
    })
    this.state.widgets.barFill = createWidget(widget.FILL_RECT, {
      x: 80,
      y: 304,
      w: 2,
      h: 24,
      radius: 12,
      color: 0x00e5ff,
    })

    this.state.widgets.statusText = createWidget(widget.TEXT, {
      x: 60,
      y: 336,
      w: 360,
      h: 30,
      color: 0xe2e8f0,
      text_size: 20,
      align_h: align.CENTER_H,
      text: '搖晃手錶或連撳開始！',
    })

    this.state.widgets.actionBtn = createWidget(widget.BUTTON, {
      x: 120,
      y: 374,
      w: 240,
      h: 58,
      radius: 18,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 24,
      text: '開始訓練 / 集氣!',
      click_func: () => this.onBoost(),
    })

    // Accelerometer shake detector
    try {
      this.state.accel = new Accelerometer()
      this.state.accel.setFreqMode(FREQ_MODE_NORMAL)
      this.state.accelCb = () => {
        if (!this.state.active || this.state.done) return
        const cur = this.state.accel.getCurrent()
        if (!cur) return
        const mag = Math.sqrt(cur.x * cur.x + cur.y * cur.y + cur.z * cur.z)
        const delta = Math.abs(mag - 980)
        if (delta > 320) {
          this.addPower(Math.min(18, Math.round(delta / 45)))
        }
      }
      this.state.accel.onChange(this.state.accelCb)
      this.state.accel.start()
    } catch (_e) {
      this.state.accel = null
    }

    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent === KEY_EVENT_CLICK && key === KEY_SELECT) {
          if (this.state.done) {
            back()
          } else {
            this.onBoost()
          }
          return true
        }
        return false
      },
    })
  },

  onBoost() {
    if (this.state.done) {
      back()
      return
    }
    if (!this.state.active) {
      this.state.active = true
      this.state.timeLeft = 4.0
      this.state.power = 0
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '用力集氣！')
      this.state.timerId = setInterval(() => {
        this.state.timeLeft = Math.max(0, this.state.timeLeft - 0.1)
        this.state.widgets.statusText.setProperty(
          prop.TEXT,
          `剩餘 ${this.state.timeLeft.toFixed(1)} 秒・繼續搖錶/連撳！`
        )
        const frame = Math.floor(this.state.timeLeft * 10) % 2
        const st = getAppState()
        this.state.widgets.pet.setProperty(prop.MORE, {
          x: 176,
          y: 120,
          w: 128,
          h: 128,
          src: `sprites/${st.speciesId}_${frame}.png`,
        })
        if (this.state.timeLeft <= 0) {
          this.finish()
        }
      }, 100)
    }
    this.addPower(11)
  },

  addPower(amount) {
    this.state.power = Math.min(100, this.state.power + amount)
    const w = Math.max(2, Math.round((this.state.power / 100) * 320))
    const col = this.state.power >= 85 ? 0xfde047 : this.state.power >= 40 ? 0x4ade80 : 0x00e5ff
    this.state.widgets.pctText.setProperty(prop.TEXT, `${this.state.power}%`)
    this.state.widgets.barFill.setProperty(prop.MORE, {
      x: 80,
      y: 304,
      w,
      h: 24,
      color: col,
    })
    vibe('light')
    if (this.state.power >= 100) {
      this.finish()
    }
  },

  finish() {
    if (this.state.done) return
    this.state.done = true
    this.state.active = false
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    const st = getAppState()
    const res = completeTraining(st, this.state.power)
    saveState(st)
    vibe(res.success ? 'notify' : 'strong')
    this.state.widgets.statusText.setProperty(prop.TEXT, res.msgZh)
    this.state.widgets.actionBtn.setProperty(prop.TEXT, '返回主畫面')
  },

  onDestroy() {
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    if (this.state.accel) {
      try {
        this.state.accel.offChange(this.state.accelCb)
        this.state.accel.stop()
      } catch (_e) {}
    }
    try {
      resetPageBrightTime()
    } catch (_e) {}
    try {
      offKey()
    } catch (_e) {}
  },
})
