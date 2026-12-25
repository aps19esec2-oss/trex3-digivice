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
  resolveSpriteSrc,
} from '../utils/engine'
import { getSpecies, ATTR_NAMES } from '../utils/species'
import { getQuestArea, BACKGROUNDS, resolveBgAsset } from '../utils/quests'

const ICE_SPECIES = {
  yukidarumon: true,
  seadramon: true,
  whamon: true,
  garurumon: true,
  cresgarurumon: true,
}
const VOLT_SPECIES = {
  elecmon: true,
  kabuterimon: true,
  blitzgreymon: true,
}
const DARK_SPECIES = {
  devimon: true,
  skullgreymon: true,
  skullmammon: true,
  vademon: true,
  ebemon: true,
  numemon: true,
  vegimon: true,
}
const HOLY_SPECIES = {
  angemon: true,
  omegamon_alters: true,
  shinmonzaemon: true,
  banchomamemon: true,
  mamemon: true,
  metalmamemon: true,
}

function projForSpecies(speciesId, attr) {
  if (ICE_SPECIES[speciesId]) return 'icons/proj_ice.png'
  if (VOLT_SPECIES[speciesId]) return 'icons/proj_volt.png'
  if (DARK_SPECIES[speciesId]) return 'icons/proj_dark.png'
  if (HOLY_SPECIES[speciesId]) return 'icons/proj_holy.png'
  if (attr === 'Va') return 'icons/proj_holy.png'
  if (attr === 'Da') return 'icons/proj_volt.png'
  if (attr === 'Vi') return 'icons/proj_dark.png'
  return 'icons/proj_fire.png'
}

const ARENA_X = 50
const ARENA_Y = 126
const ARENA_W = 380
const ARENA_H = 176
const P_REST_X = 64
const E_REST_X = 288
const SPRITE_Y = 156
const SPRITE_SIZE = 128
const PROJ_Y = 196
const PROJ_SIZE = 48

