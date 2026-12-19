import {
  createWidget,
  widget,
  prop,
  align,
  text_style,
  setStatusBarVisible,
} from '@zos/ui'
import { onKey, offKey, KEY_SELECT, KEY_EVENT_CLICK } from '@zos/interaction'
import { back } from '@zos/router'
import { setPageBrightTime, resetPageBrightTime } from '@zos/display'
import { getAppState, saveState, vibe } from '../utils/bridge'
import {
  resolveSingleBattle,
  unlockBackground,
} from '../utils/engine'
import { getSpecies, ATTR_NAMES } from '../utils/species'
import { getQuestArea, BACKGROUNDS } from '../utils/quests'

function projForAttr(attr) {
  if (attr === 'Va') return 'icons/proj_holy.png'
  if (attr === 'Da') return 'icons/proj_volt.png'
  if (attr === 'Vi') return 'icons/proj_dark.png'
  return 'icons/proj_fire.png'
}

function hitPips(hits) {
  let s = ''
  for (let i = 0; i < 3; i += 1) s += i < hits ? '● ' : '○ '
  return s.trim()
}

Page({
  state: {
    questVersion: 1,
    areaNum: 1,
    area: null,
    roundIdx: 0,
    curRes: null,
    logIdx: 0,
    phase: 'clash', // 'clash' | 'between' | 'done'
    timerId: null,
    widgets: {},
    keyHandler: null,
  },

  onInit(params) {
    try {
      const parsed = typeof params === 'string' ? JSON.parse(params) : params
      if (parsed && parsed.questVersion) this.state.questVersion = parsed.questVersion
      if (parsed && parsed.areaNum) this.state.areaNum = parsed.areaNum
    } catch (_e) {}
  },

  build() {
    setStatusBarVisible(false)
    try {
      setPageBrightTime({ brightTime: 45000 })
    } catch (_e) {}

    this.state.area = getQuestArea(this.state.questVersion, this.state.areaNum)
    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_battle.png' })

    this.state.widgets.header = createWidget(widget.TEXT, {
      x: 70,
      y: 36,
      w: 340,
      h: 30,
      color: 0xfde047,
      text_size: 22,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '',
    })

    // Player & Enemy names + 3-hit pips
    this.state.widgets.pName = createWidget(widget.TEXT, {
      x: 48,
      y: 74,
      w: 184,
      h: 26,
      color: 0x38bdf8,
      text_size: 18,
      align_h: align.LEFT,
      text_style: text_style.ELLIPSIS,
      text: '',
    })
    this.state.widgets.eName = createWidget(widget.TEXT, {
      x: 248,
      y: 74,
      w: 184,
      h: 26,
      color: 0xfb7185,
      text_size: 18,
      align_h: align.RIGHT,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    this.state.widgets.pPips = createWidget(widget.TEXT, {
      x: 48,
      y: 102,
      w: 184,
      h: 26,
      color: 0x4ade80,
      text_size: 22,
      align_h: align.LEFT,
      text: '○ ○ ○',
    })
    this.state.widgets.ePips = createWidget(widget.TEXT, {
      x: 248,
      y: 102,
      w: 184,
      h: 26,
      color: 0xf43f5e,
      text_size: 22,
      align_h: align.RIGHT,
      text: '○ ○ ○',
    })

    // Sprites
    this.state.widgets.pSprite = createWidget(widget.IMG, {
      x: 56,
      y: 152,
      w: 128,
      h: 128,
      src: 'sprites/greymon_0.png',
    })
    this.state.widgets.eSprite = createWidget(widget.IMG, {
      x: 296,
      y: 152,
      w: 128,
      h: 128,
      src: 'sprites/devimon_0.png',
    })

    // Clash projectile
    this.state.widgets.proj = createWidget(widget.IMG, {
      x: 216,
      y: 192,
      w: 48,
      h: 48,
      src: 'icons/proj_fire.png',
    })
    this.state.widgets.proj.setProperty(prop.VISIBLE, false)

    // Battle status text
    this.state.widgets.statusText = createWidget(widget.TEXT, {
      x: 56,
      y: 292,
      w: 368,
      h: 66,
      color: 0xf8fafc,
      text_size: 20,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '對戰準備中...',
    })

    this.state.widgets.actionBtn = createWidget(widget.BUTTON, {
      x: 110,
      y: 374,
      w: 260,
      h: 56,
      radius: 18,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 22,
      text: '戰鬥中...',
      click_func: () => this.onAction(),
    })

    this.state.keyHandler = (key, keyEvent) => {
      if (keyEvent !== KEY_EVENT_CLICK) return false
      if (key === KEY_SELECT) {
        this.onAction()
        return true
      }
      return false
    }
    try {
      onKey({ callback: this.state.keyHandler })
    } catch (_e) {}

    this.startRound(0)
  },

  startRound(idx) {
    const st = getAppState()
    const pet = st.active
    const pSp = getSpecies(pet.speciesId)
    const enemy = this.state.area.rounds[idx]
    const eSp = getSpecies(enemy.enemyId)

    this.state.roundIdx = idx
    const res = resolveSingleBattle(st, enemy, Date.now())
    saveState(st)

    if (!res.ok) {
      this.state.phase = 'done'
      this.state.widgets.statusText.setProperty(prop.TEXT, res.msg)
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '返回關卡')
      return
    }

    this.state.curRes = res
    this.state.logIdx = 0
    this.state.phase = 'clash'

    this.state.widgets.header.setProperty(
      prop.TEXT,
      `V${this.state.questVersion} ${this.state.area.label} (${idx + 1}/${this.state.area.rounds.length})`
    )
    this.state.widgets.pName.setProperty(prop.TEXT, `${pSp.nameZh} [${ATTR_NAMES[pSp.attr]}]`)
    this.state.widgets.eName.setProperty(prop.TEXT, `[${ATTR_NAMES[enemy.attr]}] ${eSp.nameZh}`)
    this.state.widgets.pPips.setProperty(prop.TEXT, hitPips(0))
    this.state.widgets.ePips.setProperty(prop.TEXT, hitPips(0))

    this.state.widgets.pSprite.setProperty(prop.MORE, {
      x: 56,
      y: 152,
      w: 128,
      h: 128,
      src: `sprites/${pet.speciesId}_0.png`,
    })
    this.state.widgets.eSprite.setProperty(prop.MORE, {
      x: 296,
      y: 152,
      w: 128,
      h: 128,
      src: `sprites/${enemy.enemyId}_0.png`,
    })
    this.state.widgets.proj.setProperty(prop.MORE, {
      x: 216,
      y: 192,
      w: 48,
      h: 48,
      src: projForAttr(pSp.attr),
    })
    this.state.widgets.proj.setProperty(prop.VISIBLE, true)

    this.state.widgets.statusText.setProperty(
      prop.TEXT,
      `戰力 ${res.playerPower} vs ${res.enemyPower} · 命中率 ${res.pHit}%\n先取 3 次命中即勝！`
    )
    this.state.widgets.actionBtn.setProperty(prop.TEXT, '⚔️ 交鋒中...')

    if (this.state.timerId !== null) clearInterval(this.state.timerId)
    this.state.timerId = setInterval(() => this.playClashStep(), 600)
  },

  playClashStep() {
    const res = this.state.curRes
    const st = getAppState()
    const pet = st.active
    const enemy = res.enemy

    if (this.state.logIdx < res.log.length) {
      const step = res.log[this.state.logIdx]
      this.state.logIdx += 1

      const f = this.state.logIdx % 2
      this.state.widgets.pSprite.setProperty(prop.MORE, {
        x: step.pLand ? 76 : 56,
        y: 152,
        w: 128,
        h: 128,
        src: `sprites/${pet.speciesId}_${f}.png`,
      })
      this.state.widgets.eSprite.setProperty(prop.MORE, {
        x: step.eLand ? 276 : 296,
        y: 152,
        w: 128,
        h: 128,
        src: `sprites/${enemy.enemyId}_${f}.png`,
      })
      this.state.widgets.pPips.setProperty(prop.TEXT, hitPips(step.pHits))
      this.state.widgets.ePips.setProperty(prop.TEXT, hitPips(step.eHits))
      this.state.widgets.proj.setProperty(prop.MORE, {
        x: step.pLand ? 240 : 192,
        y: 192,
        w: 48,
        h: 48,
        src: projForAttr(step.pLand ? getSpecies(pet.speciesId).attr : enemy.attr),
      })

      vibe(step.pLand ? 'light' : 'strong')
      const line =
        step.pLand && step.eLand
          ? `第 ${step.turn} 回合：雙方互擊命中！`
          : step.pLand
          ? `第 ${step.turn} 回合：💥 我方命中敵人！`
          : step.eLand
          ? `第 ${step.turn} 回合：敵方反擊命中！`
          : `第 ${step.turn} 回合：雙方閃避！`
      this.state.widgets.statusText.setProperty(prop.TEXT, line)
      return
    }

    // End of round!
    clearInterval(this.state.timerId)
    this.state.timerId = null
    this.state.widgets.proj.setProperty(prop.VISIBLE, false)

    if (!res.win) {
      this.state.phase = 'done'
      vibe('strong')
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        res.injuredNow
          ? '💔 落敗且受傷！請回主頁醫治'
          : `💔 第 ${this.state.roundIdx + 1} 戰落敗… 須由頭再挑戰`
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '返回關卡')
      return
    }

    if (res.injuredNow || pet.isInjured) {
      this.state.phase = 'done'
      vibe('strong')
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        '⚠️ 雖然獲勝但受傷了！中止進軍，請先醫治'
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '返回醫治')
      return
    }

    // Won & healthy: check if more rounds remain
    const nextIdx = this.state.roundIdx + 1
    if (nextIdx < this.state.area.rounds.length) {
      this.state.phase = 'between'
      vibe('notify')
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        `🏆 第 ${this.state.roundIdx + 1} 戰勝利！\n準備迎戰下一敵人 (${nextIdx + 1}/${this.state.area.rounds.length})`
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, `下一戰 (${nextIdx + 1}/${this.state.area.rounds.length}) ▶`)
    } else {
      // Cleared entire Area!
      this.state.phase = 'done'
      const clearedKey = this.state.questVersion === 2 ? 'v2Cleared' : 'v1Cleared'
      let unlockedName = ''
      if (this.state.areaNum > (st.quests[clearedKey] || 0)) {
        st.quests[clearedKey] = this.state.areaNum
        if (this.state.area.unlockBg) {
          unlockBackground(st, this.state.area.unlockBg)
          unlockedName = BACKGROUNDS[this.state.area.unlockBg].nameZh
        }
        saveState(st)
      }
      vibe('notify')
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        unlockedName
          ? `🎉 ${this.state.area.label} 通關！\n解鎖彩色背景「${unlockedName}」`
          : `🎉 ${this.state.area.label} 全勝通關！`
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '凱旋返回')
    }
  },

  onAction() {
    if (this.state.phase === 'between') {
      vibe('light')
      this.startRound(this.state.roundIdx + 1)
    } else if (this.state.phase === 'done') {
      back()
    }
  },

  onDestroy() {
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    try {
      offKey()
    } catch (_e) {}
    try {
      resetPageBrightTime()
    } catch (_e) {}
  },
})
