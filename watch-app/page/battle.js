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
import { createBattle, resolveBattleRound, finalizeBattle } from '../utils/engine'
import { ATTR_NAMES } from '../utils/species'

Page({
  state: {
    mode: 'wild',
    enemyId: null,
    battle: null,
    phase: 'charge', // 'charge' | 'clash' | 'end'
    charge: 0,
    timeLeft: 4.0,
    timerId: null,
    clashTimer: null,
    accel: null,
    accelCb: null,
    widgets: {},
  },

  onInit(params) {
    try {
      const parsed = typeof params === 'string' ? JSON.parse(params) : params
      if (parsed && parsed.mode) this.state.mode = parsed.mode
      if (parsed && parsed.enemyId) this.state.enemyId = parsed.enemyId
    } catch (_e) {}
  },

  build() {
    try {
      setPageBrightTime({ brightTime: 45000 })
    } catch (_e) {}

    const st = getAppState()
    const battle = createBattle(st, this.state.mode, this.state.enemyId)
    this.state.battle = battle

    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_battle.png' })

    // Top titles & HP bars
    this.state.widgets.pLabel = createWidget(widget.TEXT, {
      x: 56,
      y: 52,
      w: 176,
      h: 26,
      color: 0x38bdf8,
      text_size: 18,
      align_h: align.LEFT,
      text: `${battle.player.nameZh} ${ATTR_NAMES[battle.player.attr]}`,
    })
    this.state.widgets.eLabel = createWidget(widget.TEXT, {
      x: 248,
      y: 52,
      w: 176,
      h: 26,
      color: 0xfb7185,
      text_size: 18,
      align_h: align.RIGHT,
      text: `${ATTR_NAMES[battle.enemy.attr]} ${battle.enemy.nameZh}`,
    })

    createWidget(widget.FILL_RECT, { x: 56, y: 82, w: 164, h: 16, radius: 8, color: 0x1e293b })
    this.state.widgets.pHpBar = createWidget(widget.FILL_RECT, {
      x: 56,
      y: 82,
      w: 164,
      h: 16,
      radius: 8,
      color: 0x4ade80,
    })

    createWidget(widget.FILL_RECT, { x: 260, y: 82, w: 164, h: 16, radius: 8, color: 0x1e293b })
    this.state.widgets.eHpBar = createWidget(widget.FILL_RECT, {
      x: 260,
      y: 82,
      w: 164,
      h: 16,
      radius: 8,
      color: 0xf43f5e,
    })

    this.state.widgets.roundText = createWidget(widget.TEXT, {
      x: 160,
      y: 102,
      w: 160,
      h: 24,
      color: 0xfde047,
      text_size: 18,
      align_h: align.CENTER_H,
      text: `第 ${battle.round} 回合`,
    })

    // Fighters
    this.state.widgets.pSprite = createWidget(widget.IMG, {
      x: 88,
      y: 174,
      w: 80,
      h: 80,
      src: `sprites_sm/${battle.player.id}_0.png`,
    })
    this.state.widgets.eSprite = createWidget(widget.IMG, {
      x: 312,
      y: 174,
      w: 80,
      h: 80,
      src: `sprites_sm/${battle.enemy.id}_l0.png`,
    })

    // Projectile flash
    this.state.widgets.proj = createWidget(widget.IMG, {
      x: 216,
      y: 190,
      w: 48,
      h: 48,
      src: this.getProjectileIcon(battle.player.attr),
    })
    this.state.widgets.proj.setProperty(prop.VISIBLE, false)

    // Charge bar
    this.state.widgets.msg = createWidget(widget.TEXT, {
      x: 56,
      y: 306,
      w: 368,
      h: 30,
      color: 0xf8fafc,
      text_size: 20,
      align_h: align.CENTER_H,
      text: '搖錶 / 連撳集氣！',
    })

    createWidget(widget.FILL_RECT, { x: 80, y: 342, w: 320, h: 18, radius: 9, color: 0x1e293b })
    this.state.widgets.chargeBar = createWidget(widget.FILL_RECT, {
      x: 80,
      y: 342,
      w: 4,
      h: 18,
      radius: 9,
      color: 0x00e5ff,
    })

    this.state.widgets.btn = createWidget(widget.BUTTON, {
      x: 118,
      y: 372,
      w: 244,
      h: 58,
      radius: 18,
      normal_color: 0xea580c,
      press_color: 0xf97316,
      color: 0xffffff,
      text_size: 24,
      text: '集氣! (0%)',
      click_func: () => this.onBtn(),
    })

    // Accelerometer shake input
    try {
      this.state.accel = new Accelerometer()
      this.state.accel.setFreqMode(FREQ_MODE_NORMAL)
      this.state.accelCb = () => {
        if (this.state.phase !== 'charge') return
        const cur = this.state.accel.getCurrent()
        if (!cur) return
        const mag = Math.sqrt(cur.x * cur.x + cur.y * cur.y + cur.z * cur.z)
        const delta = Math.abs(mag - 980)
        if (delta > 320) {
          this.boostCharge(Math.min(20, Math.round(delta / 40)))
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
          this.onBtn()
          return true
        }
        return false
      },
    })

    this.startChargeRound()
  },

  getProjectileIcon(attr) {
    if (attr === 'VACCINE') return 'icons/proj_fire.png'
    if (attr === 'DATA') return 'icons/proj_ice.png'
    if (attr === 'VIRUS') return 'icons/proj_dark.png'
    return 'icons/proj_holy.png'
  },

  startChargeRound() {
    this.state.phase = 'charge'
    this.state.charge = 0
    this.state.timeLeft = 4.0
    this.state.widgets.proj.setProperty(prop.VISIBLE, false)
    this.state.widgets.roundText.setProperty(prop.TEXT, `第 ${this.state.battle.round} 回合`)
    this.state.widgets.btn.setProperty(prop.TEXT, '集氣! (0%)')
    this.state.widgets.chargeBar.setProperty(prop.MORE, {
      x: 80,
      y: 342,
      w: 4,
      h: 18,
      color: 0x00e5ff,
    })

    if (this.state.timerId !== null) clearInterval(this.state.timerId)
    this.state.timerId = setInterval(() => {
      this.state.timeLeft = Math.max(0, this.state.timeLeft - 0.1)
      this.state.widgets.msg.setProperty(
        prop.TEXT,
        `搖錶或連撳集氣 (${this.state.timeLeft.toFixed(1)}s)`
      )
      if (this.state.timeLeft <= 0) {
        this.executeClash()
      }
    }, 100)
  },

  onBtn() {
    if (this.state.phase === 'end') {
      back()
      return
    }
    if (this.state.phase === 'charge') {
      this.boostCharge(13)
    }
  },

  boostCharge(amount) {
    if (this.state.phase !== 'charge') return
    this.state.charge = Math.min(100, this.state.charge + amount)
    const w = Math.max(4, Math.round((this.state.charge / 100) * 320))
    const col = this.state.charge >= 100 ? 0xfde047 : this.state.charge >= 60 ? 0xf97316 : 0x00e5ff
    this.state.widgets.chargeBar.setProperty(prop.MORE, {
      x: 80,
      y: 342,
      w,
      h: 18,
      color: col,
    })
    this.state.widgets.btn.setProperty(
      prop.TEXT,
      this.state.charge >= 100 ? '★ 爆氣發射! ★' : `集氣! (${this.state.charge}%)`
    )
    vibe('light')
    if (this.state.charge >= 100) {
      this.executeClash()
    }
  },

  executeClash() {
    if (this.state.phase !== 'charge') return
    this.state.phase = 'clash'
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    const b = this.state.battle
    const wasCharge = this.state.charge
    resolveBattleRound(b, wasCharge)
    const lastLog = b.log[b.log.length - 1]
    this.state.widgets.msg.setProperty(prop.TEXT, lastLog.note)
    this.state.widgets.proj.setProperty(prop.VISIBLE, true)
    vibe('strong')

    let step = 0
    if (this.state.clashTimer !== null) clearInterval(this.state.clashTimer)
    this.state.clashTimer = setInterval(() => {
      step += 1
      const px = 160 + step * 30
      this.state.widgets.proj.setProperty(prop.MORE, {
        x: Math.min(310, px),
        y: 190,
        w: 48,
        h: 48,
        src: this.getProjectileIcon(b.player.attr),
      })
      if (step >= 5) {
        clearInterval(this.state.clashTimer)
        this.state.clashTimer = null
        this.updateHpBars()
        if (b.finished) {
          const st = getAppState()
          const fin = finalizeBattle(st, b)
          saveState(st)
          this.state.phase = 'end'
          this.state.widgets.proj.setProperty(prop.VISIBLE, false)
          this.state.widgets.roundText.setProperty(prop.TEXT, fin.won ? '★ 勝利！ ★' : '戰敗…')
          this.state.widgets.msg.setProperty(prop.TEXT, fin.msgZh)
          this.state.widgets.btn.setProperty(prop.TEXT, '返回')
          vibe('notify')
        } else {
          this.startChargeRound()
        }
      }
    }, 110)
  },

  updateHpBars() {
    const b = this.state.battle
    const pw = Math.max(0, Math.round((b.playerHp / b.playerMaxHp) * 164))
    const ew = Math.max(0, Math.round((b.enemyHp / b.enemyMaxHp) * 164))
    this.state.widgets.pHpBar.setProperty(prop.MORE, {
      x: 56,
      y: 82,
      w: pw,
      h: 16,
      color: b.playerHp / b.playerMaxHp < 0.3 ? 0xf97316 : 0x4ade80,
    })
    this.state.widgets.eHpBar.setProperty(prop.MORE, {
      x: 260,
      y: 82,
      w: ew,
      h: 16,
      color: 0xf43f5e,
    })
  },

  onDestroy() {
    if (this.state.timerId !== null) clearInterval(this.state.timerId)
    if (this.state.clashTimer !== null) clearInterval(this.state.clashTimer)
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