Page({
  state: {
    questVersion: 1,
    areaNum: 1,
    area: null,
    roundIdx: 0,
    curRes: null,
    playerId: '',
    enemyId: '',
    pProjSrc: 'icons/proj_fire.png',
    eProjSrc: 'icons/proj_dark.png',
    logIdx: 0,
    subTick: 0,
    introTick: 0,
    finishTick: 0,
    phase: 'intro', // 'intro' | 'clash' | 'finish' | 'between' | 'done'
    timerId: null,
    widgets: {},
    pBars: [],
    eBars: [],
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
      setPageBrightTime({ brightTime: 60000 })
    } catch (_e) {}

    const st = getAppState()
    this.state.area = getQuestArea(this.state.questVersion, this.state.areaNum)

    // Base shell frame
    createWidget(widget.IMG, { x: 0, y: 0, w: 480, h: 480, src: 'bg_battle.png' })

    // Header
    this.state.widgets.header = createWidget(widget.TEXT, {
      x: 84,
      y: 34,
      w: 312,
      h: 28,
      color: 0xfde047,
      text_size: 21,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '',
    })

    // Player & Enemy names
    this.state.widgets.pName = createWidget(widget.TEXT, {
      x: 64,
      y: 66,
      w: 168,
      h: 24,
      color: 0x38bdf8,
      text_size: 18,
      align_h: align.LEFT,
      text_style: text_style.ELLIPSIS,
      text: '',
    })
    this.state.widgets.eName = createWidget(widget.TEXT, {
      x: 248,
      y: 66,
      w: 168,
      h: 24,
      color: 0xfb7185,
      text_size: 18,
      align_h: align.RIGHT,
      text_style: text_style.ELLIPSIS,
      text: '',
    })

    // Visual VS label between hit gauges
    createWidget(widget.TEXT, {
      x: 220,
      y: 94,
      w: 40,
      h: 22,
      color: 0xfbbf24,
      text_size: 16,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'VS',
    })

    // 3-hit pill bars (left = player, right = enemy)
    this.state.pBars = []
    this.state.eBars = []
    for (let i = 0; i < 3; i += 1) {
      this.state.pBars.push(
        createWidget(widget.FILL_RECT, {
          x: 66 + i * 48,
          y: 97,
          w: 42,
          h: 14,
          radius: 7,
          color: 0x1e293b,
        })
      )
      this.state.eBars.push(
        createWidget(widget.FILL_RECT, {
          x: 276 + i * 48,
          y: 97,
          w: 42,
          h: 14,
          radius: 7,
          color: 0x1e293b,
        })
      )
    }

    // Arena dark backing + colored DMC background (with day/dusk/night)
    createWidget(widget.FILL_RECT, {
      x: ARENA_X,
      y: ARENA_Y,
      w: ARENA_W,
      h: ARENA_H,
      radius: 16,
      color: 0x0b1220,
    })

    this.state.widgets.stageBg = createWidget(widget.IMG, {
      x: ARENA_X + 4,
      y: ARENA_Y + 4,
      w: ARENA_W - 8,
      h: ARENA_H - 8,
      auto_scale: true,
      src: resolveBgAsset((st.settings && st.settings.selectedBg) || 'grasslands', Date.now()),
    })

    // Subtle ground horizon tint so sprites pop cleanly
    createWidget(widget.FILL_RECT, {
      x: ARENA_X + 4,
      y: ARENA_Y + ARENA_H - 42,
      w: ARENA_W - 8,
      h: 38,
      color: 0x020617,
      alpha: 90,
    })

    // Arena flash overlay for impacts / clash / victory
    this.state.widgets.flashOverlay = createWidget(widget.FILL_RECT, {
      x: ARENA_X + 4,
      y: ARENA_Y + 4,
      w: ARENA_W - 8,
      h: ARENA_H - 8,
      radius: 12,
      color: 0xffffff,
      alpha: 0,
    })
    this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, false)

    // Arena glowing border frame
    this.state.widgets.arenaBorder = createWidget(widget.STROKE_RECT, {
      x: ARENA_X,
      y: ARENA_Y,
      w: ARENA_W,
      h: ARENA_H,
      radius: 16,
      line_width: 4,
      color: 0x38bdf8,
    })

    // Fighter sprites
    this.state.widgets.pSprite = createWidget(widget.IMG, {
      x: P_REST_X,
      y: SPRITE_Y,
      w: SPRITE_SIZE,
      h: SPRITE_SIZE,
      auto_scale: true,
      src: 'sprites/greymon_0.png',
    })
    this.state.widgets.eSprite = createWidget(widget.IMG, {
      x: E_REST_X,
      y: SPRITE_Y,
      w: SPRITE_SIZE,
      h: SPRITE_SIZE,
      auto_scale: true,
      src: 'sprites/devimon_l0.png',
    })

    // Injury icon badge (hidden unless injured)
    this.state.widgets.injIcon = createWidget(widget.IMG, {
      x: 58,
      y: 134,
      w: 36,
      h: 36,
      src: 'icons/sick.png',
    })
    this.state.widgets.injIcon.setProperty(prop.VISIBLE, false)

    // Dual elemental projectiles
    this.state.widgets.pProj = createWidget(widget.IMG, {
      x: 152,
      y: PROJ_Y,
      w: PROJ_SIZE,
      h: PROJ_SIZE,
      src: 'icons/proj_fire.png',
    })
    this.state.widgets.pProj.setProperty(prop.VISIBLE, false)

    this.state.widgets.eProj = createWidget(widget.IMG, {
      x: 280,
      y: PROJ_Y,
      w: PROJ_SIZE,
      h: PROJ_SIZE,
      src: 'icons/proj_dark.png',
    })
    this.state.widgets.eProj.setProperty(prop.VISIBLE, false)

    // Impact / Clash / Dodge FX sprite
    this.state.widgets.fxSprite = createWidget(widget.IMG, {
      x: 192,
      y: 172,
      w: 96,
      h: 96,
      src: 'icons/fx_hit.png',
    })
    this.state.widgets.fxSprite.setProperty(prop.VISIBLE, false)

    // Cut-in banner backing + big retro label (READY! / BATTLE! / MISS! / WIN! / LOSE)
    this.state.widgets.bannerBg = createWidget(widget.FILL_RECT, {
      x: 96,
      y: 186,
      w: 288,
      h: 58,
      radius: 16,
      color: 0x020617,
      alpha: 215,
    })
    this.state.widgets.bannerBg.setProperty(prop.VISIBLE, false)

    this.state.widgets.bannerText = createWidget(widget.TEXT, {
      x: 96,
      y: 186,
      w: 288,
      h: 58,
      color: 0xfde047,
      text_size: 38,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: '',
    })
    this.state.widgets.bannerText.setProperty(prop.VISIBLE, false)

    // Battle status text
    this.state.widgets.statusText = createWidget(widget.TEXT, {
      x: 56,
      y: 312,
      w: 368,
      h: 60,
      color: 0xf8fafc,
      text_size: 19,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text_style: text_style.WRAP,
      text: '對戰準備中...',
    })

    // Action button
    this.state.widgets.actionBtn = createWidget(widget.BUTTON, {
      x: 110,
      y: 382,
      w: 260,
      h: 54,
      radius: 18,
      normal_color: 0x0284c7,
      press_color: 0x38bdf8,
      color: 0xffffff,
      text_size: 21,
      text: '略過動畫 ⏭',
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

  setHitBars(pHits, eHits) {
    for (let i = 0; i < 3; i += 1) {
      this.state.pBars[i].setProperty(prop.COLOR, i < pHits ? 0x4ade80 : 0x1e293b)
      // Fill enemy bars right-to-left for crisp mirrored arcade feel
      const eIdx = 2 - i
      this.state.eBars[eIdx].setProperty(prop.COLOR, i < eHits ? 0xf43f5e : 0x1e293b)
    }
  },

  setBorderColor(color) {
    this.state.widgets.arenaBorder.setProperty(prop.MORE, {
      x: ARENA_X,
      y: ARENA_Y,
      w: ARENA_W,
      h: ARENA_H,
      radius: 16,
      line_width: 4,
      color,
    })
  },

  setFlash(visible, color = 0xffffff, alpha = 120) {
    if (!visible) {
      this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, false)
      return
    }
    this.state.widgets.flashOverlay.setProperty(prop.MORE, {
      x: ARENA_X + 4,
      y: ARENA_Y + 4,
      w: ARENA_W - 8,
      h: ARENA_H - 8,
      radius: 12,
      color,
      alpha,
    })
    this.state.widgets.flashOverlay.setProperty(prop.VISIBLE, true)
  },

  setBanner(visible, text = '', color = 0xfde047) {
    this.state.widgets.bannerBg.setProperty(prop.VISIBLE, visible)
    this.state.widgets.bannerText.setProperty(prop.VISIBLE, visible)
    if (visible) {
      this.state.widgets.bannerText.setProperty(prop.COLOR, color)
      this.state.widgets.bannerText.setProperty(prop.TEXT, text)
    }
  },

  setSprite(which, x, y, frame = 0, visible = true, pose = '') {
    const w = which === 'p' ? this.state.widgets.pSprite : this.state.widgets.eSprite
    const id = which === 'p' ? this.state.playerId : this.state.enemyId
    w.setProperty(prop.VISIBLE, visible)
    if (visible) {
      w.setProperty(prop.MORE, {
        x,
        y,
        w: SPRITE_SIZE,
        h: SPRITE_SIZE,
        auto_scale: true,
        src: resolveSpriteSrc(id, {
          facing: which === 'e' ? -1 : 1,
          frame,
          pose,
        }),
      })
    }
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
    this.state.playerId = pet.speciesId
    this.state.enemyId = enemy.enemyId
    this.state.pProjSrc = projForSpecies(pet.speciesId, pSp.attr)
    this.state.eProjSrc = projForSpecies(enemy.enemyId, enemy.attr)
    this.state.logIdx = 0
    this.state.subTick = 0
    this.state.introTick = 0
    this.state.finishTick = 0
    this.state.phase = 'intro'

    // Refresh stage background for current time phase
    this.state.widgets.stageBg.setProperty(prop.MORE, {
      x: ARENA_X + 4,
      y: ARENA_Y + 4,
      w: ARENA_W - 8,
      h: ARENA_H - 8,
      auto_scale: true,
      src: resolveBgAsset((st.settings && st.settings.selectedBg) || 'grasslands', Date.now()),
    })

    this.state.widgets.header.setProperty(
      prop.TEXT,
      `V${this.state.questVersion} ${this.state.area.label} (${idx + 1}/${this.state.area.rounds.length})`
    )
    this.state.widgets.pName.setProperty(prop.TEXT, `${pSp.nameZh} [${ATTR_NAMES[pSp.attr]}]`)
    this.state.widgets.eName.setProperty(prop.TEXT, `[${ATTR_NAMES[enemy.attr]}] ${eSp.nameZh}`)
    this.setHitBars(0, 0)
    this.setFlash(false)
    this.setBorderColor(0xf59e0b)
    this.state.widgets.injIcon.setProperty(prop.VISIBLE, false)
    this.state.widgets.pProj.setProperty(prop.VISIBLE, false)
    this.state.widgets.eProj.setProperty(prop.VISIBLE, false)
    this.state.widgets.fxSprite.setProperty(prop.VISIBLE, false)

    this.setSprite('p', P_REST_X - 42, SPRITE_Y, 0, true)
    this.setSprite('e', E_REST_X + 42, SPRITE_Y, 0, true)
    this.setBanner(true, 'READY!', 0xfde047)

    this.state.widgets.statusText.setProperty(
      prop.TEXT,
      `戰力 ${res.playerPower} vs ${res.enemyPower} · 命中率 ${res.pHit}%\n先取 3 次命中即勝！`
    )
    this.state.widgets.actionBtn.setProperty(prop.TEXT, '略過動畫 ⏭')

    vibe('light')
    if (this.state.timerId !== null) clearInterval(this.state.timerId)
    this.state.timerId = setInterval(() => this.onAnimTick(), 100)
  },

  onAnimTick() {
    if (this.state.phase === 'intro') {
      this.tickIntro()
    } else if (this.state.phase === 'clash') {
      this.tickClash()
    } else if (this.state.phase === 'finish') {
      this.tickFinish()
    }
  },

  tickIntro() {
    const t = this.state.introTick
    this.state.introTick += 1

    // Smooth slide-in during ticks 0..4
    if (t <= 4) {
      const rem = 4 - t
      const offset = rem * 10
      this.setSprite('p', P_REST_X - offset, SPRITE_Y, t % 2, true)
      this.setSprite('e', E_REST_X + offset, SPRITE_Y, t % 2, true)
      return
    }
    if (t === 5) {
      this.setBorderColor(0xef4444)
      this.setFlash(true, 0xfde047, 80)
      this.setBanner(true, 'BATTLE!', 0xf87171)
      this.setSprite('p', P_REST_X + 8, SPRITE_Y, 1, true, 'atk')
      this.setSprite('e', E_REST_X - 8, SPRITE_Y, 1, true, 'atk')
      vibe('double')
      return
    }
    if (t === 6) {
      this.setFlash(false)
      return
    }
    if (t >= 10) {
      this.setBanner(false)
      this.setBorderColor(0x38bdf8)
      this.setSprite('p', P_REST_X, SPRITE_Y, 0, true)
      this.setSprite('e', E_REST_X, SPRITE_Y, 0, true)
      this.state.phase = 'clash'
      this.state.subTick = 0
    }
  },

  tickClash() {
    const res = this.state.curRes
    if (this.state.logIdx >= res.log.length) {
      this.state.phase = 'finish'
      this.state.finishTick = 0
      return
    }

    const step = res.log[this.state.logIdx]
    const sub = this.state.subTick
    this.state.subTick += 1

    // Sub 0-1: Attack windup & lunge
    if (sub === 0) {
      this.setBanner(false)
      this.setFlash(false)
      this.state.widgets.fxSprite.setProperty(prop.VISIBLE, false)
      this.setSprite('p', P_REST_X + 16, SPRITE_Y, 1, true, 'atk')
      this.setSprite('e', E_REST_X - 16, SPRITE_Y, 1, true, 'atk')
      this.state.widgets.pProj.setProperty(prop.MORE, {
        x: 162, y: PROJ_Y, w: PROJ_SIZE, h: PROJ_SIZE, src: this.state.pProjSrc,
      })
      this.state.widgets.eProj.setProperty(prop.MORE, {
        x: 270, y: PROJ_Y, w: PROJ_SIZE, h: PROJ_SIZE, src: this.state.eProjSrc,
      })
      this.state.widgets.pProj.setProperty(prop.VISIBLE, true)
      this.state.widgets.eProj.setProperty(prop.VISIBLE, true)
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        `第 ${step.turn} 回合：雙方蓄力攻擊！`
      )
      return
    }

    // Sub 1-4: Smooth projectile flight
    if (sub >= 1 && sub <= 4) {
      const f = sub / 4
      const pTargetX = step.pLand && step.eLand ? 216 : step.pLand ? 314 : 210
      const eTargetX = step.pLand && step.eLand ? 216 : step.eLand ? 118 : 222
      const px = Math.round(162 + (pTargetX - 162) * f)
      const ex = Math.round(270 + (eTargetX - 270) * f)

      this.state.widgets.pProj.setProperty(prop.MORE, {
        x: px, y: PROJ_Y, w: PROJ_SIZE, h: PROJ_SIZE, src: this.state.pProjSrc,
      })
      this.state.widgets.eProj.setProperty(prop.MORE, {
        x: ex, y: PROJ_Y, w: PROJ_SIZE, h: PROJ_SIZE, src: this.state.eProjSrc,
      })

      // Hide missed projectile right before impact
      if (sub === 4) {
        if (!step.pLand && step.eLand) this.state.widgets.pProj.setProperty(prop.VISIBLE, false)
        if (!step.eLand && step.pLand) this.state.widgets.eProj.setProperty(prop.VISIBLE, false)
        // Dodging target hops slightly
        if (!step.pLand && !step.eLand) {
          this.setSprite('p', P_REST_X - 6, SPRITE_Y - 18, 0, true)
          this.setSprite('e', E_REST_X + 6, SPRITE_Y - 18, 0, true)
        }
      }
      return
    }

    // Sub 5: Impact Climax!
    if (sub === 5) {
      this.state.widgets.pProj.setProperty(prop.VISIBLE, false)
      this.state.widgets.eProj.setProperty(prop.VISIBLE, false)
      this.setHitBars(step.pHits, step.eHits)

      if (step.pLand && step.eLand) {
        this.state.widgets.fxSprite.setProperty(prop.MORE, {
          x: 192, y: 172, w: 96, h: 96, src: 'icons/fx_clash.png',
        })
        this.state.widgets.fxSprite.setProperty(prop.VISIBLE, true)
        this.setFlash(true, 0xffffff, 130)
        this.setBorderColor(0xfde047)
        this.setSprite('p', P_REST_X - 14, SPRITE_Y, 0, true)
        this.setSprite('e', E_REST_X + 14, SPRITE_Y, 0, true)
        vibe('strong')
        this.state.widgets.statusText.setProperty(
          prop.TEXT,
          `第 ${step.turn} 回合：⚡ 雙方互擊命中！`
        )
      } else if (step.pLand) {
        this.state.widgets.fxSprite.setProperty(prop.MORE, {
          x: 304, y: 172, w: 96, h: 96, src: 'icons/fx_hit.png',
        })
        this.state.widgets.fxSprite.setProperty(prop.VISIBLE, true)
        this.setFlash(true, 0xfbbf24, 95)
        this.setBorderColor(0x4ade80)
        this.setSprite('p', P_REST_X + 14, SPRITE_Y, 1, true, 'atk')
        this.setSprite('e', E_REST_X + 16, SPRITE_Y, 0, false) // Hit-blink!
        vibe(step.pHits >= 3 ? 'double' : 'light')
        this.state.widgets.statusText.setProperty(
          prop.TEXT,
          `第 ${step.turn} 回合：💥 我方命中敵人！ (${step.pHits}-${step.eHits})`
        )
      } else if (step.eLand) {
        this.state.widgets.fxSprite.setProperty(prop.MORE, {
          x: 80, y: 172, w: 96, h: 96, src: 'icons/fx_hit.png',
        })
        this.state.widgets.fxSprite.setProperty(prop.VISIBLE, true)
        this.setFlash(true, 0xef4444, 110)
        this.setBorderColor(0xf43f5e)
        this.setSprite('p', P_REST_X - 16, SPRITE_Y, 0, false) // Hit-blink!
        this.setSprite('e', E_REST_X - 14, SPRITE_Y, 1, true, 'atk')
        vibe('strong')
        this.state.widgets.statusText.setProperty(
          prop.TEXT,
          `第 ${step.turn} 回合：💢 敵方反擊命中！ (${step.pHits}-${step.eHits})`
        )
      } else {
        this.state.widgets.fxSprite.setProperty(prop.MORE, {
          x: 208, y: 188, w: 64, h: 64, src: 'icons/fx_guard.png',
        })
        this.state.widgets.fxSprite.setProperty(prop.VISIBLE, true)
        this.setBanner(true, 'MISS!', 0x94a3b8)
        this.setBorderColor(0x64748b)
        this.state.widgets.statusText.setProperty(
          prop.TEXT,
          `第 ${step.turn} 回合：💨 雙方閃避！`
        )
      }
      return
    }

    // Sub 6: Shake rebound frame
    if (sub === 6) {
      this.setFlash(false)
      if (step.pLand && !step.eLand) {
        this.setSprite('e', E_REST_X + 18, SPRITE_Y, 0, true)
      } else if (step.eLand && !step.pLand) {
        this.setSprite('p', P_REST_X - 18, SPRITE_Y, 0, true)
      }
      return
    }

    // Sub 7-8: Reset pose & brief breath before next turn
    if (sub === 7) {
      this.state.widgets.fxSprite.setProperty(prop.VISIBLE, false)
      this.setBanner(false)
      this.setSprite('p', P_REST_X, SPRITE_Y, 0, true)
      this.setSprite('e', E_REST_X, SPRITE_Y, 0, true)
      this.setBorderColor(0x38bdf8)
      return
    }
    if (sub >= 9) {
      this.state.logIdx += 1
      this.state.subTick = 0
    }
  },

  tickFinish() {
    const res = this.state.curRes
    const t = this.state.finishTick
    this.state.finishTick += 1

    if (t === 0) {
      this.state.widgets.pProj.setProperty(prop.VISIBLE, false)
      this.state.widgets.eProj.setProperty(prop.VISIBLE, false)
      this.state.widgets.fxSprite.setProperty(prop.VISIBLE, false)
      this.setFlash(false)
      this.setHitBars(res.pHits, res.eHits)

      if (res.win) {
        this.setBorderColor(0xfde047)
        this.setBanner(true, 'WIN!', 0x4ade80)
        this.setSprite('e', E_REST_X + 16, SPRITE_Y + 20, 0, true)
        vibe('notify')
      } else {
        this.setBorderColor(0xef4444)
        this.setBanner(true, 'LOSE', 0xf87171)
        this.setSprite('p', P_REST_X - 16, SPRITE_Y + 20, 0, true)
        vibe('strong')
      }
      if (res.injuredNow) {
        this.state.widgets.injIcon.setProperty(prop.VISIBLE, true)
      }
      return
    }

    // Joyful hop for winner during ticks 1..6
    if (t <= 6) {
      const hop = t % 2 === 1 ? -18 : 0
      const f = t % 2
      if (res.win) {
        this.setSprite('p', P_REST_X, SPRITE_Y + hop, f, true, t % 2 === 1 ? 'happy' : '')
        this.setSprite('e', E_REST_X + 16, SPRITE_Y + 20, 0, t % 2 === 0)
      } else {
        this.setSprite('e', E_REST_X, SPRITE_Y + hop, f, true, t % 2 === 1 ? 'happy' : '')
        this.setSprite('p', P_REST_X - 16, SPRITE_Y + 20, 0, true)
      }
      return
    }

    this.concludeRound()
  },

  skipToFinish() {
    const res = this.state.curRes
    if (!res) return
    this.state.logIdx = res.log.length
    this.state.subTick = 0
    this.state.widgets.pProj.setProperty(prop.VISIBLE, false)
    this.state.widgets.eProj.setProperty(prop.VISIBLE, false)
    this.state.widgets.fxSprite.setProperty(prop.VISIBLE, false)
    this.setFlash(false)
    this.setBanner(false)
    this.setHitBars(res.pHits, res.eHits)
    if (res.win) {
      this.setSprite('p', P_REST_X, SPRITE_Y, 1, true, 'happy')
      this.setSprite('e', E_REST_X + 16, SPRITE_Y + 18, 0, true)
      this.setBorderColor(0xfde047)
    } else {
      this.setSprite('p', P_REST_X - 16, SPRITE_Y + 18, 0, true)
      this.setSprite('e', E_REST_X, SPRITE_Y, 1, true, 'happy')
      this.setBorderColor(0xef4444)
    }
    if (res.injuredNow) {
      this.state.widgets.injIcon.setProperty(prop.VISIBLE, true)
    }
    this.concludeRound()
  },

  concludeRound() {
    if (this.state.timerId !== null) {
      clearInterval(this.state.timerId)
      this.state.timerId = null
    }
    const res = this.state.curRes
    const st = getAppState()
    const pet = st.active

    const milestoneNames = (res.newBgUnlocks || [])
      .filter((id) => BACKGROUNDS[id])
      .map((id) => BACKGROUNDS[id].nameZh)
    const milestoneSuffix = milestoneNames.length > 0 ? `\n解鎖背景「${milestoneNames.join('、')}」` : ''

    if (!res.win) {
      this.state.phase = 'done'
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        res.injuredNow
          ? '💔 落敗且受傷！請回主頁醫治'
          : `💔 第 ${this.state.roundIdx + 1} 戰落敗… (${res.pHits}-${res.eHits}) 須由頭再挑戰`
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '返回關卡')
      return
    }

    if (res.injuredNow || pet.isInjured) {
      this.state.phase = 'done'
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        `⚠️ 獲勝但受傷了！中止進軍，請先醫治${milestoneSuffix}`
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '返回醫治')
      return
    }

    const nextIdx = this.state.roundIdx + 1
    if (nextIdx < this.state.area.rounds.length) {
      this.state.phase = 'between'
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        `🏆 第 ${this.state.roundIdx + 1} 戰勝利 (${res.pHits}-${res.eHits})！${milestoneSuffix || `\n準備迎戰下一敵人 (${nextIdx + 1}/${this.state.area.rounds.length})`}`
      )
      this.state.widgets.actionBtn.setProperty(
        prop.TEXT,
        `下一戰 (${nextIdx + 1}/${this.state.area.rounds.length}) ▶`
      )
    } else {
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
      const allUnlocked = [unlockedName, ...milestoneNames].filter(Boolean)
      this.state.widgets.statusText.setProperty(
        prop.TEXT,
        allUnlocked.length > 0
          ? `🎉 ${this.state.area.label} 通關！\n解鎖彩色背景「${allUnlocked.join('、')}」`
          : `🎉 ${this.state.area.label} 全勝通關！`
      )
      this.state.widgets.actionBtn.setProperty(prop.TEXT, '凱旋返回')
    }
  },

  onAction() {
    if (this.state.phase === 'intro' || this.state.phase === 'clash' || this.state.phase === 'finish') {
      vibe('light')
      this.skipToFinish()
    } else if (this.state.phase === 'between') {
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
