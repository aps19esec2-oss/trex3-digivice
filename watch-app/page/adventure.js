import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
  setStatusBarVisible,
} from '@zos/ui'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { push, back } from '@zos/router'
import { getAppState, saveState, vibe } from '../utils/bridge'
import { getEffectivePower, canJogress, triggerJogress } from '../utils/engine'
import { getSpecies, STAGE, ATTR_NAMES } from '../utils/species'
import { getQuestAreas, BACKGROUNDS, resolveBgAsset } from '../utils/quests'

Page({
  state: {
    questVersion: 1,
    areaIdx: 0,
    widgets: {},
    keyHandler: null,
  },

  build() {
    setStatusBarVisible(false)
    const st = getAppState()
    this.state.questVersion = st.active.version === 2 ? 2 : 1
    const cleared = this.state.questVersion === 2 ? st.quests.v2Cleared : st.quests.v1Cleared
    this.state.areaIdx = Math.min(7, Math.max(0, cleared))

    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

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
      alpha: 130,
    })

    // Version tabs (Ver.1 / Ver.2)
    this.state.widgets.tabV1 = createWidget(widget.BUTTON, {
      x: 92,
      y: 38,
      w: 142,
      h: 42,
      radius: 14,
      normal_color: 0xb91c1c,
      press_color: 0xef4444,
      color: 0xffffff,
      text_size: 19,
      text: 'Ver.1 關卡',
      click_func: () => this.switchVersion(1),
    })

    this.state.widgets.tabV2 = createWidget(widget.BUTTON, {
      x: 246,
      y: 38,
      w: 142,
      h: 42,
      radius: 14,
      normal_color: 0x1e293b,
      press_color: 0x3b82f6,
      color: 0xffffff,
      text_size: 19,
      text: 'Ver.2 關卡',
      click_func: () => this.switchVersion(2),
    })

    // Area title & lock badge
    this.state.widgets.areaTitle = createWidget(widget.TEXT, {
      x: 64,
      y: 88,
      w: 352,
      h: 32,
      color: 0xfde047,
      text_size: 24,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '',
    })

    // Boss sprite preview + Left/Right arrows
    createWidget(widget.BUTTON, {
      x: 56,
      y: 148,
      w: 64,
      h: 64,
      radius: 16,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0x38bdf8,
      text_size: 26,
      text: '◀',
      click_func: () => this.stepArea(-1),
    })

    this.state.widgets.bossSprite = createWidget(widget.IMG, {
      x: 192,
      y: 126,
      w: 96,
      h: 96,
      auto_scale: true,
      src: 'sprites/greymon_0.png',
    })

    createWidget(widget.BUTTON, {
      x: 360,
      y: 148,
      w: 64,
      h: 64,
      radius: 16,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0x38bdf8,
      text_size: 26,
      text: '▶',
      click_func: () => this.stepArea(1),
    })

    // Boss details & unlock reward
    this.state.widgets.areaInfo = createWidget(widget.TEXT, {
      x: 56,
      y: 226,
      w: 368,
      h: 82,
      color: 0xe2e8f0,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '',
    })

    // Action button (Challenge or Jogress!)
    this.state.widgets.fightBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 314,
      w: 324,
      h: 58,
      radius: 18,
      normal_color: 0xdc2626,
      press_color: 0xf87171,
      color: 0xffffff,
      text_size: 22,
      text: '⚔️ 挑戰關卡',
      click_func: () => this.startQuest(),
    })

    // Solo Jogress button (visible only when BlitzGreymon + CresGarurumon!)
    this.state.widgets.jogressBtn = createWidget(widget.BUTTON, {
      x: 78,
      y: 314,
      w: 324,
      h: 58,
      radius: 18,
      normal_color: 0xd97706,
      press_color: 0xfbbf24,
      color: 0xffffff,
      text_size: 21,
      text: '✨ 單機合體 奧米加獸Alter-S',
      click_func: () => this.doJogress(),
    })
    this.state.widgets.jogressBtn.setProperty(prop.VISIBLE, false)

    this.state.widgets.msgText = createWidget(widget.TEXT, {
      x: 64,
      y: 376,
      w: 352,
      h: 26,
      color: 0x38bdf8,
      text_size: 17,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    createWidget(widget.BUTTON, {
      x: 150,
      y: 406,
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

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_UP) {
        this.stepArea(-1, 'double')
        return true
      }
      if (key === KEY_DOWN) {
        this.stepArea(1, 'double')
        return true
      }
      if (key === KEY_SELECT) {
        if (canJogress(getAppState())) {
          this.doJogress()
        } else {
          this.startQuest()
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

  switchVersion(ver) {
    this.state.questVersion = ver
    const st = getAppState()
    const cleared = ver === 2 ? st.quests.v2Cleared : st.quests.v1Cleared
    this.state.areaIdx = Math.min(7, Math.max(0, cleared))
    vibe('light')
    this.render()
  },

  stepArea(delta, vibeKind = 'light') {
    this.state.areaIdx = (this.state.areaIdx + delta + 8) % 8
    vibe(vibeKind)
    this.render()
  },

  doJogress() {
    const st = getAppState()
    const res = triggerJogress(st, Date.now())
    saveState(st)
    vibe(res.ok ? 'notify' : 'strong')
    this.state.widgets.msgText.setProperty(prop.TEXT, res.msg)
    this.render()
  },

  startQuest() {
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)
    const cleared = this.state.questVersion === 2 ? st.quests.v2Cleared : st.quests.v1Cleared
    const areaNum = this.state.areaIdx + 1

    if (pet.isDead || pet.isFrozen) {
      vibe('strong')
      this.state.widgets.msgText.setProperty(prop.TEXT, '冷凍或壽終中無法出戰')
      return
    }
    if (sp.stage < STAGE.CHILD) {
      vibe('strong')
      this.state.widgets.msgText.setProperty(prop.TEXT, '需成長期以上先可出戰！')
      return
    }
    if (pet.isInjured) {
      vibe('strong')
      this.state.widgets.msgText.setProperty(prop.TEXT, '受傷中！請先回主頁醫治')
      return
    }
    if (pet.dp < 1) {
      vibe('strong')
      this.state.widgets.msgText.setProperty(prop.TEXT, 'DP 不足！（蛋白質/睡覺/步數回復）')
      return
    }
    if (areaNum > cleared + 1) {
      vibe('strong')
      this.state.widgets.msgText.setProperty(prop.TEXT, `請先通關 Area ${areaNum - 1}`)
      return
    }

    vibe('light')
    push({
      url: 'page/battle',
      params: JSON.stringify({
        questVersion: this.state.questVersion,
        areaNum,
      }),
    })
  },

  render() {
    const st = getAppState()
    const pet = st.active
    const sp = getSpecies(pet.speciesId)
    const areas = getQuestAreas(this.state.questVersion)
    const area = areas[this.state.areaIdx]
    const cleared = this.state.questVersion === 2 ? st.quests.v2Cleared : st.quests.v1Cleared
    const isCleared = area.area <= cleared
    const isUnlocked = area.area <= cleared + 1
    const boss = area.rounds[area.rounds.length - 1]
    const bossSp = getSpecies(boss.enemyId)
    const bgReward = area.unlockBg && BACKGROUNDS[area.unlockBg]
      ? `解鎖背景：${BACKGROUNDS[area.unlockBg].nameZh}`
      : '通關無額外背景'

    const areaBg = area.unlockBg || (this.state.questVersion === 2 ? 'desert' : 'grasslands')
    if (this.state.widgets.stageBg) {
      this.state.widgets.stageBg.setProperty(prop.MORE, {
        x: 62,
        y: 140,
        w: 356,
        h: 196,
        auto_scale: true,
        src: resolveBgAsset(areaBg, Date.now()),
      })
    }

    this.state.widgets.tabV1.setProperty(prop.MORE, {
      x: 92,
      y: 38,
      w: 142,
      h: 42,
      radius: 14,
      normal_color: this.state.questVersion === 1 ? 0xb91c1c : 0x1e293b,
      press_color: 0xef4444,
      color: 0xffffff,
      text_size: 19,
      text: `Ver.1 (${st.quests.v1Cleared}/8)`,
    })
    this.state.widgets.tabV2.setProperty(prop.MORE, {
      x: 246,
      y: 38,
      w: 142,
      h: 42,
      radius: 14,
      normal_color: this.state.questVersion === 2 ? 0x1d4ed8 : 0x1e293b,
      press_color: 0x3b82f6,
      color: 0xffffff,
      text_size: 19,
      text: `Ver.2 (${st.quests.v2Cleared}/8)`,
    })

    const badge = isCleared ? '✅已通關' : isUnlocked ? '⚔️可挑戰' : '🔒未解鎖'
    this.state.widgets.areaTitle.setProperty(
      prop.TEXT,
      `V${this.state.questVersion} ${area.label} · ${badge}`
    )

    this.state.widgets.bossSprite.setProperty(prop.MORE, {
      x: 192,
      y: 126,
      w: 96,
      h: 96,
      auto_scale: true,
      src: `sprites/${boss.enemyId}_0.png`,
    })

    this.state.widgets.areaInfo.setProperty(
      prop.TEXT,
      `頭目：${bossSp.nameZh} [${ATTR_NAMES[boss.attr]}] 戰力 ${boss.power}\n` +
      `共 ${area.rounds.length} 連戰 · ${bgReward}\n` +
      `我方戰力 ${getEffectivePower(pet)} · DP ${pet.dp}/${sp.maxDp}`
    )

    const jogReady = canJogress(st)
    this.state.widgets.jogressBtn.setProperty(prop.VISIBLE, jogReady)
    this.state.widgets.fightBtn.setProperty(prop.VISIBLE, !jogReady)

    if (!jogReady) {
      this.state.widgets.fightBtn.setProperty(
        prop.TEXT,
        isUnlocked ? `⚔️ 挑戰 ${area.label} (${area.rounds.length}連戰)` : `🔒 需先通關 Area ${area.area - 1}`
      )
    }
  },

  onDestroy() {
    try {
      offKey()
    } catch (_e) {}
  },
})
