import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
  setStatusBarVisible,
} from '@zos/ui'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { back } from '@zos/router'
import { Accelerometer, FREQ_MODE_NORMAL } from '@zos/sensor'
import { setPageBrightTime, resetPageBrightTime } from '@zos/display'
import { getAppState, saveState, vibe } from '../utils/bridge'
import {
  getNextV1TrainPattern,
  finishV1Training,
  finishV2Training,
  resolveSpriteSrc,
} from '../utils/engine'
import { resolveBgAsset } from '../utils/quests'

Page({
  state: {
    version: 1,
    // V1 state
    v1Pattern: 'LLLHH',
    v1Choices: '',
    v1Hits: 0,
    v1Done: false,
    // V2 state
    v2Pct: 12,
    v2Dir: 1,
    v2Running: true,
    v2Done: false,
    timerId: null,
    accel: null,
    accelCb: null,
    widgets: {},
    keyHandler: null,
  },

  build() {
    setStatusBarVisible(false)
    try {
      setPageBrightTime({ brightTime: 30000 })
    } catch (_e) {}

    const st = getAppState()
    this.state.version = st.active.version === 2 ? 2 : 1

    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    // Dynamic DMC stage background behind training area
    const bgId = (st.settings && st.settings.selectedBg) || 'grasslands'
    createWidget(widget.IMG, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      auto_scale: true,
      src: resolveBgAsset(bgId, Date.now()),
    })
    createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 14,
      color: 0x050914,
      alpha: 115,
    })

    if (this.state.version === 2) {
      this.buildV2(st)
    } else {
      this.buildV1(st)
    }
  },

  // ===== VER.1: 5-ROUND HIGH / LOW ATTACK (3/5 TO WIN) =====
  buildV1(st) {
    this.state.v1Pattern = getNextV1TrainPattern(st).pattern
    this.state.v1Choices = ''
    this.state.v1Hits = 0
    this.state.v1Done = false

    createWidget(widget.TEXT, {
      x: 70,
      y: 42,
      w: 340,
      h: 34,
      color: 0xf59e0b,
      text_size: 24,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'Ver.1 上下段攻擊訓練',
    })

    this.state.widgets.v1Round = createWidget(widget.TEXT, {
      x: 70,
      y: 80,
      w: 340,
      h: 28,
      color: 0x38bdf8,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '第 1/5 回合 · 命中 0 (需3中)',
    })

    this.state.widgets.pet = createWidget(widget.IMG, {
      x: 176,
      y: 112,
      w: 128,
      h: 128,
      auto_scale: true,
      src: `sprites/${st.active.speciesId}_0.png`,
    })

    this.state.widgets.v1Log = createWidget(widget.TEXT, {
      x: 64,
      y: 246,
      w: 352,
      h: 44,
      color: 0xfde047,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '按 UP 上段 / DOWN 下段攻擊！',
    })

    this.state.widgets.btnUp = createWidget(widget.BUTTON, {
      x: 68,
      y: 300,
      w: 164,
      h: 64,
      radius: 16,
      normal_color: 0xd97706,
      press_color: 0xf59e0b,
      color: 0xffffff,
      text_size: 22,
      text: '▲ 上段 (UP)',
      click_func: () => this.pickV1('H'),
    })

    this.state.widgets.btnDown = createWidget(widget.BUTTON, {
      x: 248,
      y: 300,
      w: 164,
      h: 64,
      radius: 16,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 22,
      text: '▼ 下段 (DN)',
      click_func: () => this.pickV1('L'),
    })

    this.state.widgets.btnRetrain = createWidget(widget.BUTTON, {
      x: 96,
      y: 300,
      w: 288,
      h: 64,
      radius: 16,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 22,
      text: '🔄 再訓練',
      click_func: () => this.resetV1(),
    })
    this.state.widgets.btnRetrain.setProperty(prop.VISIBLE, false)

    createWidget(widget.BUTTON, {
      x: 150,
      y: 378,
      w: 180,
      h: 48,
      radius: 16,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 20,
      text: '返回',
      click_func: () => back(),
    })

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (this.state.v1Done) {
        if (key === KEY_SELECT) {
          this.resetV1()
          return true
        }
        return false
      }
      if (key === KEY_UP) {
        this.pickV1('H', true)
        return true
      }
      if (key === KEY_DOWN) {
        this.pickV1('L', true)
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}
  },

  resetV1() {
    const st = getAppState()
    this.state.v1Pattern = getNextV1TrainPattern(st).pattern
    this.state.v1Choices = ''
    this.state.v1Hits = 0
    this.state.v1Done = false
    this.state.widgets.v1Round.setProperty(prop.TEXT, '第 1/5 回合 · 命中 0 (需3中)')
    this.state.widgets.v1Log.setProperty(prop.TEXT, '按 UP 上段 / DOWN 下段攻擊！')
    this.state.widgets.btnRetrain.setProperty(prop.VISIBLE, false)
    this.state.widgets.btnUp.setProperty(prop.TEXT, '▲ 上段 (UP)')
    this.state.widgets.btnDown.setProperty(prop.TEXT, '▼ 下段 (DN)')
    this.state.widgets.btnUp.setProperty(prop.VISIBLE, true)
    this.state.widgets.btnDown.setProperty(prop.VISIBLE, true)
    this.state.widgets.pet.setProperty(prop.MORE, {
      x: 176,
      y: 112,
      w: 128,
      h: 128,
      auto_scale: true,
      src: `sprites/${st.active.speciesId}_0.png`,
    })
  },

  pickV1(choice, fromKey = false) {
    if (this.state.v1Done) {
      this.resetV1()
      return
    }
    const st = getAppState()
    const idx = this.state.v1Choices.length
    const hit = choice === this.state.v1Pattern[idx]
    this.state.v1Choices += choice
    if (hit) this.state.v1Hits += 1

    const isDone = this.state.v1Choices.length >= 5
    let res = null
    if (isDone) {
      this.state.v1Done = true
      res = finishV1Training(st, this.state.v1Choices, Date.now())
      saveState(st)
    }

    const pose = isDone ? (res.success ? 'happy' : '') : 'atk'
    const lungeX = !isDone && hit ? 10 : 0
    const hopY = isDone && res.success ? -8 : !isDone && hit ? -6 : 0
    this.state.widgets.pet.setProperty(prop.MORE, {
      x: 176 + lungeX,
      y: 112 + hopY,
      w: 128,
      h: 128,
      auto_scale: true,
      src: resolveSpriteSrc(st.active.speciesId, {
        stage: st.active.stage,
        pose,
        frame: idx % 2 === 0 ? 1 : 0,
      }),
    })

    if (!isDone) {
      vibe(fromKey ? 'double' : hit ? 'light' : 'strong')
      const nextR = this.state.v1Choices.length + 1
      this.state.widgets.v1Round.setProperty(
        prop.TEXT,
        `第 ${nextR}/5 回合 · 命中 ${this.state.v1Hits} (需3中)`
      )
      this.state.widgets.v1Log.setProperty(
        prop.TEXT,
        hit ? '💥 漂亮命中！繼續進攻' : '🛡️ 被防禦了！換個角度'
      )
    } else {
      vibe(res.success ? 'notify' : fromKey ? 'double' : 'strong')
      this.state.widgets.v1Round.setProperty(
        prop.TEXT,
        `結果: 命中 ${res.hits}/5 · 努力 ${res.effortHearts}/4`
      )
      this.state.widgets.v1Log.setProperty(prop.TEXT, res.msg)
      this.state.widgets.btnUp.setProperty(prop.VISIBLE, false)
      this.state.widgets.btnDown.setProperty(prop.VISIBLE, false)
      this.state.widgets.btnRetrain.setProperty(prop.VISIBLE, true)
    }
  },

  // ===== VER.2: POWER METER PUNCHING BAG (>= 88%) =====
  buildV2(st) {
    this.state.v2Pct = 10
    this.state.v2Dir = 1
    this.state.v2Running = true
    this.state.v2Done = false

    createWidget(widget.TEXT, {
      x: 70,
      y: 42,
      w: 340,
      h: 34,
      color: 0x38bdf8,
      text_size: 24,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'Ver.2 力量計沙包訓練',
    })

    this.state.widgets.pet = createWidget(widget.IMG, {
      x: 176,
      y: 84,
      w: 128,
      h: 128,
      auto_scale: true,
      src: `sprites/${st.active.speciesId}_0.png`,
    })

    this.state.widgets.v2PctText = createWidget(widget.TEXT, {
      x: 100,
      y: 214,
      w: 280,
      h: 38,
      color: 0xfde047,
      text_size: 30,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '10%',
    })

    // Meter bar track + sweet spot highlight (>= 88%)
    createWidget(widget.FILL_RECT, {
      x: 76,
      y: 258,
      w: 328,
      h: 26,
      radius: 13,
      color: 0x1e293b,
    })
    createWidget(widget.FILL_RECT, {
      x: 76 + Math.round(328 * 0.88),
      y: 256,
      w: Math.round(328 * 0.12),
      h: 30,
      radius: 6,
      color: 0x166534,
    })
    this.state.widgets.v2Bar = createWidget(widget.FILL_RECT, {
      x: 76,
      y: 258,
      w: 32,
      h: 26,
      radius: 13,
      color: 0x00e5ff,
    })

    this.state.widgets.v2Log = createWidget(widget.TEXT, {
      x: 56,
      y: 292,
      w: 368,
      h: 40,
      color: 0xe2e8f0,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '達 88% 以上時按掣 / 搖錶出拳！',
    })

    this.state.widgets.v2Btn = createWidget(widget.BUTTON, {
      x: 96,
      y: 338,
      w: 288,
      h: 56,
      radius: 16,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 22,
      text: '👊 出拳擊破！',
      click_func: () => this.triggerV2Punch(),
    })

    createWidget(widget.BUTTON, {
      x: 150,
      y: 402,
      w: 180,
      h: 44,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 19,
      text: '返回',
      click_func: () => back(),
    })

    // Accelerometer wrist-punch trigger
    try {
      this.state.accel = new Accelerometer()
      this.state.accel.setFreqMode(FREQ_MODE_NORMAL)
      this.state.accelCb = () => {
        if (!this.state.v2Running || this.state.v2Done) return
        const cur = this.state.accel.getCurrent()
        if (!cur) return
        const mag = Math.sqrt(cur.x * cur.x + cur.y * cur.y + cur.z * cur.z)
        if (Math.abs(mag - 980) > 480) {
          this.triggerV2Punch()
        }
      }
      this.state.accel.onChange(this.state.accelCb)
      this.state.accel.start()
    } catch (_e) {}

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP || key === KEY_DOWN) {
        this.triggerV2Punch(true)
        return true
      }
      if (key === KEY_SELECT) {
        this.triggerV2Punch(false)
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.startV2Meter()
  },

  startV2Meter() {
    if (this.state.timerId !== null) clearInterval(this.state.timerId)
    this.state.v2Pct = 8
    this.state.v2Dir = 1
    this.state.v2Running = true
    this.state.v2Done = false
    this.state.widgets.v2Btn.setProperty(prop.TEXT, '👊 出拳擊破！')
    this.state.widgets.v2Log.setProperty(prop.TEXT, '達 88% 以上時按掣 / 搖錶出拳！')

    this.state.timerId = setInterval(() => {
      if (!this.state.v2Running) return
      this.state.v2Pct += this.state.v2Dir * 6
      if (this.state.v2Pct >= 100) {
        this.state.v2Pct = 100
        this.state.v2Dir = -1
      } else if (this.state.v2Pct <= 6) {
        this.state.v2Pct = 6
        this.state.v2Dir = 1
      }
      const w = Math.max(12, Math.round((328 * this.state.v2Pct) / 100))
      const col = this.state.v2Pct >= 88 ? 0x4ade80 : this.state.v2Pct >= 60 ? 0xfbbf24 : 0x00e5ff
      this.state.widgets.v2PctText.setProperty(prop.TEXT, `${this.state.v2Pct}%`)
      this.state.widgets.v2Bar.setProperty(prop.MORE, {
        x: 76,
        y: 258,
        w,
        h: 26,
        radius: 13,
        color: col,
      })
    }, 55)
  },

  triggerV2Punch(fromKey = false) {
    if (this.state.v2Done) {
      if (fromKey) vibe('double')
      this.startV2Meter()
      return
    }
    this.state.v2Running = false
    this.state.v2Done = true
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    const st = getAppState()
    const res = finishV2Training(st, this.state.v2Pct, Date.now())
    saveState(st)
    vibe(res.success ? 'notify' : fromKey ? 'double' : 'strong')
    this.state.widgets.pet.setProperty(prop.MORE, {
      x: 176 + (res.success ? 0 : 8),
      y: 84 + (res.success ? -8 : 0),
      w: 128,
      h: 128,
      auto_scale: true,
      src: resolveSpriteSrc(st.active.speciesId, {
        stage: st.active.stage,
        pose: res.success ? 'happy' : 'atk',
      }),
    })
    this.state.widgets.v2Log.setProperty(prop.TEXT, res.msg)
    this.state.widgets.v2Btn.setProperty(prop.TEXT, '🔄 再訓練')
  },

  onDestroy() {
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    try {
      if (this.state.accel) {
        if (this.state.accelCb) this.state.accel.offChange(this.state.accelCb)
        this.state.accel.stop()
      }
    } catch (_e) {}
    try {
      offKey()
    } catch (_e) {}
    try {
      resetPageBrightTime()
    } catch (_e) {}
  },
})
