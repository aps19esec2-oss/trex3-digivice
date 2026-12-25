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
    animTimer: null,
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
      alpha: 95,
    })

    // Impact / Burst flash overlay inside stage frame
    this.state.widgets.flashOverlay = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 14,
      color: 0xfde047,
      alpha: 0,
    })
    this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, false)

    if (this.state.version === 2) {
      this.buildV2(st)
    } else {
      this.buildV1(st)
    }
  },

  clearAnim() {
    if (this.state.animTimer !== null) {
      clearInterval(this.state.animTimer)
      this.state.animTimer = null
    }
    if (this.state.widgets.flashOverlay) {
      this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, false)
    }
    if (this.state.widgets.fx) {
      this.state.widgets.fx.setProperty(prop.VISIBLE, false)
    }
  },

  setBag(src, x = 268, y = 158) {
    if (!this.state.widgets.bag) return
    this.state.widgets.bag.setProperty(prop.MORE, {
      x,
      y,
      w: 128,
      h: 128,
      auto_scale: true,
      src,
    })
  },

  setPet(speciesId, stage, x = 84, y = 158, pose = '', frame = 0) {
    if (!this.state.widgets.pet) return
    this.state.widgets.pet.setProperty(prop.MORE, {
      x,
      y,
      w: 128,
      h: 128,
      auto_scale: true,
      src: resolveSpriteSrc(speciesId, { stage, pose, frame }),
    })
  },

  setFlash(visible, color = 0xfde047, alpha = 150) {
    if (!this.state.widgets.flashOverlay) return
    if (!visible) {
      this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, false)
      return
    }
    this.state.widgets.flashOverlay.setProperty(prop.MORE, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 14,
      color,
      alpha,
    })
    this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, true)
  },

  playBagAnim({ speciesId, stage, hit, burst, high = false, keepBurst = false }) {
    this.clearAnim()
    const strikeY = high ? -10 : 8
    let step = 0
    // Step 0: immediate lunge!
    this.setPet(speciesId, stage, 136, 158 + strikeY, 'atk', 1)
    if (this.state.widgets.fx) this.state.widgets.fx.setProperty(prop.VISIBLE, false)

    this.state.animTimer = setInterval(() => {
      step += 1
      if (step === 1) {
        if (burst) {
          this.setBag('icons/bag_burst.png', 274, 154)
          if (this.state.widgets.fx) {
            this.state.widgets.fx.setProperty(prop.MORE, {
              x: 204, y: 170, w: 88, h: 88, auto_scale: true, src: 'icons/fx_clash.png',
            })
            this.state.widgets.fx.setProperty(prop.VISIBLE, true)
          }
          this.setFlash(true, 0xffffff, 165)
          this.setPet(speciesId, stage, 148, 154 + strikeY, 'atk', 1)
        } else if (hit) {
          this.setBag('icons/bag_hit.png', 284, 158)
          if (this.state.widgets.fx) {
            this.state.widgets.fx.setProperty(prop.MORE, {
              x: 208, y: high ? 168 : 196, w: 72, h: 72, auto_scale: true, src: 'icons/fx_hit.png',
            })
            this.state.widgets.fx.setProperty(prop.VISIBLE, true)
          }
          this.setFlash(true, 0xfbbf24, 70)
          this.setPet(speciesId, stage, 130, 158 + strikeY, 'atk', 1)
        } else {
          this.setBag('icons/bag_idle.png', 274, 158)
          if (this.state.widgets.fx) {
            this.state.widgets.fx.setProperty(prop.MORE, {
              x: 214, y: 184, w: 60, h: 60, auto_scale: true, src: 'icons/fx_guard.png',
            })
            this.state.widgets.fx.setProperty(prop.VISIBLE, true)
          }
          this.setPet(speciesId, stage, 102, 158, '', 0)
        }
      } else if (step === 2) {
        if (burst) {
          this.setBag('icons/bag_burst.png', 268, 150)
          this.setFlash(true, 0xfde047, 90)
          this.setPet(speciesId, stage, 84, 146, 'happy', 1)
        } else {
          this.setFlash(false)
          if (this.state.widgets.fx) this.state.widgets.fx.setProperty(prop.VISIBLE, false)
          this.setBag('icons/bag_idle.png', hit ? 276 : 268, 158)
          this.setPet(speciesId, stage, 84, 158, '', 0)
        }
      } else {
        this.clearAnim()
        this.setBag(keepBurst && burst ? 'icons/bag_burst.png' : 'icons/bag_idle.png', 268, 158)
        this.setPet(speciesId, stage, 84, 158, burst ? 'happy' : '', 0)
      }
    }, 115)
  },

  createStageWidgets(speciesId, stage) {
    this.state.widgets.pet = createWidget(widget.IMG, {
      x: 84,
      y: 158,
      w: 128,
      h: 128,
      auto_scale: true,
      src: resolveSpriteSrc(speciesId, { stage }),
    })

    this.state.widgets.bag = createWidget(widget.IMG, {
      x: 268,
      y: 158,
      w: 128,
      h: 128,
      auto_scale: true,
      src: 'icons/bag_idle.png',
    })

    this.state.widgets.fx = createWidget(widget.IMG, {
      x: 204,
      y: 170,
      w: 88,
      h: 88,
      auto_scale: true,
      src: 'icons/fx_hit.png',
    })
    this.state.widgets.fx.setProperty(prop.VISIBLE, false)

    // Translucent dark pill backing for crisp log text at stage bottom
    createWidget(widget.FILL_RECT, {
      x: 74,
      y: 296,
      w: 332,
      h: 32,
      radius: 10,
      color: 0x050914,
      alpha: 190,
    })
  },

  // ===== VER.1: 5-ROUND HIGH / LOW ATTACK (3/5 TO WIN) =====
  buildV1(st) {
    this.state.v1Pattern = getNextV1TrainPattern(st).pattern
    this.state.v1Choices = ''
    this.state.v1Hits = 0
    this.state.v1Done = false

    createWidget(widget.TEXT, {
      x: 70,
      y: 38,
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
      y: 78,
      w: 340,
      h: 30,
      color: 0x38bdf8,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '第 1/5 回合 · 命中 0 (需3中)',
    })

    this.createStageWidgets(st.active.speciesId, st.active.stage)

    this.state.widgets.v1Log = createWidget(widget.TEXT, {
      x: 78,
      y: 296,
      w: 324,
      h: 32,
      color: 0xfde047,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '按 UP 上段 / DOWN 下段攻擊！',
    })

    this.state.widgets.btnUp = createWidget(widget.BUTTON, {
      x: 82,
      y: 346,
      w: 150,
      h: 50,
      radius: 14,
      normal_color: 0xd97706,
      press_color: 0xf59e0b,
      color: 0xffffff,
      text_size: 20,
      text: '▲ 上段 UP',
      click_func: () => this.pickV1('H'),
    })

    this.state.widgets.btnDown = createWidget(widget.BUTTON, {
      x: 248,
      y: 346,
      w: 150,
      h: 50,
      radius: 14,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 20,
      text: '▼ 下段 DN',
      click_func: () => this.pickV1('L'),
    })

    this.state.widgets.btnRetrain = createWidget(widget.BUTTON, {
      x: 100,
      y: 346,
      w: 280,
      h: 50,
      radius: 14,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 20,
      text: '再訓練',
      click_func: () => this.resetV1(),
    })
    this.state.widgets.btnRetrain.setProperty(prop.VISIBLE, false)

    createWidget(widget.BUTTON, {
      x: 170,
      y: 406,
      w: 140,
      h: 42,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 19,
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
    this.clearAnim()
    const st = getAppState()
    this.state.v1Pattern = getNextV1TrainPattern(st).pattern
    this.state.v1Choices = ''
    this.state.v1Hits = 0
    this.state.v1Done = false
    this.state.widgets.v1Round.setProperty(prop.TEXT, '第 1/5 回合 · 命中 0 (需3中)')
    this.state.widgets.v1Log.setProperty(prop.TEXT, '按 UP 上段 / DOWN 下段攻擊！')
    this.state.widgets.btnRetrain.setProperty(prop.VISIBLE, false)
    this.state.widgets.btnUp.setProperty(prop.VISIBLE, true)
    this.state.widgets.btnDown.setProperty(prop.VISIBLE, true)
    this.setPet(st.active.speciesId, st.active.stage, 84, 158, '', 0)
    this.setBag('icons/bag_idle.png', 268, 158)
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

    this.playBagAnim({
      speciesId: st.active.speciesId,
      stage: st.active.stage,
      hit,
      burst: isDone && !!res.success,
      high: choice === 'H',
      keepBurst: isDone && !!res.success,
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
        hit ? '漂亮命中沙包！繼續進攻' : '被擋下！換個高低角度'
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
      y: 34,
      w: 340,
      h: 30,
      color: 0x38bdf8,
      text_size: 22,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'Ver.2 力量計沙包訓練',
    })

    this.state.widgets.v2PctText = createWidget(widget.TEXT, {
      x: 110,
      y: 66,
      w: 260,
      h: 34,
      color: 0xfde047,
      text_size: 28,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '10%',
    })

    // Meter bar placed cleanly above the stage (y: 106)
    createWidget(widget.FILL_RECT, {
      x: 86,
      y: 106,
      w: 308,
      h: 22,
      radius: 11,
      color: 0x1e293b,
    })
    createWidget(widget.FILL_RECT, {
      x: 86 + Math.round(308 * 0.88),
      y: 104,
      w: Math.round(308 * 0.12),
      h: 26,
      radius: 6,
      color: 0x166534,
    })
    this.state.widgets.v2Bar = createWidget(widget.FILL_RECT, {
      x: 86,
      y: 106,
      w: 30,
      h: 22,
      radius: 11,
      color: 0x00e5ff,
    })

    this.createStageWidgets(st.active.speciesId, st.active.stage)

    this.state.widgets.v2Log = createWidget(widget.TEXT, {
      x: 78,
      y: 296,
      w: 324,
      h: 32,
      color: 0xe2e8f0,
      text_size: 17,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '達 88% 以上按掣／搖錶擊破沙包！',
    })

    this.state.widgets.v2Btn = createWidget(widget.BUTTON, {
      x: 100,
      y: 346,
      w: 280,
      h: 50,
      radius: 14,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 20,
      text: '出拳擊破！',
      click_func: () => this.triggerV2Punch(),
    })

    createWidget(widget.BUTTON, {
      x: 170,
      y: 406,
      w: 140,
      h: 42,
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
    this.clearAnim()
    if (this.state.timerId !== null) clearInterval(this.state.timerId)
    const st = getAppState()
    this.state.v2Pct = 8
    this.state.v2Dir = 1
    this.state.v2Running = true
    this.state.v2Done = false
    this.setPet(st.active.speciesId, st.active.stage, 84, 158, '', 0)
    this.setBag('icons/bag_idle.png', 268, 158)
    this.state.widgets.v2Btn.setProperty(prop.TEXT, '出拳擊破！')
    this.state.widgets.v2Log.setProperty(prop.TEXT, '達 88% 以上按掣／搖錶擊破沙包！')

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
      const w = Math.max(12, Math.round((308 * this.state.v2Pct) / 100))
      const col = this.state.v2Pct >= 88 ? 0x4ade80 : this.state.v2Pct >= 60 ? 0xfbbf24 : 0x00e5ff
      this.state.widgets.v2PctText.setProperty(prop.TEXT, `${this.state.v2Pct}%`)
      this.state.widgets.v2Bar.setProperty(prop.MORE, {
        x: 86,
        y: 106,
        w,
        h: 22,
        radius: 11,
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
    this.playBagAnim({
      speciesId: st.active.speciesId,
      stage: st.active.stage,
      hit: true,
      burst: !!res.success,
      high: res.success,
      keepBurst: !!res.success,
    })
    this.state.widgets.v2Log.setProperty(prop.TEXT, res.msg)
    this.state.widgets.v2Btn.setProperty(prop.TEXT, '再訓練')
  },

  onDestroy() {
    this.clearAnim()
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
