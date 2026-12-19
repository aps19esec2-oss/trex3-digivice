import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
  event,
  setStatusBarVisible,
} from '@zos/ui'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { push } from '@zos/router'
import { Time } from '@zos/sensor'
import {
  getAppState,
  saveState,
  readWatchSteps,
  readWatchHeartRate,
  vibe,
} from '../utils/bridge'
import {
  applyOfflineTime,
  hatchEgg,
  cleanPoop,
  healPet,
  toggleLights,
  triggerEvolution,
} from '../utils/engine'
import { getSpecies, STAGE_NAMES } from '../utils/species'
import { getZone } from '../utils/zones'

const ACTIONS = [
  { id: 'status', label: '狀態', icon: 'icons/icon_status.png', x: 102, y: 92 },
  { id: 'feed', label: '餵食', icon: 'icons/icon_feed.png', x: 174, y: 78 },
  { id: 'train', label: '訓練', icon: 'icons/icon_train.png', x: 258, y: 78 },
  { id: 'adventure', label: '冒險', icon: 'icons/icon_battle.png', x: 330, y: 92 },
  { id: 'clean', label: '清理', icon: 'icons/icon_clean.png', x: 102, y: 344 },
  { id: 'heal', label: '醫治', icon: 'icons/icon_heal.png', x: 174, y: 358 },
  { id: 'light', label: '燈光', icon: 'icons/icon_light.png', x: 258, y: 358 },
  { id: 'dex', label: '圖鑑', icon: 'icons/icon_dex.png', x: 330, y: 344 },
]

