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
  vibe,
  stopVibe,
} from '../utils/bridge'
import {
  tickTime,
  cleanPoop,
  healPet,
  getAlertInfo,
  getWinRatio,
  canJogress,
  createBehaviorState,
  triggerHappyBehavior,
  stepBehavior,
  resolveSpriteSrc,
} from '../utils/engine'
import { getSpecies, STAGE, STAGE_NAMES, STAGE_EVO_MS, ATTR_NAMES } from '../utils/species'
import { resolveBgAsset } from '../utils/quests'

const ACTIONS = [
  { id: 'status', label: '狀態', icon: 'icons/icon_status.png', x: 92, y: 84 },
  { id: 'feed', label: '餵食', icon: 'icons/icon_feed.png', x: 170, y: 74 },
  { id: 'train', label: '訓練', icon: 'icons/icon_train.png', x: 262, y: 74 },
  { id: 'adventure', label: '關卡', icon: 'icons/icon_battle.png', x: 340, y: 84 },
  { id: 'clean', label: '沖水', icon: 'icons/icon_clean.png', x: 92, y: 348 },
  { id: 'lights', label: '燈凍備', icon: 'icons/icon_light.png', x: 170, y: 358 },
  { id: 'heal', label: '醫治', icon: 'icons/icon_heal.png', x: 262, y: 358 },
  { id: 'dex', label: '圖鑑', icon: 'icons/icon_dex.png', x: 340, y: 348 },
]

