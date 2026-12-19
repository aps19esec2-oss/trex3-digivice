import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
  setStatusBarVisible,
} from '@zos/ui'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { back, push } from '@zos/router'
import { getAppState, saveState, setAppState, vibe } from '../utils/bridge'
import { feedMeat, feedProtein, rebirth, formatAgeText } from '../utils/engine'
import { getSpecies, STAGE_NAMES, ATTR_NAMES } from '../utils/species'

Page({
  state: {
    mode: 'status',
    cursor: 0,
    widgets: {},
    toast: '',
  },

  onInit(params) {
    try {
      const parsed = typeof params === 'string' ? JSON.parse(params) : params
      if (parsed && parsed.mode) this.state.mode = parsed.mode
    } catch (_e) {}
  },

  build() {
    setStatusBarVisible(false)
    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    if (this.state.mode === 'feed') {
      this.buildFeed()
    } else if (this.state.mode === 'rebirth') {
      this.buildRebirth()
    } else {
      this.buildStatus()
    }
  },

  buildFeed() {
    const st = getAppState()
    createWidget(widget.TEXT, {
      x: 100,
      y: 48,
      w: 280,
      h: 36,
      color: 0xfde047,
      text_size: 28,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '餵食選擇',
    })

    this.state.widgets.info = createWidget(widget.TEXT, {
      x: 80,
      y: 92,
      w: 320,
      h: 30,
      color: 0x94a3b8,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: `飽食 ${st.hunger}/4  活力 ${st.strength}/4  體重 ${st.weight}G`,
    })

    createWidget(widget.IMG, { x: 106, y: 158, w: 48, h: 48, src: 'icons/meat.png' })
    this.state.widgets.btnMeat = createWidget(widget.BUTTON, {
      x: 164,
      y: 148,
      w: 220,
      h: 66,
      radius: 16,
      normal_color: 0xb45309,
      press_color: 0xd97706,
      color: 0xffffff,
      text_size: 22,
      text: '烤肉 (飽食+1)',
      click_func: () => this.doFeed(0),
    })

    createWidget(widget.IMG, { x: 106, y: 248, w: 48, h: 48, src: 'icons/protein.png' })
    this.state.widgets.btnProt = createWidget(widget.BUTTON, {
      x: 164,
      y: 238,
      w: 220,
      h: 66,
      radius: 16,
      normal_color: 0x1d4ed8,
      press_color: 0x2563eb,
      color: 0xffffff,
      text_size: 22,
      text: '維他命 (活力+1)',
      click_func: () => this.doFeed(1),
    })

    this.state.widgets.msg = createWidget(widget.TEXT, {
      x: 70,
      y: 324,
      w: 340,
      h: 34,
      color: 0x4ade80,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'UP/DOWN 選擇・SELECT 確認',
    })

    createWidget(widget.BUTTON, {
      x: 165,
      y: 378,
      w: 150,
      h: 48,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 20,
      text: '返回',
      click_func: () => back(),
    })

    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent !== KEY_EVENT_CLICK) return false
        if (key === KEY_UP || key === KEY_DOWN) {
          this.state.cursor = this.state.cursor === 0 ? 1 : 0
          vibe('light')
          this.state.widgets.msg.setProperty(
            prop.TEXT,
            this.state.cursor === 0 ? '選中：烤肉' : '選中：維他命'
          )
          return true
        }
        if (key === KEY_SELECT) {
          this.doFeed(this.state.cursor)
          return true
        }
        return false
      },
    })
  },

  doFeed(idx) {
    const st = getAppState()
    const res = idx === 0 ? feedMeat(st) : feedProtein(st)
    saveState(st)
    vibe(res.ok ? 'strong' : 'light')
    this.state.widgets.info.setProperty(
      prop.TEXT,
      `飽食 ${st.hunger}/4  活力 ${st.strength}/4  體重 ${st.weight}G`
    )
    this.state.widgets.msg.setProperty(prop.TEXT, res.msgZh)
  },

  buildStatus() {
    const st = getAppState()
    const sp = getSpecies(st.speciesId)
    const rate = st.totalBattles > 0 ? Math.round((st.totalWins / st.totalBattles) * 100) : 0
    const nextHint =
      sp.evolutions && sp.evolutions.length > 0 ? sp.evolutions[0].hintZh : '已達最高究極體！'

    createWidget(widget.IMG, {
      x: 192,
      y: 34,
      w: 96,
      h: 96,
      src: `sprites/${sp.id}_0.png`,
    })
    createWidget(widget.TEXT, {
      x: 70,
      y: 132,
      w: 340,
      h: 34,
      color: 0xf8fafc,
      text_size: 26,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: `${sp.nameZh} (${ATTR_NAMES[sp.attr]})`,
    })
    const lines = [
      `階段：${STAGE_NAMES[sp.stage]}   年齡：${formatAgeText(st.ageMinutes)}`,
      `飽食：${st.hunger}/4   活力：${st.strength}/4   體重：${st.weight}G`,
      `DP：${st.dp}/${st.maxDp}   努力：${st.effort}   失誤：${st.stageMistakes}`,
      `戰績：${st.totalWins}勝 / ${st.totalBattles}戰 (${rate}%)`,
      `總步數：${st.totalSteps} 步`,
      `進化提示：${nextHint}`,
    ]
    createWidget(widget.TEXT, {
      x: 56,
      y: 170,
      w: 368,
      h: 194,
      color: 0xe2e8f0,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.TOP,
      text_style: text_style.WRAP,
      text: lines.join('\n'),
    })

    createWidget(widget.BUTTON, {
      x: 92,
      y: 374,
      w: 140,
      h: 50,
      radius: 14,
      normal_color: 0x991b1b,
      press_color: 0xdc2626,
      color: 0xffffff,
      text_size: 19,
      text: '重生換蛋',
      click_func: () => push({ url: 'page/care', params: JSON.stringify({ mode: 'rebirth' }) }),
    })

    createWidget(widget.BUTTON, {
      x: 248,
      y: 374,
      w: 140,
      h: 50,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 19,
      text: '返回',
      click_func: () => back(),
    })

    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent === KEY_EVENT_CLICK && key === KEY_SELECT) {
          back()
          return true
        }
        return false
      },
    })
  },

  buildRebirth() {
    createWidget(widget.TEXT, {
      x: 80,
      y: 52,
      w: 320,
      h: 36,
      color: 0xfde047,
      text_size: 26,
      align_h: align.CENTER_H,
      text: '選擇新數碼蛋',
    })
    createWidget(widget.TEXT, {
      x: 70,
      y: 92,
      w: 340,
      h: 28,
      color: 0x94a3b8,
      text_size: 18,
      align_h: align.CENTER_H,
      text: '將保留圖鑑與區域解鎖進度',
    })

    createWidget(widget.IMG, { x: 86, y: 150, w: 128, h: 128, src: 'sprites/egg_flame_0.png' })
    createWidget(widget.BUTTON, {
      x: 78,
      y: 284,
      w: 144,
      h: 52,
      radius: 14,
      normal_color: 0xc2410c,
      press_color: 0xea580c,
      color: 0xffffff,
      text_size: 20,
      text: '烈焰蛋',
      click_func: () => this.doRebirth('egg_flame'),
    })

    createWidget(widget.IMG, { x: 266, y: 150, w: 128, h: 128, src: 'sprites/egg_frost_0.png' })
    createWidget(widget.BUTTON, {
      x: 258,
      y: 284,
      w: 144,
      h: 52,
      radius: 14,
      normal_color: 0x0284c7,
      press_color: 0x0ea5e9,
      color: 0xffffff,
      text_size: 20,
      text: '冰晶蛋',
      click_func: () => this.doRebirth('egg_frost'),
    })

    createWidget(widget.BUTTON, {
      x: 165,
      y: 374,
      w: 150,
      h: 48,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 20,
      text: '取消',
      click_func: () => back(),
    })

    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent !== KEY_EVENT_CLICK) return false
        if (key === KEY_UP) {
          this.doRebirth('egg_flame')
          return true
        }
        if (key === KEY_DOWN) {
          this.doRebirth('egg_frost')
          return true
        }
        return false
      },
    })
  },

  doRebirth(eggId) {
    const st = getAppState()
    const res = rebirth(st, eggId, Date.now())
    setAppState(res.state)
    vibe('notify')
    back()
  },

  onDestroy() {
    try {
      offKey()
    } catch (_e) {}
  },
})
