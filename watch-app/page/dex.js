import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
} from '@zos/ui'
import { onKey, offKey, KEY_UP, KEY_DOWN, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { back } from '@zos/router'
import { getAppState, vibe } from '../utils/bridge'
import { SPECIES_ORDER, getSpecies, STAGE_NAMES, ATTR_NAMES } from '../utils/species'

Page({
  state: {
    index: 0,
    widgets: {},
  },

  build() {
    const st = getAppState()
    const startIdx = SPECIES_ORDER.indexOf(st.speciesId)
    this.state.index = startIdx >= 0 ? startIdx : 0

    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_app.png' })

    this.state.widgets.header = createWidget(widget.TEXT, {
      x: 90,
      y: 36,
      w: 300,
      h: 32,
      color: 0xfde047,
      text_size: 22,
      align_h: align.CENTER_H,
      text: '',
    })

    this.state.widgets.sprite = createWidget(widget.IMG, {
      x: 176,
      y: 78,
      w: 128,
      h: 128,
      src: 'sprites/egg_flame_0.png',
    })

    this.state.widgets.mysteryText = createWidget(widget.TEXT, {
      x: 176,
      y: 112,
      w: 128,
      h: 64,
      color: 0x475569,
      text_size: 48,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '?',
    })

    this.state.widgets.nameText = createWidget(widget.TEXT, {
      x: 60,
      y: 212,
      w: 360,
      h: 34,
      color: 0xf8fafc,
      text_size: 26,
      align_h: align.CENTER_H,
      text: '',
    })

    this.state.widgets.detailText = createWidget(widget.TEXT, {
      x: 60,
      y: 252,
      w: 360,
      h: 116,
      color: 0xcbd5e1,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.TOP,
      text_style: text_style.WRAP,
      text: '',
    })

    createWidget(widget.BUTTON, {
      x: 78,
      y: 374,
      w: 96,
      h: 48,
      radius: 14,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0xffffff,
      text_size: 20,
      text: '上一隻',
      click_func: () => this.shift(-1),
    })
    createWidget(widget.BUTTON, {
      x: 192,
      y: 374,
      w: 96,
      h: 48,
      radius: 14,
      normal_color: 0x334155,
      press_color: 0x475569,
      color: 0xffffff,
      text_size: 20,
      text: '返回',
      click_func: () => back(),
    })
    createWidget(widget.BUTTON, {
      x: 306,
      y: 374,
      w: 96,
      h: 48,
      radius: 14,
      normal_color: 0x1e293b,
      press_color: 0x334155,
      color: 0xffffff,
      text_size: 20,
      text: '下一隻',
      click_func: () => this.shift(1),
    })

    this.render()

    onKey({
      callback: (key, keyEvent) => {
        if (keyEvent !== KEY_EVENT_CLICK) return false
        if (key === KEY_UP) {
          this.shift(-1)
          return true
        }
        if (key === KEY_DOWN) {
          this.shift(1)
          return true
        }
        if (key === KEY_SELECT) {
          back()
          return true
        }
        return false
      },
    })
  },

  shift(delta) {
    this.state.index = (this.state.index + delta + SPECIES_ORDER.length) % SPECIES_ORDER.length
    vibe('light')
    this.render()
  },

  render() {
    const st = getAppState()
    const id = SPECIES_ORDER[this.state.index]
    const sp = getSpecies(id)
    const found = st.discovered.indexOf(id) !== -1

    this.state.widgets.header.setProperty(
      prop.TEXT,
      `圖鑑 ${this.state.index + 1}/${SPECIES_ORDER.length}  (已發現 ${st.discovered.length})`
    )
    if (found) {
      this.state.widgets.sprite.setProperty(prop.VISIBLE, true)
      this.state.widgets.sprite.setProperty(prop.MORE, {
        x: 176,
        y: 78,
        w: 128,
        h: 128,
        src: `sprites/${sp.id}_0.png`,
      })
      this.state.widgets.mysteryText.setProperty(prop.VISIBLE, false)
      this.state.widgets.nameText.setProperty(
        prop.TEXT,
        `${sp.nameZh} · ${STAGE_NAMES[sp.stage]}`
      )
      const hint = sp.evolutions.length > 0 ? sp.evolutions[0].hintZh : '究極體終點'
      this.state.widgets.detailText.setProperty(
        prop.TEXT,
        `屬性：${ATTR_NAMES[sp.attr]}  必殺：${sp.skillZh}\nHP ${sp.hp}  攻 ${sp.atk}  防 ${sp.def}  速 ${sp.spd}\n${sp.descZh}\n進化：${hint}`
      )
    } else {
      this.state.widgets.sprite.setProperty(prop.VISIBLE, false)
      this.state.widgets.mysteryText.setProperty(prop.VISIBLE, true)
      this.state.widgets.nameText.setProperty(prop.TEXT, `??? · ${STAGE_NAMES[sp.stage]}`)
      this.state.widgets.detailText.setProperty(
        prop.TEXT,
        `尚未遇見或培育出此數碼獸\n繼續計步冒險或嘗試不同育成失誤數解鎖！`
      )
    }
  },

  onDestroy() {
    try {
      offKey()
    } catch (_e) {}
  },
})