Page({
  state: {
    cursor: 1,
    frame: 0,
    tickCounter: 0,
    beh: null,
    lastTapMs: 0,
    flushTimer: null,
    flushStep: -1,
    evoTimer: null,
    evoAnim: null,
    toastText: '',
    toastTicks: 0,
    timerId: null,
    timeSensor: null,
    widgets: {},
    keyHandler: null,
    lastPublishedSpeciesId: '',
    lastAlertKey: '',
    lastAlertVibeMs: 0,
    alertVibeCount: 0,
  },

  build() {
    setStatusBarVisible(false)
    this.state.beh = createBehaviorState(1)
    this.state.lastTapMs = 0
    const appState = getAppState()
    tickTime(appState, Date.now(), readWatchSteps())
    saveState(appState)
    this.state.lastPublishedSpeciesId = appState.active.speciesId
    const initAlert = getAlertInfo(appState.active, canJogress(appState))
    this.state.lastAlertKey = initAlert.kind ? `${appState.active.speciesId}|${initAlert.kind}` : ''
    this.state.lastAlertVibeMs = initAlert.kind ? Date.now() : 0
    this.state.alertVibeCount = 0

    // Circular AMOLED black shell frame
    createWidget(widget.IMG, {
      x: 0,
      y: 0,
      w: 480,
      h: 480,
      src: 'bg_app.png',
    })

    // Stage dynamic DMC background (enlarged 356x196 inside [62,140,356,196])
    this.state.widgets.stageBg = createWidget(widget.IMG, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      src: resolveBgAsset(appState.settings.selectedBg || 'grasslands', Date.now()),
    })

    // Dark tint overlay when lights off or sleeping
    this.state.widgets.darkOverlay = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 16,
      color: 0x050914,
      alpha: 185,
    })
    this.state.widgets.darkOverlay.setProperty(prop.VISIBLE, false)

    // Frost tint overlay when Cold Mode frozen
    this.state.widgets.frostOverlay = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 16,
      color: 0x1e3a8a,
      alpha: 120,
    })
    this.state.widgets.frostOverlay.setProperty(prop.VISIBLE, false)

    // Top HUD: clock + version + DP + steps
    this.state.widgets.hudTop = createWidget(widget.TEXT, {
      x: 90,
      y: 32,
      w: 300,
      h: 28,
      color: 0x94a3b8,
      text_size: 19,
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

    // 8 DMC action icons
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
      x: 72,
      y: 144,
      w: 336,
      h: 26,
      color: 0xfde047,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    // Center animated pet sprite (enlarged 144x144 HD 48x48 pixel art)
    this.state.widgets.petSprite = createWidget(widget.IMG, {
      x: 168,
      y: 164,
      w: 144,
      h: 144,
      auto_scale: true,
      src: `sprites/${appState.active.speciesId}_0.png`,
    })
    this.state.widgets.petSprite.addEventListener(event.CLICK_DOWN, () => {
      const st = getAppState()
      if (st.active.isDead) {
        vibe('light')
        push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) })
        return
      }
      const now = Date.now()
      if (st.active.isFrozen || st.active.isSleeping || st.active.stage === STAGE.EGG) {
        vibe('light')
        push({ url: 'page/care', params: JSON.stringify({ mode: 'status' }) })
        return
      }
      if (now - this.state.lastTapMs <= 1500) {
        this.state.lastTapMs = 0
        vibe('light')
        push({ url: 'page/care', params: JSON.stringify({ mode: 'status' }) })
        return
      }
      this.state.lastTapMs = now
      triggerHappyBehavior(this.state.beh, 6)
      vibe('light')
      this.showToast('💕 好開心！再撳一次睇狀態', 4)
      this.renderAll()
    })

    // Floating heart reaction icon (shown on petting / hatch / evolve)
    this.state.widgets.heartIcon = createWidget(widget.IMG, {
      x: 226,
      y: 152,
      w: 28,
      h: 28,
      auto_scale: true,
      src: 'icons/heart_on.png',
    })
    this.state.widgets.heartIcon.setProperty(prop.VISIBLE, false)

    // Plan B: Flushing water wave sweep across stage
    this.state.widgets.flushWave = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 24,
      h: 196,
      radius: 6,
      color: 0x38bdf8,
      alpha: 190,
    })
    this.state.widgets.flushWave.setProperty(prop.VISIBLE, false)

    this.state.widgets.flushFoam = createWidget(widget.FILL_RECT, {
      x: 82,
      y: 140,
      w: 8,
      h: 196,
      radius: 4,
      color: 0xe0f2fe,
      alpha: 230,
    })
    this.state.widgets.flushFoam.setProperty(prop.VISIBLE, false)

    // Plan B: Evolution / hatch silhouette flash overlay
    this.state.widgets.evoFlash = createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 16,
      color: 0xe0f2fe,
      alpha: 0,
    })
    this.state.widgets.evoFlash.setProperty(prop.VISIBLE, false)

    // Status icon overlays inside stage outer corners
    this.state.widgets.alertIcon = createWidget(widget.IMG, {
      x: 372,
      y: 170,
      w: 36,
      h: 36,
      src: 'icons/alert.png',
    })
    this.state.widgets.alertIcon.setProperty(prop.VISIBLE, false)

    this.state.widgets.stateIcon = createWidget(widget.IMG, {
      x: 72,
      y: 170,
      w: 36,
      h: 36,
      src: 'icons/zzz.png',
    })
    this.state.widgets.stateIcon.setProperty(prop.VISIBLE, false)

    this.state.widgets.poopIcon = createWidget(widget.IMG, {
      x: 372,
      y: 268,
      w: 36,
      h: 36,
      src: 'icons/poop.png',
    })
    this.state.widgets.poopIcon.setProperty(prop.VISIBLE, false)

    this.state.widgets.poopCountText = createWidget(widget.TEXT, {
      x: 362,
      y: 244,
      w: 52,
      h: 22,
      color: 0xfbbf24,
      text_size: 16,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '',
    })

    // Stage bottom status strip
    this.state.widgets.stageBottom = createWidget(widget.TEXT, {
      x: 72,
      y: 310,
      w: 336,
      h: 24,
      color: 0xf8fafc,
      text_size: 17,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    // Bottom action label / toast feedback
    this.state.widgets.bottomBar = createWidget(widget.TEXT, {
      x: 84,
      y: 416,
      w: 312,
      h: 30,
      color: 0x38bdf8,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    try {
      this.state.timeSensor = new Time()
    } catch (_e) {
      this.state.timeSensor = null
    }

    // Physical buttons for T-Rex 3 (UP / DOWN cycle 8 icons, SELECT confirms)
    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP) {
        this.state.cursor = (this.state.cursor + ACTIONS.length - 1) % ACTIONS.length
        vibe('double')
        this.updateCursorUI()
        return true
      }
      if (key === KEY_DOWN) {
        this.state.cursor = (this.state.cursor + 1) % ACTIONS.length
        vibe('double')
        this.updateCursorUI()
        return true
      }
      if (key === KEY_SELECT) {
        const st = getAppState()
        if (st.active.isDead) {
          push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) })
        } else {
          this.executeAction(ACTIONS[this.state.cursor].id)
        }
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.updateCursorUI()
    this.renderAll()

    // Animation + live simulation timer (500ms)
    this.state.timerId = setInterval(() => {
      this.onTick()
    }, 500)
  },

  showToast(msg, ticks = 5) {
    this.state.toastText = msg
    this.state.toastTicks = ticks
    this.state.widgets.bottomBar.setProperty(prop.TEXT, msg)
  },

  updateCursorUI() {
    const act = ACTIONS[this.state.cursor]
    this.state.widgets.cursorRing.setProperty(prop.MORE, {
      x: act.x - 4,
      y: act.y - 4,
      w: 56,
      h: 56,
      radius: 12,
      line_width: 3,
      color: 0x00e5ff,
    })
    if (this.state.toastTicks <= 0) {
      this.state.widgets.bottomBar.setProperty(prop.TEXT, `[ ${act.label} ]  按 SELECT 開啟`)
    }
  },

  executeAction(id) {
    const st = getAppState()
    if (st.active.isDead && id !== 'dex') {
      vibe('notify')
      push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) })
      return
    }

    if (id === 'status') {
      vibe('light')
      push({ url: 'page/care', params: JSON.stringify({ mode: 'status' }) })
      return
    }
    if (id === 'feed') {
      vibe('light')
      push({ url: 'page/care', params: JSON.stringify({ mode: 'feed' }) })
      return
    }
    if (id === 'train') {
      if (st.active.isFrozen || st.active.stage === STAGE.EGG) {
        vibe('strong')
        this.showToast(st.active.isFrozen ? '冷凍中請先解凍' : '孵化後先可訓練')
        return
      }
      vibe('light')
      push({ url: 'page/train' })
      return
    }
    if (id === 'adventure') {
      vibe('light')
      push({ url: 'page/adventure' })
      return
    }
    if (id === 'clean') {
      const res = cleanPoop(st)
      saveState(st)
      vibe(res.ok ? 'light' : 'strong')
      if (res.ok && res.cleaned > 0) {
        this.startFlushAnim()
        triggerHappyBehavior(this.state.beh, 6)
      }
      this.showToast(res.msg)
      this.renderAll()
      return
    }
    if (id === 'lights') {
      vibe('light')
      push({ url: 'page/care', params: JSON.stringify({ mode: 'lights' }) })
      return
    }
    if (id === 'heal') {
      const res = healPet(st)
      saveState(st)
      vibe(res.ok ? 'notify' : 'light')
      if (res.ok && res.cured) {
        triggerHappyBehavior(this.state.beh, 6)
      }
      this.showToast(res.msg)
      this.renderAll()
      return
    }
    if (id === 'dex') {
      vibe('light')
      push({ url: 'page/dex' })
    }
  },

  clearFlushAnim() {
    if (this.state.flushTimer !== null) {
      clearInterval(this.state.flushTimer)
      this.state.flushTimer = null
    }
    this.state.flushStep = -1
    if (this.state.widgets.flushWave) {
      this.state.widgets.flushWave.setProperty(prop.VISIBLE, false)
    }
    if (this.state.widgets.flushFoam) {
      this.state.widgets.flushFoam.setProperty(prop.VISIBLE, false)
    }
  },

  startFlushAnim() {
    this.clearFlushAnim()
    this.state.flushStep = 0
    this.state.flushTimer = setInterval(() => {
      const s = this.state.flushStep
      this.state.flushStep += 1
      if (s >= 8) {
        this.clearFlushAnim()
        return
      }
      const x = Math.round(62 + (s * 332) / 7)
      this.state.widgets.flushWave.setProperty(prop.MORE, {
        x, y: 140, w: 28, h: 196, radius: 6, color: 0x38bdf8, alpha: 190,
      })
      this.state.widgets.flushFoam.setProperty(prop.MORE, {
        x: Math.min(410, x + 22), y: 140, w: 8, h: 196, radius: 4, color: 0xe0f2fe, alpha: 235,
      })
      this.state.widgets.flushWave.setProperty(prop.VISIBLE, true)
      this.state.widgets.flushFoam.setProperty(prop.VISIBLE, true)
    }, 95)
  },

  clearEvoAnim() {
    if (this.state.evoTimer !== null) {
      clearInterval(this.state.evoTimer)
      this.state.evoTimer = null
    }
    this.state.evoAnim = null
    if (this.state.widgets.evoFlash) {
      this.state.widgets.evoFlash.setProperty(prop.VISIBLE, false)
    }
  },

  startEvoAnim(fromId, toId, isHatch = false) {
    if (!toId) return
    this.clearEvoAnim()
    this.state.evoAnim = { fromId: fromId || toId, toId, isHatch, step: 0 }
    this.state.evoTimer = setInterval(() => {
      if (!this.state.evoAnim) {
        this.clearEvoAnim()
        return
      }
      const st = this.state.evoAnim.step
      this.state.evoAnim.step += 1
      if (st >= 10) {
        this.clearEvoAnim()
        triggerHappyBehavior(this.state.beh, 6)
        this.renderAll()
        return
      }
      const alphas = [150, 60, 190, 90, 215, 70, 160, 40, 95, 25]
      const col = st % 2 === 0 ? 0xe0f2fe : 0xfde047
      this.state.widgets.evoFlash.setProperty(prop.MORE, {
        x: 62, y: 140, w: 356, h: 196, radius: 16, color: col, alpha: alphas[st] || 0,
      })
      this.state.widgets.evoFlash.setProperty(prop.VISIBLE, true)
      this.renderAll()
    }, 150)
  },

  onTick() {
    this.state.frame = this.state.frame === 0 ? 1 : 0
    this.state.tickCounter += 1

    const st = getAppState()
    const pet = st.active
    const prevSpeciesId = pet.speciesId

    let shouldSave = false
    let vibedThisTick = false
    const nowMs = Date.now()
    if (this.state.tickCounter % 3 === 0) {
      const events = tickTime(st, nowMs, readWatchSteps())
      if (events && events.length > 0) {
        shouldSave = true
        const ev = events[events.length - 1]
        if (ev.type === 'hatch' || ev.type === 'evolve') {
          vibe('notify')
          vibedThisTick = true
          this.startEvoAnim(prevSpeciesId, ev.speciesId, ev.type === 'hatch')
          triggerHappyBehavior(this.state.beh, 6)
          const spName = getSpecies(ev.speciesId).nameZh
          this.showToast(ev.type === 'hatch' ? `🥚 孵化！${spName}` : `★ 進化！${spName}`, 8)
        } else if (ev.type === 'call') {
          vibe('notify')
          vibedThisTick = true
          this.showToast(`🔔 ${ev.reason || '數碼獸呼叫中！'}`, 9)
        } else if (ev.type === 'death') {
          vibe('strong')
          vibedThisTick = true
          this.showToast('已壽終 · 點擊重生', 8)
        } else if (ev.type === 'injured') {
          vibe('strong')
          vibedThisTick = true
          this.showToast(`⚠️ ${ev.reason || '受傷了！請醫治'}`, 8)
        } else if (ev.type === 'mistake') {
          vibe('strong')
          vibedThisTick = true
          this.showToast(`⚠️ 失誤：${ev.reason}`, 7)
        }
      }
    }

    // Check active call alert edge + 60s repeat reminder (max 3 nudges per alert)
    const alertInfo = getAlertInfo(pet, canJogress(st))
    const alertKey = alertInfo.kind ? `${pet.speciesId}|${alertInfo.kind}` : ''
    if (!alertKey) {
      this.state.lastAlertKey = ''
      this.state.alertVibeCount = 0
    } else if (alertKey !== this.state.lastAlertKey) {
      this.state.lastAlertKey = alertKey
      this.state.lastAlertVibeMs = nowMs
      this.state.alertVibeCount = 1
      if (!vibedThisTick) {
        vibe('notify')
        this.showToast(`🔔 ${alertInfo.label}`, 8)
      }
    } else if (
      this.state.alertVibeCount < 3 &&
      nowMs - this.state.lastAlertVibeMs >= 60000
    ) {
      this.state.lastAlertVibeMs = nowMs
      this.state.alertVibeCount += 1
      if (!vibedThisTick) {
        vibe('notify')
        this.showToast(`🔔 ${alertInfo.label}`, 7)
      }
    }

    if (pet.speciesId !== this.state.lastPublishedSpeciesId || this.state.tickCounter % 16 === 0) {
      shouldSave = true
    }
    if (shouldSave) {
      saveState(st)
      this.state.lastPublishedSpeciesId = pet.speciesId
    }

    // Advance autonomous behavior state machine (facing, idle, walk, dash, hop, alert, sick, avoid_poop)
    if (!this.state.beh) this.state.beh = createBehaviorState(1)
    stepBehavior(this.state.beh, pet, {
      minX: -52,
      maxX: 52,
      walkStep: 12,
      dashStep: 22,
      hopMax: 12,
      avoidSide: 'right',
    })

    if (this.state.toastTicks > 0) {
      this.state.toastTicks -= 1
      if (this.state.toastTicks === 0) {
        this.updateCursorUI()
      }
    }

    this.renderAll()
  },

  renderAll() {
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)
    const steps = readWatchSteps()
    const beh = this.state.beh || createBehaviorState(1)

    // Stage background
    const bgId = (st.settings && st.settings.selectedBg) || 'grasslands'
    this.state.widgets.stageBg.setProperty(prop.MORE, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      src: resolveBgAsset(bgId, Date.now()),
    })

    // Dark / frost overlays
    this.state.widgets.darkOverlay.setProperty(prop.VISIBLE, !!(pet.lightsOff || pet.isSleeping))
    this.state.widgets.frostOverlay.setProperty(prop.VISIBLE, !!pet.isFrozen)

    // Top HUD
    let timeStr = '--:--'
    if (this.state.timeSensor) {
      try {
        const hh = String(this.state.timeSensor.getHours()).padStart(2, '0')
        const mm = String(this.state.timeSensor.getMinutes()).padStart(2, '0')
        timeStr = `${hh}:${mm}`
      } catch (_e) {}
    }
    const dpTxt = sp.maxDp > 0 ? `DP${pet.dp}/${sp.maxDp}` : 'EGG'
    this.state.widgets.hudTop.setProperty(
      prop.TEXT,
      `${timeStr} · V${pet.version} · ${dpTxt} · ${steps}步`
    )

    // Name + Stage + Attr
    if (pet.isDead) {
      this.state.widgets.nameText.setProperty(prop.TEXT, '✝ 數位生命已壽終')
    } else {
      const attrTxt = ATTR_NAMES[sp.attr] || ''
      const stageTxt = STAGE_NAMES[sp.stage] || ''
      this.state.widgets.nameText.setProperty(
        prop.TEXT,
        `${sp.nameZh} · ${stageTxt}${attrTxt ? ` [${attrTxt}]` : ''}`
      )
    }

    // Pet sprite (144x144 with true left/right facing, Plan C poses & Plan B silhouette evo flash!)
    let spriteSrc = 'icons/sick.png'
    let drawX = 168 + beh.x
    let drawY = 164 + beh.y
    if (!pet.isDead) {
      if (this.state.evoAnim) {
        const ea = this.state.evoAnim
        drawX = 168
        drawY = ea.step >= 6 ? 156 : 164
        if (ea.step < 2) {
          spriteSrc = `sprites/${ea.fromId}_0.png`
        } else if (ea.step === 2 || ea.step === 4) {
          spriteSrc = `sprites_sil/${ea.fromId}.png`
        } else if (ea.step === 3 || ea.step === 5) {
          spriteSrc = `sprites_sil/${ea.toId}.png`
        } else if (ea.step === 6) {
          spriteSrc = `sprites/${ea.toId}_0.png`
        } else {
          spriteSrc = resolveSpriteSrc(ea.toId, { pose: 'happy' })
        }
      } else {
        let pose = ''
        if (!pet.isFrozen) {
          if (beh.mode === 'happy') pose = 'happy'
          else if (beh.mode === 'sleep') pose = 'sleep'
        }
        spriteSrc = resolveSpriteSrc(pet.speciesId, {
          stage: sp.stage,
          facing: beh.facing,
          frame: pet.isFrozen ? 0 : beh.frame,
          pose,
        })
      }
    }
    this.state.widgets.petSprite.setProperty(prop.MORE, {
      x: drawX,
      y: drawY,
      w: 144,
      h: 144,
      auto_scale: true,
      src: spriteSrc,
    })

    // Floating heart reaction icon (petting / clean / heal / evolve)
    const showHeart = !pet.isDead && beh.heartTicks > 0
    if (this.state.widgets.heartIcon) {
      if (showHeart) {
        this.state.widgets.heartIcon.setProperty(prop.MORE, {
          x: 226 + (this.state.evoAnim ? 0 : beh.x),
          y: Math.max(142, 160 + beh.heartY),
          w: 28,
          h: 28,
          auto_scale: true,
          src: 'icons/heart_on.png',
        })
      }
      this.state.widgets.heartIcon.setProperty(prop.VISIBLE, showHeart)
    }

    // Alert badge (flashes when Call / Injury / Poop >= 4 / Jogress ready)
    const alertInfo = getAlertInfo(pet, canJogress(st))
    const showAlert = !pet.isDead && !!alertInfo.kind
    this.state.widgets.alertIcon.setProperty(prop.VISIBLE, showAlert && this.state.frame === 0)

    // Left state icon (Freeze / Sick / Zzz with gentle sleep bob)
    if (pet.isFrozen) {
      this.state.widgets.stateIcon.setProperty(prop.MORE, {
        x: 72,
        y: 170,
        w: 36,
        h: 36,
        src: 'icons/freeze.png',
      })
      this.state.widgets.stateIcon.setProperty(prop.VISIBLE, true)
    } else if (pet.isInjured) {
      this.state.widgets.stateIcon.setProperty(prop.MORE, {
        x: 72,
        y: 170,
        w: 36,
        h: 36,
        src: 'icons/sick.png',
      })
      this.state.widgets.stateIcon.setProperty(prop.VISIBLE, true)
    } else if (pet.isSleeping) {
      this.state.widgets.stateIcon.setProperty(prop.MORE, {
        x: 72,
        y: 170 + (beh.frame ? -4 : 0),
        w: 36,
        h: 36,
        src: 'icons/zzz.png',
      })
      this.state.widgets.stateIcon.setProperty(prop.VISIBLE, true)
    } else {
      this.state.widgets.stateIcon.setProperty(prop.VISIBLE, false)
    }

    // Poop icon + count
    const hasPoop = !pet.isDead && pet.poopCount > 0
    this.state.widgets.poopIcon.setProperty(prop.VISIBLE, hasPoop)
    this.state.widgets.poopCountText.setProperty(prop.TEXT, hasPoop ? `x${pet.poopCount}` : '')

    // Stage bottom strip
    if (pet.isDead) {
      this.state.widgets.stageBottom.setProperty(
        prop.TEXT,
        pet.deathReason
          ? `死因：${pet.deathReason}${pet.traitedEggDrop ? ' · ✨特徵蛋' : ''}`
          : (pet.traitedEggDrop ? '✨ 掉落特徵蛋！點擊重生' : '點擊畫面孵化新數碼蛋')
      )
    } else if (canJogress(st)) {
      this.state.widgets.stageBottom.setProperty(prop.TEXT, '★ 可單機合體 Alter-S！往關卡頁')
    } else if (pet.isFrozen) {
      this.state.widgets.stageBottom.setProperty(prop.TEXT, '❄️ 冰箱冷凍中 · 壽命與狀態暫停')
    } else if (alertInfo.kind && alertInfo.kind !== 'jogress') {
      this.state.widgets.stageBottom.setProperty(
        prop.TEXT,
        `🔔 ${alertInfo.label}  飽${pet.hunger}/4 筋${pet.strength}/4 誤${pet.careMistakes}`
      )
    } else if (pet.stage === STAGE.EGG) {
      const remSec = Math.max(0, Math.ceil(((STAGE_EVO_MS[STAGE.EGG] || 8000) - (pet.stageElapsedMs || 0)) / 1000))
      this.state.widgets.stageBottom.setProperty(prop.TEXT, `Ver.${pet.version} 數碼蛋孵化倒數 ${remSec}s`)
    } else {
      const wr = getWinRatio(pet)
      this.state.widgets.stageBottom.setProperty(
        prop.TEXT,
        `飽${pet.hunger}/4  筋${pet.strength}/4  勝率${wr}%  誤${pet.careMistakes}`
      )
    }
  },

  onDestroy() {
    stopVibe()
    this.clearFlushAnim()
    this.clearEvoAnim()
    try {
      const st = getAppState()
      tickTime(st, Date.now(), readWatchSteps())
      saveState(st)
    } catch (_e) {}
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    try {
      offKey()
    } catch (_e) {}
  },
})
