import {
  createWidget,
  widget,
  prop,
  align,
} from '@zos/ui'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { push, back } from '@zos/router'
import { getAppState, saveState, readWatchSteps, vibe } from '../utils/bridge'
import { syncWatchSteps, selectZone } from '../utils/engine'
import { ZONES, getZone } from '../utils/zones'
import { getSpecies } from '../utils/species'

Page({
  state: {
    viewZone: 0,
    widgets: {},
  },

  build() {
    const st = getAppState()
    syncWatchSteps(st, readWatchSteps())
    saveState(st)
    this.state.viewZone = st.currentZone

    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    createWidget(widget.TEXT, {
      x: 90,
      y: 38,
      w: 300,
      h: 34,
      color: 0x00e5ff,
      text_size: 24,
      align_h: align.CENTER_H,
      text: 'D-2 計步冒險地圖',
    })

    this.state.widgets.zoneTitle = createWidget(widget.TEXT, {
      x: 80,
      y: 80,
      w: 320,
      h: 38,
      color: 0xf8fafc,
      text_size: 28,
      align_h: align.CENTER_H,
      text: '',
    })

    this.state.widgets.bossSprite = createWidget(widget.IMG, {
      x: 200,
      y: 120,
      w: 80,
      h: 80,
      src: 'sprites_sm/blazereign_l0.png',
    })

    this.state.widgets.progressText = createWidget(widget.TEXT, {
      x: 60,
      y: 204,
      w: 360,
      h: 30,
      color: 0xe2e8f0,
      text_size: 20,
      align_h: align.CENTER_H,
      text: '',
    })

    createWidget(widget.FILL_RECT, {
      x: 90,
      y: 240,
      w: 300,
      h: 18,
      radius: 9,
      color: 0x1e293b,
    })
    this.state.widgets.barFill = createWidget(widget.FILL_RECT, {
      x: 90,
      y: 240,
      w: 4,
      h: 18,
      radius: 9,
      color: 0x4ade80,
    })

    // Zone switcher arrows
    createWidget(widget.BUTTON, {
      x: 62,
      y: 128,
      w: 58,
      h: 58,
      radius: 29,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0xffffff,
      text_size: 24,
      text: '‹',
      click_func: () => this.shiftZone(-1),
    })
    createWidget(widget.BUTTON, {
      x: 360,
      y: 128,
      w: 58,
      h: 58,
      radius: 29,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0xffffff,
      text_size: 24,
      text: '›',
      click_func: () => this.shiftZone(1),
    })

    this.state.widgets.primaryBtn = createWidget(widget.BUTTON, {
      x: 96,
      y: 274,
      w: 288,
      h: 54,
      radius: 16,
      normal_color: 0xd97706,
      press_color: 0xf59e0b,
      color: 0x000000,
      text_size: 22,
      text: '',
      click_func: () => this.onPrimaryAction(),
    })

    createWidget(widget.BUTTON, {
      x: 84,
      y: 340,
      w: 150,
      h: 48,
      radius: 14,
      normal_color: 0xbe123c,
      press_color: 0xe11d48,
      color: 0xffffff,
      text_size: 19,
      text: '自由對戰',
      click_func: () => this.startArena(),
    })
    createWidget(widget.BUTTON, {
      x: 246,
      y: 340,
      w: 150,
      h: 48,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 19,
      text: '返回',
      click_func: () => back(),
    })

    this.render()

    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent !== KEY_EVENT_CLICK) return false
        if (key === KEY_UP) {
          this.shiftZone(-1)
          return true
        }
        if (key === KEY_DOWN) {
          this.shiftZone(1)
          return true
        }
        if (key === KEY_SELECT) {
          this.onPrimaryAction()
          return true
        }
        return false
      },
    })
  },

  shiftZone(delta) {
    this.state.viewZone = (this.state.viewZone + delta + ZONES.length) % ZONES.length
    vibe('light')
    this.render()
  },

  render() {
    const st = getAppState()
    const zone = getZone(this.state.viewZone)
    const boss = getSpecies(zone.bossId)
    const unlocked = this.state.viewZone <= st.unlockedZone
    const cleared = st.clearedBosses.indexOf(zone.id) !== -1
    const isCurrent = st.currentZone === zone.id

    this.state.widgets.zoneTitle.setProperty(
      prop.TEXT,
      `${zone.id + 1}. ${zone.nameZh}${cleared ? ' ★' : ''}`
    )
    this.state.widgets.bossSprite.setProperty(prop.MORE, {
      x: 200,
      y: 120,
      w: 80,
      h: 80,
      src: `sprites_sm/${boss.id}_l0.png`,
    })

    if (!unlocked) {
      this.state.widgets.progressText.setProperty(prop.TEXT, '未解鎖・需先擊敗上一區 BOSS')
      this.state.widgets.barFill.setProperty(prop.MORE, {
        x: 90,
        y: 240,
        w: 4,
        h: 18,
        color: 0x475569,
      })
      this.state.widgets.primaryBtn.setProperty(prop.TEXT, '尚未解鎖')
      return
    }

    const steps = isCurrent ? st.zoneSteps : 0
    const pct = Math.min(100, Math.round((steps / zone.stepsRequired) * 100))
    this.state.widgets.progressText.setProperty(
      prop.TEXT,
      `步數 ${steps} / ${zone.stepsRequired} (${pct}%)  BOSS:${boss.nameZh}`
    )
    this.state.widgets.barFill.setProperty(prop.MORE, {
      x: 90,
      y: 240,
      w: Math.max(4, Math.round((pct / 100) * 300)),
      h: 18,
      color: zone.accentColor,
    })

    if (isCurrent && st.pendingEncounter) {
      this.state.widgets.primaryBtn.setProperty(
        prop.TEXT,
        st.pendingEncounter.type === 'boss' ? '挑戰區域 BOSS!' : '迎接野生敵人!'
      )
    } else if (isCurrent && st.zoneSteps >= zone.stepsRequired) {
      this.state.widgets.primaryBtn.setProperty(prop.TEXT, '立即挑戰 BOSS!')
    } else if (isCurrent) {
      this.state.widgets.primaryBtn.setProperty(prop.TEXT, '步行觸發遇敵 / 再戰')
    } else {
      this.state.widgets.primaryBtn.setProperty(prop.TEXT, '前往此區域')
    }
  },

  onPrimaryAction() {
    const st = getAppState()
    const zone = getZone(this.state.viewZone)
    if (this.state.viewZone > st.unlockedZone) {
      vibe('light')
      return
    }
    if (st.currentZone !== this.state.viewZone) {
      selectZone(st, this.state.viewZone)
      saveState(st)
      vibe('strong')
      this.render()
      return
    }
    const sp = getSpecies(st.speciesId)
    if (!st.alive || sp.stage < 1) {
      vibe('light')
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
    if (st.zoneSteps >= zone.stepsRequired) {
      push({
        url: 'page/battle',
        params: JSON.stringify({ mode: 'boss', enemyId: zone.bossId }),
      })
      return
    }
    push({ url: 'page/battle', params: JSON.stringify({ mode: 'wild' }) })
  },

  startArena() {
    const st = getAppState()
    const sp = getSpecies(st.speciesId)
    if (!st.alive || sp.stage < 1) return
    const mode = sp.stage >= 5 ? 'arena_hard' : sp.stage >= 4 ? 'arena_normal' : 'arena_easy'
    push({ url: 'page/battle', params: JSON.stringify({ mode }) })
  },

  onDestroy() {
    try {
      offKey()
    } catch (_e) {}
  },
})
