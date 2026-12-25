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
import { back } from '@zos/router'
import { getAppState, saveState, vibe } from '../utils/bridge'
import {
  feedMeat,
  feedProtein,
  toggleLights,
  toggleColdMode,
  backupAndSwap,
  rebirth,
  getEffortHearts,
  getWinRatio,
  getEffectivePower,
  canJogress,
  resolveSpriteSrc,
} from '../utils/engine'
import { getSpecies, STAGE_NAMES, STAGE_EVO_MS, ATTR_NAMES } from '../utils/species'
import { resolveBgAsset } from '../utils/quests'

function heartsStr(val, max = 4) {
  let out = ''
  for (let i = 0; i < max; i += 1) {
    out += i < val ? '♥' : '♡'
  }
  return out
}

Page({
  state: {
    mode: 'status',
    statusPage: 0,
    cursor: 0,
    feedTimer: null,
    feedAnim: null,
    widgets: {},
    keyHandler: null,
  },

  onInit(params) {
    try {
      const parsed = typeof params === 'string' ? JSON.parse(params) : params
      if (parsed && parsed.mode) this.state.mode = parsed.mode
    } catch (_e) {}
  },

  build() {
    setStatusBarVisible(false)
    const st = getAppState()
    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    // Dynamic DMC stage background inside the shell frame (softer scrim on feed/status)
    const bgId = (st.settings && st.settings.selectedBg) || 'grasslands'
    this.state.widgets.stageBg = createWidget(widget.IMG, {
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
      alpha: this.state.mode === 'feed' ? 50 : this.state.mode === 'status' ? 150 : 170,
    })

    if (this.state.mode === 'feed') {
      this.buildFeed()
    } else if (this.state.mode === 'lights') {
      this.buildLights()
    } else if (this.state.mode === 'rebirth') {
      this.buildRebirth()
    } else {
      this.buildStatus()
    }
  },

  // ===== MODE 1: STATUS (4 PAGES) =====
  buildStatus() {
    this.state.widgets.title = createWidget(widget.TEXT, {
      x: 80,
      y: 44,
      w: 320,
      h: 34,
      color: 0x38bdf8,
      text_size: 24,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '狀態 (1/4)',
    })

    this.state.widgets.sprite = createWidget(widget.IMG, {
      x: 196,
      y: 84,
      w: 88,
      h: 88,
      auto_scale: true,
      src: 'sprites/greymon_0.png',
    })

    this.state.widgets.body = createWidget(widget.TEXT, {
      x: 56,
      y: 178,
      w: 368,
      h: 190,
      color: 0xf1f5f9,
      text_size: 21,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '',
    })

    createWidget(widget.BUTTON, {
      x: 88,
      y: 378,
      w: 146,
      h: 52,
      radius: 16,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 21,
      text: '下一頁',
      click_func: () => {
        this.state.statusPage = (this.state.statusPage + 1) % 4
        vibe('light')
        this.refreshStatus()
      },
    })

    createWidget(widget.BUTTON, {
      x: 246,
      y: 378,
      w: 146,
      h: 52,
      radius: 16,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 21,
      text: '返回',
      click_func: () => back(),
    })

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_DOWN) {
        this.state.statusPage = (this.state.statusPage + 1) % 4
        vibe('double')
        this.refreshStatus()
        return true
      }
      if (key === KEY_SELECT) {
        this.state.statusPage = (this.state.statusPage + 1) % 4
        vibe('light')
        this.refreshStatus()
        return true
      }
      if (key === KEY_UP) {
        this.state.statusPage = (this.state.statusPage + 3) % 4
        vibe('double')
        this.refreshStatus()
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.refreshStatus()
  },

  refreshStatus() {
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)
    const p = this.state.statusPage

    this.state.widgets.title.setProperty(
      prop.TEXT,
      `Ver.${pet.version} ${sp.nameZh} (${p + 1}/4)`
    )
    this.state.widgets.sprite.setProperty(prop.MORE, {
      x: 196,
      y: 84,
      w: 88,
      h: 88,
      auto_scale: true,
      src: resolveSpriteSrc(pet.speciesId, {
        stage: sp.stage,
        pose: pet.isSleeping ? 'sleep' : '',
      }),
    })

    if (p === 0) {
      const evoMs = STAGE_EVO_MS[sp.stage] || 0
      const remMs = Math.max(0, evoMs - (pet.stageElapsedMs || 0))
      const evoTxt =
        evoMs > 0
          ? remMs < 3600000
            ? `進化餘 ${Math.ceil(remMs / 60000)}分`
            : `進化餘 ${(remMs / 3600000).toFixed(1)}h`
          : '最終形態'
      this.state.widgets.body.setProperty(
        prop.TEXT,
        `${STAGE_NAMES[sp.stage]} · ${ATTR_NAMES[sp.attr] || '無'}\n` +
        `年齡 ${pet.ageDays}歲 · 體重 ${pet.weight}G\n` +
        `戰鬥力 ${getEffectivePower(pet)} · DP ${pet.dp}/${sp.maxDp}\n` +
        `${evoTxt}${pet.traitedEgg ? ' · ✨特徵蛋' : ''}`
      )
    } else if (p === 1) {
      const eff = getEffortHearts(pet)
      this.state.widgets.body.setProperty(
        prop.TEXT,
        `飽足 ${heartsStr(pet.hunger)} (${pet.hunger}/4)\n` +
        `筋力 ${heartsStr(pet.strength)} (${pet.strength}/4)\n` +
        `努力 ${heartsStr(eff)} (訓練 ${pet.trainCount}次)\n` +
        `過食 ${pet.overfeedCount || 0} · 蛋白過量 ${pet.proteinOverdose || 0}/7`
      )
    } else if (p === 2) {
      const wr = getWinRatio(pet)
      const off = (st.settings && Number(st.settings.sleepOffsetHours)) || 0
      const bedH = (((sp.bedHour || 21) + off) % 24 + 24) % 24
      const wakeH = ((8 + off) % 24 + 24) % 24
      const offTag = off === 0 ? '' : ` (${off > 0 ? `+${off}` : off}h)`
      this.state.widgets.body.setProperty(
        prop.TEXT,
        `本階對戰 ${pet.stageBattles}場 (${pet.stageWins}勝)\n` +
        `本階勝率 ${wr}% · 總勝 ${pet.totalWins}場\n` +
        `失誤 M:${pet.careMistakes} · 睡擾 Z:${pet.sleepDisturbances}\n` +
        `睡眠 ${String(bedH).padStart(2, '0')}:00 - ${String(wakeH).padStart(2, '0')}:00${offTag}`
      )
    } else {
      const bk = st.backup
      const bkTxt = bk
        ? `備份槽: V${bk.version} ${getSpecies(bk.speciesId).nameZh} (${STAGE_NAMES[bk.stage]})`
        : '備份槽: 空置（可往燈凍備存入）'
      const jogTxt = canJogress(st)
        ? '★ 已達成 Alter-S 單機合體條件！'
        : '合體條件: 電光暴龍獸 × 偃月加魯魯獸'
      this.state.widgets.body.setProperty(
        prop.TEXT,
        `${bkTxt}\n` +
        `冷凍: ${pet.isFrozen ? '❄️ 冷凍中' : '正常運作'}\n` +
        `速度: ${st.settings.speedMultiplier || 1}x · 步數回DP: ${st.settings.stepDpEnabled ? '開' : '關'}\n` +
        `${jogTxt}`
      )
    }
  },

  // ===== MODE 2: FEED (MEAT & PROTEIN WITH LIVE EATING ANIMATION) =====
  buildFeed() {
    this.state.cursor = 0
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)

    createWidget(widget.TEXT, {
      x: 90,
      y: 34,
      w: 300,
      h: 32,
      color: 0xfde047,
      text_size: 25,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '餵食選擇',
    })

    this.state.widgets.feedInfo = createWidget(widget.TEXT, {
      x: 56,
      y: 66,
      w: 368,
      h: 48,
      color: 0xe2e8f0,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '',
    })

    // Live feeding stage (completely unobstructed inside [62, 140, 356, 196])
    this.state.widgets.feedPet = createWidget(widget.IMG, {
      x: 196,
      y: 162,
      w: 128,
      h: 128,
      auto_scale: true,
      src: resolveSpriteSrc(pet.speciesId, {
        stage: sp.stage,
        pose: pet.isSleeping ? 'sleep' : '',
      }),
    })

    this.state.widgets.feedItem = createWidget(widget.IMG, {
      x: 96,
      y: 208,
      w: 48,
      h: 48,
      auto_scale: true,
      src: 'icons/meat.png',
    })
    this.state.widgets.feedItem.setProperty(prop.VISIBLE, false)

    this.state.widgets.feedHeart = createWidget(widget.IMG, {
      x: 314,
      y: 164,
      w: 30,
      h: 30,
      auto_scale: true,
      src: 'icons/heart_on.png',
    })
    this.state.widgets.feedHeart.setProperty(prop.VISIBLE, false)

    // Dark translucent pill backing at bottom of stage for toast feedback
    createWidget(widget.FILL_RECT, {
      x: 74,
      y: 296,
      w: 332,
      h: 32,
      radius: 10,
      color: 0x050914,
      alpha: 190,
    })

    this.state.widgets.feedToast = createWidget(widget.TEXT, {
      x: 78,
      y: 296,
      w: 324,
      h: 32,
      color: 0x4ade80,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: 'UP/DOWN 選擇 · SELECT 餵食',
    })

    // Side-by-side compact buttons cleanly BELOW the stage frame
    this.state.widgets.meatBtn = createWidget(widget.BUTTON, {
      x: 82,
      y: 346,
      w: 150,
      h: 50,
      radius: 14,
      normal_color: 0xd97706,
      press_color: 0xf59e0b,
      color: 0xffffff,
      text_size: 19,
      text: '    肉塊 +飽',
      click_func: () => {
        this.state.cursor = 0
        this.updateFeedCursor()
        this.doFeed('meat')
      },
    })
    const meatIco = createWidget(widget.IMG, {
      x: 92,
      y: 358,
      w: 26,
      h: 26,
      auto_scale: true,
      src: 'icons/meat.png',
    })
    meatIco.addEventListener(event.CLICK_DOWN, () => {
      this.state.cursor = 0
      this.updateFeedCursor()
      this.doFeed('meat')
    })

    this.state.widgets.protBtn = createWidget(widget.BUTTON, {
      x: 248,
      y: 346,
      w: 150,
      h: 50,
      radius: 14,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 19,
      text: '    蛋白 +筋',
      click_func: () => {
        this.state.cursor = 1
        this.updateFeedCursor()
        this.doFeed('protein')
      },
    })
    const protIco = createWidget(widget.IMG, {
      x: 258,
      y: 358,
      w: 26,
      h: 26,
      auto_scale: true,
      src: 'icons/protein.png',
    })
    protIco.addEventListener(event.CLICK_DOWN, () => {
      this.state.cursor = 1
      this.updateFeedCursor()
      this.doFeed('protein')
    })

    // Visible selection highlight ring for UP/DOWN navigation
    this.state.widgets.feedRing = createWidget(widget.STROKE_RECT, {
      x: 78,
      y: 342,
      w: 158,
      h: 58,
      radius: 16,
      line_width: 4,
      color: 0x00e5ff,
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

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP || key === KEY_DOWN) {
        this.state.cursor = this.state.cursor === 0 ? 1 : 0
        vibe('double')
        this.updateFeedCursor()
        return true
      }
      if (key === KEY_SELECT) {
        this.doFeed(this.state.cursor === 0 ? 'meat' : 'protein')
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.updateFeedCursor()
    this.refreshFeed()
  },

  updateFeedCursor() {
    const x = this.state.cursor === 0 ? 78 : 244
    this.state.widgets.feedRing.setProperty(prop.MORE, {
      x,
      y: 342,
      w: 158,
      h: 58,
      radius: 16,
      line_width: 4,
      color: 0x00e5ff,
    })
  },

  clearFeedAnim() {
    if (this.state.feedTimer !== null) {
      clearInterval(this.state.feedTimer)
      this.state.feedTimer = null
    }
    this.state.feedAnim = null
    if (this.state.widgets.feedItem) {
      this.state.widgets.feedItem.setProperty(prop.VISIBLE, false)
    }
    if (this.state.widgets.feedHeart) {
      this.state.widgets.feedHeart.setProperty(prop.VISIBLE, false)
    }
  },

  playFeedAnim(kind, accepted) {
    this.clearFeedAnim()
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)
    const itemSrc = kind === 'protein' ? 'icons/protein.png' : 'icons/meat.png'
    this.state.feedAnim = { step: 0, kind, accepted, speciesId: pet.speciesId, stage: sp.stage }

    this.state.feedTimer = setInterval(() => {
      const a = this.state.feedAnim
      if (!a) {
        this.clearFeedAnim()
        return
      }
      const s = a.step
      a.step += 1

      if (!a.accepted) {
        if (s >= 4) {
          this.clearFeedAnim()
          this.state.widgets.feedPet.setProperty(prop.MORE, {
            x: 196, y: 162, w: 128, h: 128, auto_scale: true,
            src: resolveSpriteSrc(a.speciesId, { stage: a.stage }),
          })
          return
        }
        const shakeX = s % 2 === 0 ? -12 : 12
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 196 + shakeX, y: 162, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage, facing: s % 2 === 0 ? -1 : 1, frame: s % 2 }),
        })
        return
      }

      if (s === 0) {
        this.state.widgets.feedItem.setProperty(prop.MORE, {
          x: 96, y: 206, w: 48, h: 48, auto_scale: true, src: itemSrc,
        })
        this.state.widgets.feedItem.setProperty(prop.VISIBLE, true)
        this.state.widgets.feedHeart.setProperty(prop.VISIBLE, false)
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 196, y: 162, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage, facing: -1, frame: 1 }),
        })
      } else if (s === 1) {
        this.state.widgets.feedItem.setProperty(prop.MORE, {
          x: 138, y: 208, w: 42, h: 42, auto_scale: true, src: itemSrc,
        })
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 190, y: 166, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage, facing: -1, frame: 0 }),
        })
      } else if (s === 2) {
        this.state.widgets.feedItem.setProperty(prop.MORE, {
          x: 174, y: 212, w: 32, h: 32, auto_scale: true, src: itemSrc,
        })
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 186, y: 162, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage, facing: -1, frame: 1 }),
        })
      } else if (s === 3) {
        this.state.widgets.feedItem.setProperty(prop.VISIBLE, false)
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 196, y: 148, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage, pose: 'happy' }),
        })
        this.state.widgets.feedHeart.setProperty(prop.MORE, {
          x: 314, y: 164, w: 30, h: 30, auto_scale: true, src: 'icons/heart_on.png',
        })
        this.state.widgets.feedHeart.setProperty(prop.VISIBLE, true)
      } else if (s === 4) {
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 196, y: 158, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage, pose: 'happy' }),
        })
        this.state.widgets.feedHeart.setProperty(prop.MORE, {
          x: 314, y: 148, w: 30, h: 30, auto_scale: true, src: 'icons/heart_on.png',
        })
      } else {
        this.clearFeedAnim()
        this.state.widgets.feedPet.setProperty(prop.MORE, {
          x: 196, y: 162, w: 128, h: 128, auto_scale: true,
          src: resolveSpriteSrc(a.speciesId, { stage: a.stage }),
        })
      }
    }, 170)
  },

  doFeed(kind) {
    const st = getAppState()
    const res = kind === 'meat' ? feedMeat(st, Date.now()) : feedProtein(st, Date.now())
    saveState(st)
    vibe(res.ok ? 'light' : 'strong')
    this.state.widgets.feedToast.setProperty(prop.TEXT, res.msg)
    this.refreshFeed()
    this.playFeedAnim(kind, !!res.ok)
  },

  refreshFeed() {
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)
    this.state.widgets.feedInfo.setProperty(
      prop.TEXT,
      `飽 ${heartsStr(pet.hunger)} · 筋 ${heartsStr(pet.strength)}\n` +
      `DP ${pet.dp}/${sp.maxDp} · 體重 ${pet.weight}G · 過食 ${pet.overfeedCount || 0} · 過量 ${pet.proteinOverdose || 0}/7`
    )
  },

  // ===== MODE 3: LIGHTS + COLD MODE + BACKUP/SWAP =====
  buildLights() {
    this.state.cursor = 0

    createWidget(widget.TEXT, {
      x: 80,
      y: 42,
      w: 320,
      h: 34,
      color: 0x38bdf8,
      text_size: 25,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '燈光 · 冰箱 · 備份',
    })

    this.state.widgets.lightBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 92,
      w: 324,
      h: 58,
      radius: 16,
      normal_color: 0xca8a04,
      press_color: 0xeab308,
      color: 0xffffff,
      text_size: 21,
      text: '💡 切換開關燈',
      click_func: () => this.execLightAction(0),
    })

    this.state.widgets.coldBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 160,
      w: 324,
      h: 58,
      radius: 16,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 21,
      text: '❄️ 冰箱冷凍 / 解凍',
      click_func: () => this.execLightAction(1),
    })

    this.state.widgets.bkBtn1 = createWidget(widget.BUTTON, {
      x: 78,
      y: 228,
      w: 156,
      h: 58,
      radius: 16,
      normal_color: 0x7c3aed,
      press_color: 0xa78bfa,
      color: 0xffffff,
      text_size: 18,
      text: '備份+V1蛋',
      click_func: () => this.execLightAction(2),
    })

    this.state.widgets.bkBtn2 = createWidget(widget.BUTTON, {
      x: 246,
      y: 228,
      w: 156,
      h: 58,
      radius: 16,
      normal_color: 0x0f766e,
      press_color: 0x14b8a6,
      color: 0xffffff,
      text_size: 18,
      text: '備份+V2蛋',
      click_func: () => this.execLightAction(3),
    })

    this.state.widgets.lightRing = createWidget(widget.STROKE_RECT, {
      x: 74,
      y: 88,
      w: 332,
      h: 66,
      radius: 18,
      line_width: 4,
      color: 0x00e5ff,
    })

    this.state.widgets.bkInfo = createWidget(widget.TEXT, {
      x: 56,
      y: 294,
      w: 368,
      h: 36,
      color: 0xfde047,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    this.state.widgets.lightMsg = createWidget(widget.TEXT, {
      x: 56,
      y: 332,
      w: 368,
      h: 38,
      color: 0x4ade80,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: 'UP/DOWN 選擇 · SELECT 執行',
    })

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
      const count = getAppState().backup ? 3 : 4
      if (key === KEY_UP) {
        this.state.cursor = (this.state.cursor + count - 1) % count
        vibe('double')
        this.updateLightCursor()
        return true
      }
      if (key === KEY_DOWN) {
        this.state.cursor = (this.state.cursor + 1) % count
        vibe('double')
        this.updateLightCursor()
        return true
      }
      if (key === KEY_SELECT) {
        this.execLightAction(this.state.cursor)
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.refreshLights()
  },

  updateLightCursor() {
    const hasBackup = !!getAppState().backup
    if (hasBackup && this.state.cursor >= 3) {
      this.state.cursor = 2
    }
    const rects = hasBackup
      ? [
          { x: 74, y: 88, w: 332, h: 66 },
          { x: 74, y: 156, w: 332, h: 66 },
          { x: 74, y: 224, w: 332, h: 66 },
        ]
      : [
          { x: 74, y: 88, w: 332, h: 66 },
          { x: 74, y: 156, w: 332, h: 66 },
          { x: 74, y: 224, w: 164, h: 66 },
          { x: 242, y: 224, w: 164, h: 66 },
        ]
    const r = rects[this.state.cursor] || rects[0]
    this.state.widgets.lightRing.setProperty(prop.MORE, {
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      radius: 18,
      line_width: 4,
      color: 0x00e5ff,
    })
  },

  execLightAction(idx) {
    this.state.cursor = idx
    const st = getAppState()
    if (idx === 0) {
      const res = toggleLights(st, Date.now())
      saveState(st)
      vibe('light')
      this.state.widgets.lightMsg.setProperty(prop.TEXT, res.msg)
    } else if (idx === 1) {
      const res = toggleColdMode(st, Date.now())
      saveState(st)
      vibe('notify')
      this.state.widgets.lightMsg.setProperty(prop.TEXT, res.msg)
    } else {
      const res = backupAndSwap(st, idx === 3 ? 2 : 1, Date.now())
      saveState(st)
      vibe(res.ok ? 'notify' : 'strong')
      this.state.widgets.lightMsg.setProperty(prop.TEXT, res.msg)
    }
    this.refreshLights()
  },

  refreshLights() {
    const st = getAppState()
    const pet = st.active
    this.state.widgets.lightBtn.setProperty(
      prop.TEXT,
      pet.lightsOff ? '☀️ 開燈 (目前關燈)' : '🌙 關燈睡覺 (目前開燈)'
    )
    this.state.widgets.coldBtn.setProperty(
      prop.TEXT,
      pet.isFrozen ? '☀️ 解除冰箱冷凍' : '❄️ 放入冰箱冷凍'
    )
    if (st.backup) {
      const bSp = getSpecies(st.backup.speciesId)
      this.state.widgets.bkInfo.setProperty(
        prop.TEXT,
        `備份: V${st.backup.version} ${bSp.nameZh} (${STAGE_NAMES[st.backup.stage]})`
      )
      this.state.widgets.bkBtn1.setProperty(prop.MORE, {
        x: 78,
        y: 228,
        w: 324,
        h: 58,
        radius: 16,
        normal_color: 0x7c3aed,
        press_color: 0xa78bfa,
        color: 0xffffff,
        text_size: 21,
        text: '🔄 換出備份',
      })
      this.state.widgets.bkBtn2.setProperty(prop.VISIBLE, false)
    } else {
      this.state.widgets.bkInfo.setProperty(prop.TEXT, '備份槽目前空置（存入後開新蛋）')
      this.state.widgets.bkBtn1.setProperty(prop.MORE, {
        x: 78,
        y: 228,
        w: 156,
        h: 58,
        radius: 16,
        normal_color: 0x7c3aed,
        press_color: 0xa78bfa,
        color: 0xffffff,
        text_size: 18,
        text: '備份+V1蛋',
      })
      this.state.widgets.bkBtn2.setProperty(prop.MORE, {
        x: 246,
        y: 228,
        w: 156,
        h: 58,
        radius: 16,
        normal_color: 0x0f766e,
        press_color: 0x14b8a6,
        color: 0xffffff,
        text_size: 18,
        text: '備份+V2蛋',
      })
      this.state.widgets.bkBtn2.setProperty(prop.VISIBLE, true)
    }
    this.updateLightCursor()
  },

  // ===== MODE 4: REBIRTH (CHOOSE V1 / V2 EGG) =====
  buildRebirth() {
    const st = getAppState()
    this.state.cursor = 0

    createWidget(widget.TEXT, {
      x: 80,
      y: 52,
      w: 320,
      h: 36,
      color: 0xfde047,
      text_size: 26,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '孵化新數碼蛋',
    })

    const reasonLine = st.active.isDead && st.active.deathReason
      ? `死因：${st.active.deathReason}\n`
      : ''
    createWidget(widget.TEXT, {
      x: 56,
      y: 94,
      w: 368,
      h: 72,
      color: st.active.traitedEggDrop ? 0xf59e0b : st.active.isDead ? 0xfb7185 : 0x94a3b8,
      text_size: 18,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: st.active.traitedEggDrop
        ? `${reasonLine}✨ 獲得特徵蛋！新蛋附帶永久戰鬥力加成\n圖鑑、關卡進度與背景全部保留`
        : `${reasonLine}請選擇要孵化的版本數碼蛋\n圖鑑、關卡進度與背景全部保留`,
    })

    createWidget(widget.BUTTON, {
      x: 78,
      y: 174,
      w: 324,
      h: 72,
      radius: 18,
      normal_color: 0xb91c1c,
      press_color: 0xef4444,
      color: 0xffffff,
      text_size: 22,
      text: '🥚 Ver.1 蛋 (亞古獸 / 電光暴龍)',
      click_func: () => this.doRebirth(1),
    })

    createWidget(widget.BUTTON, {
      x: 78,
      y: 262,
      w: 324,
      h: 72,
      radius: 18,
      normal_color: 0x1d4ed8,
      press_color: 0x3b82f6,
      color: 0xffffff,
      text_size: 22,
      text: '🥚 Ver.2 蛋 (加布獸 / 偃月加魯魯)',
      click_func: () => this.doRebirth(2),
    })

    this.state.widgets.rebirthRing = createWidget(widget.STROKE_RECT, {
      x: 74,
      y: 170,
      w: 332,
      h: 80,
      radius: 20,
      line_width: 4,
      color: 0x00e5ff,
    })

    createWidget(widget.BUTTON, {
      x: 150,
      y: 362,
      w: 180,
      h: 50,
      radius: 16,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 21,
      text: '返回',
      click_func: () => back(),
    })

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP || key === KEY_DOWN) {
        this.state.cursor = this.state.cursor === 0 ? 1 : 0
        vibe('double')
        this.state.widgets.rebirthRing.setProperty(prop.MORE, {
          x: 74,
          y: this.state.cursor === 0 ? 170 : 258,
          w: 332,
          h: 80,
          radius: 20,
          line_width: 4,
          color: 0x00e5ff,
        })
        return true
      }
      if (key === KEY_SELECT) {
        this.doRebirth(this.state.cursor === 0 ? 1 : 2)
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}
  },

  doRebirth(ver) {
    const st = getAppState()
    rebirth(st, ver, Date.now())
    saveState(st)
    vibe('notify')
    back()
  },

  onDestroy() {
    this.clearFeedAnim()
    try {
      offKey()
    } catch (_e) {}
  },
})
