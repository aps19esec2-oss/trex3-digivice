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
import { getAppState, saveState, vibe } from '../utils/bridge'
import { rebirth } from '../utils/engine'
import { DEX_SPECIES, getSpecies, STAGE_NAMES, ATTR_NAMES } from '../utils/species'
import { BACKGROUNDS, BG_ORDER, resolveBgAsset, getTimeOfDayPhase } from '../utils/quests'

Page({
  state: {
    tab: 'dex', // 'dex' | 'bg' | 'set'
    dexIdx: 0,
    bgIdx: 0,
    widgets: {},
    keyHandler: null,
  },

  build() {
    setStatusBarVisible(false)
    const st = getAppState()
    const curSpIdx = DEX_SPECIES.indexOf(st.active.speciesId)
    if (curSpIdx >= 0) this.state.dexIdx = curSpIdx
    const curBgIdx = BG_ORDER.indexOf(st.settings.selectedBg)
    if (curBgIdx >= 0) this.state.bgIdx = curBgIdx

    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    // Dynamic DMC stage background behind dex / bg / settings views
    const initBg = (st.settings && st.settings.selectedBg) || 'grasslands'
    this.state.widgets.stageBg = createWidget(widget.IMG, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      auto_scale: true,
      src: resolveBgAsset(initBg, Date.now()),
    })
    createWidget(widget.FILL_RECT, {
      x: 62,
      y: 140,
      w: 356,
      h: 196,
      radius: 14,
      color: 0x050914,
      alpha: 155,
    })

    // 3 top tab buttons
    this.state.widgets.tabDex = createWidget(widget.BUTTON, {
      x: 78,
      y: 38,
      w: 104,
      h: 40,
      radius: 12,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 18,
      text: '圖鑑',
      click_func: () => this.switchTab('dex'),
    })
    this.state.widgets.tabBg = createWidget(widget.BUTTON, {
      x: 188,
      y: 38,
      w: 104,
      h: 40,
      radius: 12,
      normal_color: 0x1e293b,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 18,
      text: '背景',
      click_func: () => this.switchTab('bg'),
    })
    this.state.widgets.tabSet = createWidget(widget.BUTTON, {
      x: 298,
      y: 38,
      w: 104,
      h: 40,
      radius: 12,
      normal_color: 0x1e293b,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 18,
      text: '設定',
      click_func: () => this.switchTab('set'),
    })

    // Header text
    this.state.widgets.header = createWidget(widget.TEXT, {
      x: 64,
      y: 86,
      w: 352,
      h: 30,
      color: 0xfde047,
      text_size: 21,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '',
    })

    // Left / Right navigation arrows (for Dex & BG tabs)
    this.state.widgets.prevBtn = createWidget(widget.BUTTON, {
      x: 52,
      y: 146,
      w: 62,
      h: 62,
      radius: 14,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0x38bdf8,
      text_size: 24,
      text: '◀',
      click_func: () => this.stepItem(-1),
    })
    this.state.widgets.nextBtn = createWidget(widget.BUTTON, {
      x: 366,
      y: 146,
      w: 62,
      h: 62,
      radius: 14,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0x38bdf8,
      text_size: 24,
      text: '▶',
      click_func: () => this.stepItem(1),
    })

    // Dex sprite preview (120x120 scaled cleanly from 144x144 HD pixel art)
    this.state.widgets.dexSprite = createWidget(widget.IMG, {
      x: 180,
      y: 118,
      w: 120,
      h: 120,
      auto_scale: true,
      src: 'sprites/greymon_0.png',
    })

    // BG preview image (scaled inside 210x120)
    this.state.widgets.bgPreview = createWidget(widget.IMG, {
      x: 135,
      y: 122,
      w: 210,
      h: 120,
      auto_scale: true,
      src: 'bgs/grasslands.png',
    })
    this.state.widgets.bgPreview.setProperty(prop.VISIBLE, false)

    // Info text (Dex / BG)
    this.state.widgets.infoText = createWidget(widget.TEXT, {
      x: 56,
      y: 244,
      w: 368,
      h: 90,
      color: 0xe2e8f0,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '',
    })

    // Apply BG button
    this.state.widgets.applyBgBtn = createWidget(widget.BUTTON, {
      x: 100,
      y: 336,
      w: 280,
      h: 52,
      radius: 16,
      normal_color: 0x059669,
      press_color: 0x10b981,
      color: 0xffffff,
      text_size: 21,
      text: '套用此背景',
      click_func: () => this.applyBg(),
    })
    this.state.widgets.applyBgBtn.setProperty(prop.VISIBLE, false)

    // Settings buttons (visible only in 'set' tab)
    this.state.widgets.speedBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 122,
      w: 324,
      h: 54,
      radius: 16,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 20,
      text: '育成速度: 1x 原速',
      click_func: () => {
        const s = getAppState()
        s.settings.speedMultiplier = s.settings.speedMultiplier === 2 ? 1 : 2
        saveState(s)
        vibe('light')
        this.render()
      },
    })
    this.state.widgets.speedBtn.setProperty(prop.VISIBLE, false)

    this.state.widgets.stepDpBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 184,
      w: 324,
      h: 54,
      radius: 16,
      normal_color: 0x0f766e,
      press_color: 0x14b8a6,
      color: 0xffffff,
      text_size: 20,
      text: '步數回 DP (+2/千步): 開',
      click_func: () => {
        const s = getAppState()
        s.settings.stepDpEnabled = !s.settings.stepDpEnabled
        saveState(s)
        vibe('light')
        this.render()
      },
    })
    this.state.widgets.stepDpBtn.setProperty(prop.VISIBLE, false)

    this.state.widgets.sleepBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 246,
      w: 324,
      h: 58,
      radius: 16,
      normal_color: 0x4338ca,
      press_color: 0x6366f1,
      color: 0xffffff,
      text_size: 19,
      text: '🌙 作息偏移：0h',
      click_func: () => {
        const s = getAppState()
        const order = [0, 1, 2, 3, 4, -4, -3, -2, -1]
        const cur = Number.isFinite(Number(s.settings.sleepOffsetHours))
          ? Math.round(Number(s.settings.sleepOffsetHours))
          : 0
        const idx = order.indexOf(cur)
        s.settings.sleepOffsetHours = order[(idx + 1) % order.length]
        saveState(s)
        vibe('light')
        this.render()
      },
    })
    this.state.widgets.sleepBtn.setProperty(prop.VISIBLE, false)

    this.state.widgets.newV1Btn = createWidget(widget.BUTTON, {
      x: 78,
      y: 314,
      w: 156,
      h: 54,
      radius: 16,
      normal_color: 0x991b1b,
      press_color: 0xef4444,
      color: 0xffffff,
      text_size: 18,
      text: '重孵 Ver.1 蛋',
      click_func: () => {
        const s = getAppState()
        rebirth(s, 1, Date.now())
        saveState(s)
        vibe('notify')
        back()
      },
    })
    this.state.widgets.newV1Btn.setProperty(prop.VISIBLE, false)

    this.state.widgets.newV2Btn = createWidget(widget.BUTTON, {
      x: 246,
      y: 314,
      w: 156,
      h: 54,
      radius: 16,
      normal_color: 0x1e40af,
      press_color: 0x3b82f6,
      color: 0xffffff,
      text_size: 18,
      text: '重孵 Ver.2 蛋',
      click_func: () => {
        const s = getAppState()
        rebirth(s, 2, Date.now())
        saveState(s)
        vibe('notify')
        back()
      },
    })
    this.state.widgets.newV2Btn.setProperty(prop.VISIBLE, false)

    // Back button
    createWidget(widget.BUTTON, {
      x: 150,
      y: 398,
      w: 180,
      h: 48,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 20,
      text: '返回',
      click_func: () => back(),
    })

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP) {
        if (this.state.tab === 'set') {
          vibe('double')
        } else {
          this.stepItem(-1, 'double')
        }
        return true
      }
      if (key === KEY_DOWN) {
        if (this.state.tab === 'set') {
          vibe('double')
        } else {
          this.stepItem(1, 'double')
        }
        return true
      }
      if (key === KEY_SELECT) {
        if (this.state.tab === 'bg') {
          this.applyBg()
        } else {
          const order = ['dex', 'bg', 'set']
          this.switchTab(order[(order.indexOf(this.state.tab) + 1) % 3])
        }
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.render()
  },

  switchTab(tab) {
    this.state.tab = tab
    vibe('light')
    this.render()
  },

  stepItem(delta, vibeKind = 'light') {
    if (this.state.tab === 'dex') {
      this.state.dexIdx = (this.state.dexIdx + delta + DEX_SPECIES.length) % DEX_SPECIES.length
      vibe(vibeKind)
      this.render()
    } else if (this.state.tab === 'bg') {
      this.state.bgIdx = (this.state.bgIdx + delta + BG_ORDER.length) % BG_ORDER.length
      vibe(vibeKind)
      this.render()
    }
  },

  applyBg() {
    const st = getAppState()
    const bgId = BG_ORDER[this.state.bgIdx]
    const unlockedBgs = (st.meta && st.meta.unlockedBgs) || ['grasslands', 'desert', 'office']
    if (!unlockedBgs.includes(bgId)) {
      vibe('strong')
      return
    }
    st.settings.selectedBg = bgId
    saveState(st)
    vibe('notify')
    this.render()
  },

  render() {
    const st = getAppState()
    const discovered = (st.meta && st.meta.discovered) || []
    const unlockedBgs = (st.meta && st.meta.unlockedBgs) || ['grasslands', 'desert', 'office']
    const t = this.state.tab

    if (this.state.widgets.stageBg) {
      this.state.widgets.stageBg.setProperty(prop.MORE, {
        x: 62,
        y: 140,
        w: 356,
        h: 196,
        auto_scale: true,
        src: resolveBgAsset((st.settings && st.settings.selectedBg) || 'grasslands', Date.now()),
      })
    }

    const tabColor = (k) => (t === k ? 0x0284c7 : 0x1e293b)
    this.state.widgets.tabDex.setProperty(prop.MORE, {
      x: 78, y: 38, w: 104, h: 40, radius: 12,
      normal_color: tabColor('dex'), press_color: 0x38bdf8, color: 0xffffff, text_size: 18,
      text: `圖鑑 ${discovered.length}/35`,
    })
    this.state.widgets.tabBg.setProperty(prop.MORE, {
      x: 188, y: 38, w: 104, h: 40, radius: 12,
      normal_color: tabColor('bg'), press_color: 0x38bdf8, color: 0xffffff, text_size: 18,
      text: `背景 ${unlockedBgs.length}/${BG_ORDER.length}`,
    })
    this.state.widgets.tabSet.setProperty(prop.MORE, {
      x: 298, y: 38, w: 104, h: 40, radius: 12,
      normal_color: tabColor('set'), press_color: 0x38bdf8, color: 0xffffff, text_size: 18,
      text: '設定',
    })

    const isDex = t === 'dex'
    const isBg = t === 'bg'
    const isSet = t === 'set'

    this.state.widgets.prevBtn.setProperty(prop.VISIBLE, isDex || isBg)
    this.state.widgets.nextBtn.setProperty(prop.VISIBLE, isDex || isBg)
    this.state.widgets.dexSprite.setProperty(prop.VISIBLE, isDex)
    this.state.widgets.bgPreview.setProperty(prop.VISIBLE, isBg)
    this.state.widgets.infoText.setProperty(prop.VISIBLE, isDex || isBg)
    this.state.widgets.applyBgBtn.setProperty(prop.VISIBLE, isBg)

    this.state.widgets.speedBtn.setProperty(prop.VISIBLE, isSet)
    this.state.widgets.stepDpBtn.setProperty(prop.VISIBLE, isSet)
    this.state.widgets.sleepBtn.setProperty(prop.VISIBLE, isSet)
    this.state.widgets.newV1Btn.setProperty(prop.VISIBLE, isSet)
    this.state.widgets.newV2Btn.setProperty(prop.VISIBLE, isSet)

    if (isDex) {
      const id = DEX_SPECIES[this.state.dexIdx]
      const sp = getSpecies(id)
      const unlocked = discovered.includes(id)
      const verTag = sp.ver === 0 ? 'V1+V2 合體' : `Ver.${sp.ver}`
      this.state.widgets.header.setProperty(
        prop.TEXT,
        `#${this.state.dexIdx + 1}/35 · ${verTag} · ${STAGE_NAMES[sp.stage]}`
      )
      this.state.widgets.dexSprite.setProperty(prop.MORE, {
        x: 180,
        y: 118,
        w: 120,
        h: 120,
        auto_scale: true,
        src: unlocked ? `sprites/${id}_0.png` : `sprites_sil/${id}.png`,
      })
      if (unlocked) {
        this.state.widgets.infoText.setProperty(
          prop.TEXT,
          `${sp.nameZh} [${ATTR_NAMES[sp.attr] || '無'}]\n` +
          `基礎戰力 ${sp.basePower} · 上限DP ${sp.maxDp} · 體重 ${sp.minWeight}G\n` +
          `睡眠 ${sp.bedHour || 21}:00 - 08:00`
        )
      } else {
        this.state.widgets.infoText.setProperty(
          prop.TEXT,
          `??? (未收錄 · ${STAGE_NAMES[sp.stage]})\n版本：${verTag}\n透過育成進化或合體解鎖圖鑑`
        )
      }
    } else if (isBg) {
      const bgId = BG_ORDER[this.state.bgIdx]
      const bg = BACKGROUNDS[bgId]
      const unlocked = unlockedBgs.includes(bgId)
      const active = st.settings.selectedBg === bgId
      const nowMs = Date.now()
      const phaseNames = { day: '日間', dusk: '黃昏', night: '夜晚' }
      const phaseTag = bg.timeBased ? ` · ${phaseNames[getTimeOfDayPhase(nowMs)] || '日間'}` : ''
      this.state.widgets.header.setProperty(
        prop.TEXT,
        `背景 ${this.state.bgIdx + 1}/${BG_ORDER.length} · ${bg.nameZh}${phaseTag}`
      )
      this.state.widgets.bgPreview.setProperty(prop.MORE, {
        x: 135,
        y: 122,
        w: 210,
        h: 120,
        auto_scale: true,
        src: resolveBgAsset(bgId, nowMs),
      })
      this.state.widgets.infoText.setProperty(
        prop.TEXT,
        unlocked
          ? (active
              ? `✅ 目前使用中的彩色舞台背景${bg.timeBased ? ' (隨時間自動切換日/黃昏/夜)' : ''}`
              : `已解鎖！點擊下方按鈕套用${bg.timeBased ? '\n支援 06:00 日 / 16:00 黃昏 / 19:00 夜自動切換' : ''}`)
          : `🔒 未解鎖\n條件：${bg.unlockDesc}`
      )
      this.state.widgets.applyBgBtn.setProperty(
        prop.TEXT,
        active ? '✅ 使用中' : unlocked ? '套用此背景' : '🔒 尚未解鎖'
      )
    } else {
      const petSp = getSpecies(st.active.speciesId)
      const off = Number.isFinite(Number(st.settings.sleepOffsetHours))
        ? Math.round(Number(st.settings.sleepOffsetHours))
        : 0
      const baseBed = petSp && petSp.bedHour < 24 ? petSp.bedHour : 21
      const bedH = (((baseBed + off) % 24) + 24) % 24
      const wakeH = (((8 + off) % 24) + 24) % 24
      const offStr = off === 0 ? '0h (原版)' : `${off > 0 ? `+${off}` : off}h`
      this.state.widgets.header.setProperty(prop.TEXT, 'DMC Ver.1 & Ver.2 設定')
      this.state.widgets.speedBtn.setProperty(
        prop.TEXT,
        st.settings.speedMultiplier === 2 ? '⚡ 育成速度：2x 雙倍速' : '⏱️ 育成速度：1x 官方原速'
      )
      this.state.widgets.stepDpBtn.setProperty(
        prop.TEXT,
        st.settings.stepDpEnabled ? '👟 步數回 DP (+2/千步)：開' : '👟 步數回 DP：關 (純原版)'
      )
      this.state.widgets.sleepBtn.setProperty(
        prop.TEXT,
        `🌙 作息 ${offStr} · ${String(bedH).padStart(2, '0')}:00-${String(wakeH).padStart(2, '0')}:00`
      )
    }
  },

  onDestroy() {
    try {
      offKey()
    } catch (_e) {}
  },
})