Page({
  state: {
    cursor: 1,
    frame: 0,
    paceOffset: 0,
    paceDir: 1,
    toastText: '',
    toastTicks: 0,
    timerId: null,
    timeSensor: null,
    widgets: {},
    keyHandler: null,
  },

  build() {
    setStatusBarVisible(false)
    const appState = getAppState()
    applyOfflineTime(appState, Date.now(), readWatchSteps())
    const hr = readWatchHeartRate()
    if (hr > 0) appState.heartRate = hr
    saveState(appState)

    // Circular AMOLED black background
    createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: 480,
      h: 480,
      src: 'bg_app.png',
    })

    // Top HUD: clock + steps + HR
    this.state.widgets.hudTop = createWidget(widget.TEXT, {
      x: 110,
      y: 34,
      w: 260,
      h: 28,
      color: 0x94a3b8,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
    })

    // Selection ring around active action icon
    const initAct = ACTIONS[this.state.cursor]
    this.state.widgets.cursorRing = createWidget(widget.STROKE_RECT, {
      x: initAct.x - 4,
      y: initAct.y - 4,
      w: 56,
      h: 56,
      radius: 12,
      line_width: 3,
      color: 0x00e5ff,
    })

    // 8 action icons
    ACTIONS.forEach((act, idx) => {
      const iconW = createWidget(widget.IMG, {
        x: act.x,
        y: act.y,
        w: 48,
        h: 48,
        src: act.icon,
      })
      iconW.addEventListener(event.CLICK_DOWN, () => {
        this.state.cursor = idx
        this.updateCursorUI()
        this.executeAction(act.id)
      })
    })

    // Center pet name & stage badge inside stage top
    this.state.widgets.nameText = createWidget(widget.TEXT, {
      x: 96,
      y: 148,
      w: 288,
      h: 28,
      color: 0xf8fafc,
      text_size: 22,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    // Alert / Encounter / Evo banner
    this.state.widgets.bannerBtn = createWidget(widget.BUTTON, {
      x: 118,
      y: 144,
      w: 244,
      h: 34,
      radius: 14,
      normal_color: 0xd97706,
      press_color: 0xf59e0b,
      color: 0x000000,
      text_size: 20,
      text: '',
      click_func: () => this.onBannerTap(),
    })

    // Main 128x128 animated color pixel sprite
    this.state.widgets.petSprite = createWidget(widget.IMG, {
      x: 176,
      y: 176,
      w: 128,
      h: 128,
      src: 'sprites/egg_flame_0.png',
    })
    this.state.widgets.petSprite.addEventListener(event.CLICK_DOWN, () => this.onCenterTap())

    // Status overlay icon (sick / zzz / alert)
    this.state.widgets.statusOverlay = createWidget(widget.IMG, {
      x: 312,
      y: 184,
      w: 48,
      h: 48,
      src: 'icons/zzz.png',
    })
    this.state.widgets.statusOverlay.setProperty(prop.VISIBLE, false)

    // Poop icons (up to 4)
    this.state.widgets.poops = []
    const poopCoords = [
      [104, 258],
      [340, 258],
      [104, 222],
      [340, 222],
    ]
    for (let i = 0; i < 4; i += 1) {
      const pw = createWidget(widget.IMG, {
        x: poopCoords[i][0],
        y: poopCoords[i][1],
        w: 32,
        h: 32,
        src: 'icons/poop_sm.png',
      })
      pw.setProperty(prop.VISIBLE, false)
      this.state.widgets.poops.push(pw)
    }

    // Mini Hunger & Strength row inside stage bottom
    this.state.widgets.barsText = createWidget(widget.TEXT, {
      x: 98,
      y: 296,
      w: 284,
      h: 24,
      color: 0x38bdf8,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.NONE,
      text: '',
    })

    // Bottom active label / toast message
    this.state.widgets.bottomMsg = createWidget(widget.TEXT, {
      x: 90,
      y: 416,
      w: 300,
      h: 30,
      color: 0xfde047,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    this.state.timeSensor = new Time()

    // Register 4-button T-Rex 3 physical key navigation
    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP) {
        this.state.cursor = (this.state.cursor + ACTIONS.length - 1) % ACTIONS.length
        vibe('light')
        this.updateCursorUI()
        return true
      }
      if (key === KEY_DOWN) {
        this.state.cursor = (this.state.cursor + 1) % ACTIONS.length
        vibe('light')
        this.updateCursorUI()
        return true
      }
      if (key === KEY_SELECT) {
        vibe('light')
        const st = getAppState()
        const sp = getSpecies(st.speciesId)
        if (!st.alive) {
          push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) })
          return true
        }
        if (sp.stage === 0) {
          this.onCenterTap()
          return true
        }
        if (st.evoReadyTarget) {
          this.onBannerTap()
          return true
        }
        this.executeAction(ACTIONS[this.state.cursor].id)
        return true
      }
      // Let KEY_BACK exit the mini program normally from the root screen
      return false
    }
    onKey({ callback: this.state.keyHandler })

    this.renderAll()
    this.updateCursorUI()

    // Animation loop (550ms frame swap + gentle pacing)
    this.state.timerId = setInterval(() => {
      this.state.frame = this.state.frame === 0 ? 1 : 0
      const st = getAppState()
      const sp = getSpecies(st.speciesId)
      if (st.alive && sp.stage >= 1 && !st.isSleeping) {
        this.state.paceOffset += this.state.paceDir * 6
        if (this.state.paceOffset >= 24) this.state.paceDir = -1
        if (this.state.paceOffset <= -24) this.state.paceDir = 1
      } else {
        this.state.paceOffset = 0
      }
      if (this.state.toastTicks > 0) {
        this.state.toastTicks -= 1
        if (this.state.toastTicks === 0) {
          this.state.toastText = ''
          this.updateCursorUI()
        }
      }
      this.renderPetFrame()
    }, 550)
  },

  showToast(msg) {
    this.state.toastText = msg
    this.state.toastTicks = 5
    this.state.widgets.bottomMsg.setProperty(prop.TEXT, msg)
  },

  updateCursorUI() {
    const act = ACTIONS[this.state.cursor]
    this.state.widgets.cursorRing.setProperty(prop.MORE, {
      x: act.x - 4,
      y: act.y - 4,
      w: 56,
      h: 56,
    })
    if (!this.state.toastText) {
      this.state.widgets.bottomMsg.setProperty(prop.TEXT, `[ ${act.label} ]  SELECT確定`)
    }
  },

  onCenterTap() {
    const st = getAppState()
    const sp = getSpecies(st.speciesId)
    if (!st.alive) {
      push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) })
      return
    }
    if (sp.stage === 0) {
      const res = hatchEgg(st, Date.now())
      saveState(st)
      vibe('notify')
      this.showToast(res.msgZh)
      this.renderAll()
      return
    }
    if (st.evoReadyTarget) {
      this.onBannerTap()
      return
    }
    if (st.pendingEncounter) {
      push({
        url: 'page/battle',
        params: JSON.stringify({
          mode: st.pendingEncounter.type,
          enemyId: st.pendingEncounter.enemyId,
        }),
      })
      return
    }
    vibe('light')
    this.showToast(`${sp.nameZh} 開心搖尾！`)
  },

  onBannerTap() {
    const st = getAppState()
    if (st.evoReadyTarget) {
      const res = triggerEvolution(st, Date.now())
      saveState(st)
      vibe('notify')
      this.showToast(res.msgZh)
      this.renderAll()
    } else if (st.pendingEncounter) {
      push({
        url: 'page/battle',
        params: JSON.stringify({
          mode: st.pendingEncounter.type,
          enemyId: st.pendingEncounter.enemyId,
        }),
      })
    } else if (!st.alive) {
      push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) })
    }
  },

  executeAction(actionId) {
    const st = getAppState()
    if (actionId === 'status') {
      push({ url: 'page/care', params: JSON.stringify({ mode: 'status' }) })
      return
    }
    if (actionId === 'feed') {
      push({ url: 'page/care', params: JSON.stringify({ mode: 'feed' }) })
      return
    }
    if (actionId === 'train') {
      push({ url: 'page/train' })
      return
    }
    if (actionId === 'adventure') {
      push({ url: 'page/adventure' })
      return
    }
    if (actionId === 'dex') {
      push({ url: 'page/dex' })
      return
    }
    if (actionId === 'clean') {
      const res = cleanPoop(st)
      saveState(st)
      vibe(res.ok ? 'strong' : 'light')
      this.showToast(res.msgZh)
      this.renderAll()
      return
    }
    if (actionId === 'heal') {
      const res = healPet(st)
      saveState(st)
      vibe(res.ok ? 'notify' : 'light')
      this.showToast(res.msgZh)
      this.renderAll()
      return
    }
    if (actionId === 'light') {
      const res = toggleLights(st, Date.now())
      saveState(st)
      vibe('light')
      this.showToast(res.msgZh)
      this.renderAll()
    }
  },

  renderPetFrame() {
    const st = getAppState()
    const x = 176 + this.state.paceOffset
    const y = 176
    const src = `sprites/${st.speciesId}_${this.state.frame}.png`
    this.state.widgets.petSprite.setProperty(prop.MORE, {
      x,
      y,
      w: 128,
      h: 128,
      src,
    })
  },

  renderAll() {
    const st = getAppState()
    const sp = getSpecies(st.speciesId)
    const zone = getZone(st.currentZone)

    const hh = String(this.state.timeSensor.getHours()).padStart(2, '0')
    const mm = String(this.state.timeSensor.getMinutes()).padStart(2, '0')
    const hrTxt = st.heartRate > 0 ? `${st.heartRate}` : '--'
    this.state.widgets.hudTop.setProperty(prop.TEXT, `${hh}:${mm}  ${st.totalSteps}步  ♥${hrTxt}`)

    const hasBanner = Boolean(!st.alive || st.evoReadyTarget || st.pendingEncounter)
    if (hasBanner) {
      let txt = '★ 可進化！點擊 ★'
      if (!st.alive) txt = '已返回數碼界・點擊重生'
      else if (!st.evoReadyTarget && st.pendingEncounter) {
        txt = st.pendingEncounter.type === 'boss' ? `! ${zone.nameZh} BOSS !` : '! 遇敵訊號・點擊對戰 !'
      }
      this.state.widgets.nameText.setProperty(prop.VISIBLE, false)
      this.state.widgets.bannerBtn.setProperty(prop.VISIBLE, true)
      this.state.widgets.bannerBtn.setProperty(prop.TEXT, txt)
    } else {
      this.state.widgets.bannerBtn.setProperty(prop.VISIBLE, false)
      this.state.widgets.nameText.setProperty(prop.VISIBLE, true)
      this.state.widgets.nameText.setProperty(prop.TEXT, `${sp.nameZh} · ${STAGE_NAMES[sp.stage]}`)
    }

    this.renderPetFrame()

    // Status overlay
    if (st.isSick) {
      this.state.widgets.statusOverlay.setProperty(prop.MORE, {
        x: 312,
        y: 184,
        w: 48,
        h: 48,
        src: 'icons/sick.png',
      })
      this.state.widgets.statusOverlay.setProperty(prop.VISIBLE, true)
    } else if (st.isSleeping) {
      this.state.widgets.statusOverlay.setProperty(prop.MORE, {
        x: 312,
        y: 184,
        w: 48,
        h: 48,
        src: 'icons/zzz.png',
      })
      this.state.widgets.statusOverlay.setProperty(prop.VISIBLE, true)
    } else if (st.careAlert) {
      this.state.widgets.statusOverlay.setProperty(prop.MORE, {
        x: 312,
        y: 184,
        w: 48,
        h: 48,
        src: 'icons/alert.png',
      })
      this.state.widgets.statusOverlay.setProperty(prop.VISIBLE, true)
    } else {
      this.state.widgets.statusOverlay.setProperty(prop.VISIBLE, false)
    }

    // Poop icons
    for (let i = 0; i < 4; i += 1) {
      this.state.widgets.poops[i].setProperty(prop.VISIBLE, i < st.poopCount)
    }

    const hStr = '●'.repeat(st.hunger) + '○'.repeat(4 - st.hunger)
    const sStr = '◆'.repeat(st.strength) + '◇'.repeat(4 - st.strength)
    this.state.widgets.barsText.setProperty(prop.TEXT, `飽食 ${hStr}   活力 ${sStr}`)
  },

  onDestroy() {
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    try {
      offKey()
    } catch (_e) {}
  },
})
