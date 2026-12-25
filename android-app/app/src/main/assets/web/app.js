(function () {
  "use strict";
  const D = window.DMC;
  const A = window.AndroidBridge || null;
  const STORAGE_KEY = "digivice_state_v2";
  const $ = (id) => document.getElementById(id);

  let state = null;
  let beh = D.createBehaviorState(1);
  let view = "status"; // status | feed | train | adventure | battle | lights | dex | rebirth
  let statusPage = 0;
  let dexTab = "dex"; // dex | bg | set
  let questVer = 1;
  let areaIdx = 0;
  let bgIdx = 0;
  let lastTapMs = 0;
  let toastText = "輕觸怪獸摸頭 · 雙擊睇狀態";
  let toastTicks = 0;
  let evoAnim = null;
  let evoTimer = null;
  let flushTimer = null;
  let feedTimer = null;
  let trainTimer = null;
  let trainAnimTimer = null;
  let battleTimer = null;
  let tickCount = 0;
  let lastSpeciesId = "";
  let v1Pattern = "LLLHH";
  let v1Choices = "";
  let v1Hits = 0;
  let v1Done = false;
  let v2Pct = 10;
  let v2Dir = 1;
  let v2Running = false;
  let v2Done = false;
  let pvpTab = "share"; // share | scan
  let pvpFriendly = false;
  let pvpInput = "";
  let pvpChallengeSeed = 0;

  const ICE_SP = { yukidarumon: 1, seadramon: 1, whamon: 1, garurumon: 1, cresgarurumon: 1 };
  const VOLT_SP = { elecmon: 1, kabuterimon: 1, blitzgreymon: 1 };
  const DARK_SP = { devimon: 1, skullgreymon: 1, skullmammon: 1, vademon: 1, ebemon: 1, numemon: 1, vegimon: 1 };
  const HOLY_SP = { angemon: 1, omegamon_alters: 1, shinmonzaemon: 1, banchomamemon: 1, mamemon: 1, metalmamemon: 1 };

  function projFor(id, attr) {
    if (ICE_SP[id]) return "../icons/proj_ice.png";
    if (VOLT_SP[id]) return "../icons/proj_volt.png";
    if (DARK_SP[id]) return "../icons/proj_dark.png";
    if (HOLY_SP[id]) return "../icons/proj_holy.png";
    if (attr === "Va") return "../icons/proj_holy.png";
    if (attr === "Da") return "../icons/proj_volt.png";
    if (attr === "Vi") return "../icons/proj_dark.png";
    return "../icons/proj_fire.png";
  }

  function vibe(kind) {
    try {
      if (A && typeof A.vibrate === "function") A.vibrate(kind);
      else if (navigator.vibrate) navigator.vibrate(kind === "double" ? [40, 80, 40] : 25);
    } catch (_) {}
  }

  function getSteps() {
    try {
      if (A && typeof A.getSteps === "function") return Number(A.getSteps()) || 0;
    } catch (_) {}
    return 0;
  }

  function loadState() {
    let raw = "";
    try {
      if (A && typeof A.loadState === "function") raw = A.loadState() || "";
      if (!raw && window.localStorage) raw = localStorage.getItem(STORAGE_KEY) || "";
    } catch (_) {}
    const now = Date.now();
    if (raw) {
      try {
        state = D.hydrateState(JSON.parse(raw), now);
      } catch (_) {
        state = null;
      }
    }
    if (!state) state = D.createInitialState(1, now);
    D.tickTime(state, now, getSteps());
    lastSpeciesId = state.active.speciesId;
    saveState();
  }

  function saveState() {
    const json = JSON.stringify(state);
    try {
      if (A && typeof A.saveState === "function") A.saveState(json);
      if (window.localStorage) localStorage.setItem(STORAGE_KEY, json);
    } catch (_) {}
  }

  function showToast(msg, ticks) {
    toastText = msg;
    toastTicks = ticks || 6;
    $("toastBar").textContent = msg;
  }

  function hearts(val, max) {
    let s = "";
    for (let i = 0; i < (max || 4); i += 1) s += i < val ? "♥" : "♡";
    return s;
  }

  function clearPanelTimers() {
    if (feedTimer) { clearInterval(feedTimer); feedTimer = null; }
    if (trainTimer) { clearInterval(trainTimer); trainTimer = null; }
    if (trainAnimTimer) { clearInterval(trainAnimTimer); trainAnimTimer = null; }
    if (battleTimer) { clearInterval(battleTimer); battleTimer = null; }
    v2Running = false;
  }

  function triggerFlush() {
    if (flushTimer) clearInterval(flushTimer);
    const wave = $("flushWave");
    let step = 0;
    wave.style.opacity = "1";
    flushTimer = setInterval(() => {
      const pct = (step / 7) * 105 - 5;
      wave.style.left = pct + "%";
      step += 1;
      if (step > 8) {
        clearInterval(flushTimer);
        flushTimer = null;
        wave.style.opacity = "0";
      }
    }, 85);
  }

  function triggerEvoFlash(fromId, toId) {
    if (evoTimer) clearInterval(evoTimer);
    evoAnim = { fromId: fromId || toId, toId, step: 0 };
    const flash = $("evoFlash");
    evoTimer = setInterval(() => {
      if (!evoAnim) {
        clearInterval(evoTimer);
        evoTimer = null;
        flash.style.opacity = "0";
        return;
      }
      const s = evoAnim.step;
      evoAnim.step += 1;
      if (s >= 10) {
        clearInterval(evoTimer);
        evoTimer = null;
        evoAnim = null;
        flash.style.opacity = "0";
        D.triggerHappyBehavior(beh, 6);
        renderStage();
        return;
      }
      const alphas = [0.65, 0.25, 0.8, 0.35, 0.85, 0.3, 0.65, 0.2, 0.4, 0.1];
      flash.style.background = s % 2 === 0 ? "#e0f2fe" : "#fde047";
      flash.style.opacity = String(alphas[s] || 0);
      renderStage();
    }, 150);
  }

  function renderStage() {
    const pet = state.active;
    const sp = D.getSpecies(pet.speciesId);
    const now = Date.now();
    const d = new Date(now);
    const timeStr = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    const dpTxt = sp.maxDp > 0 ? "DP" + pet.dp + "/" + sp.maxDp : "EGG";
    $("hudLeft").textContent = timeStr + " · V" + pet.version + " · " + dpTxt;
    $("hudRight").textContent = getSteps() + " 步";

    const bgId = (state.settings && state.settings.selectedBg) || "grasslands";
    $("stageBg").src = "../" + D.resolveBgAsset(bgId, now);
    $("darkOverlay").classList.toggle("on", !!(pet.lightsOff || pet.isSleeping));
    $("frostOverlay").classList.toggle("on", !!pet.isFrozen);

    if (pet.isDead) {
      $("stageName").textContent = "✝ 數位生命已壽終";
    } else {
      $("stageName").textContent = sp.nameZh + " · " + (D.STAGE_NAMES[sp.stage] || "") + (sp.attr && sp.attr !== "None" ? " [" + (D.ATTR_NAMES[sp.attr] || sp.attr) + "]" : "");
    }

    let sprSrc = "../icons/sick.png";
    let tx = beh.x;
    let ty = beh.y;
    if (!pet.isDead) {
      if (evoAnim) {
        tx = 0;
        ty = evoAnim.step >= 6 ? -8 : 0;
        if (evoAnim.step < 2) sprSrc = "../sprites/" + evoAnim.fromId + "_0.png";
        else if (evoAnim.step === 2 || evoAnim.step === 4) sprSrc = "../sprites_sil/" + evoAnim.fromId + ".png";
        else if (evoAnim.step === 3 || evoAnim.step === 5) sprSrc = "../sprites_sil/" + evoAnim.toId + ".png";
        else if (evoAnim.step === 6) sprSrc = "../sprites/" + evoAnim.toId + "_0.png";
        else sprSrc = "../" + D.resolveSpriteSrc(evoAnim.toId, { pose: "happy" });
      } else {
        let pose = "";
        if (!pet.isFrozen) {
          if (beh.mode === "happy") pose = "happy";
          else if (beh.mode === "sleep") pose = "sleep";
        }
        sprSrc = "../" + D.resolveSpriteSrc(pet.speciesId, {
          stage: sp.stage,
          facing: beh.facing,
          frame: pet.isFrozen ? 0 : beh.frame,
          pose,
        });
      }
    }
    const petEl = $("petSprite");
    petEl.src = sprSrc;
    petEl.style.transform = "translate(" + tx + "px, " + ty + "px)";

    const heartEl = $("heartIcon");
    if (!pet.isDead && beh.heartTicks > 0) {
      heartEl.style.display = "block";
      heartEl.style.transform = "translate(calc(-50% + " + (evoAnim ? 0 : beh.x) + "px), " + beh.heartY + "px)";
    } else {
      heartEl.style.display = "none";
    }

    const stIcon = $("stateIcon");
    if (pet.isFrozen) { stIcon.src = "../icons/freeze.png"; stIcon.style.display = "block"; }
    else if (pet.isInjured) { stIcon.src = "../icons/sick.png"; stIcon.style.display = "block"; }
    else if (pet.isSleeping) { stIcon.src = "../icons/zzz.png"; stIcon.style.display = "block"; stIcon.style.top = (beh.frame ? "24px" : "28px"); }
    else { stIcon.style.display = "none"; }

    const alertInfo = D.getAlertInfo(pet, D.canJogress(state));
    const showAlert = !pet.isDead && !!alertInfo.kind && (beh.frame === 0);
    $("alertIcon").style.display = showAlert ? "block" : "none";

    const hasPoop = !pet.isDead && pet.poopCount > 0;
    $("poopIcon").style.display = hasPoop ? "block" : "none";
    $("poopCount").style.display = hasPoop ? "block" : "none";
    $("poopCount").textContent = hasPoop ? "x" + pet.poopCount : "";

    let strip = "";
    if (pet.isDead) {
      strip = pet.deathReason ? "死因：" + pet.deathReason + (pet.traitedEggDrop ? " · ✨特徵蛋" : "") : "輕觸畫面孵化新數碼蛋";
    } else if (D.canJogress(state)) {
      strip = "★ 可單機合體 Alter-S！往關卡頁";
    } else if (pet.isFrozen) {
      strip = "❄️ 冰箱冷凍中 · 壽命與狀態暫停";
    } else if (alertInfo.kind && alertInfo.kind !== "jogress") {
      strip = "🔔 " + alertInfo.label + "  飽" + pet.hunger + "/4 筋" + pet.strength + "/4 誤" + pet.careMistakes;
    } else if (pet.stage === D.STAGE.EGG) {
      const rem = Math.max(0, Math.ceil(((D.STAGE_EVO_MS[0] || 8000) - (pet.stageElapsedMs || 0)) / 1000));
      strip = "Ver." + pet.version + " 數碼蛋孵化倒數 " + rem + "s";
    } else {
      strip = "飽" + pet.hunger + "/4  筋" + pet.strength + "/4  勝率" + D.getWinRatio(pet) + "%  誤" + pet.careMistakes;
    }
    $("stageStrip").textContent = strip;
  }

  function setView(next) {
    clearPanelTimers();
    view = next;
    if (view === "status") renderStatus();
    else if (view === "feed") renderFeed();
    else if (view === "train") renderTrain();
    else if (view === "adventure") renderAdventure();
    else if (view === "pvp") renderPvp();
    else if (view === "lights") renderLights();
    else if (view === "dex") renderDex();
    else if (view === "rebirth") renderRebirth();
  }

  function renderStatus() {
    const pet = state.active;
    const sp = D.getSpecies(pet.speciesId);
    const eff = D.getEffortHearts(pet);
    const wr = D.getWinRatio(pet);
    const off = (state.settings && Number(state.settings.sleepOffsetHours)) || 0;
    const bedH = (((sp.bedHour || 21) + off) % 24 + 24) % 24;
    const wakeH = ((8 + off) % 24 + 24) % 24;
    let body = "";
    if (statusPage === 0) {
      const evoMs = D.STAGE_EVO_MS[sp.stage] || 0;
      const remMs = Math.max(0, evoMs - (pet.stageElapsedMs || 0));
      const evoTxt = evoMs > 0
        ? (remMs < 60000
          ? "孵化餘 " + Math.ceil(remMs / 1000) + " 秒"
          : remMs < 3600000
            ? "進化餘 " + Math.ceil(remMs / 60000) + " 分"
            : "進化餘 " + (remMs / 3600000).toFixed(1) + "h")
        : "最終形態";
      body = `<b>${D.STAGE_NAMES[sp.stage]} · ${D.ATTR_NAMES[sp.attr] || "無"}</b><br/>年齡 ${pet.ageDays} 歲 · 體重 ${pet.weight}G<br/>戰力 ${D.getEffectivePower(pet)} · DP ${pet.dp}/${sp.maxDp}<br/>${evoTxt}${pet.traitedEgg ? " · ✨特徵蛋" : ""}`;
    } else if (statusPage === 1) {
      body = `飽足 ${hearts(pet.hunger)} (${pet.hunger}/4)<br/>筋力 ${hearts(pet.strength)} (${pet.strength}/4)<br/>努力 ${hearts(eff)} (訓練 ${pet.trainCount} 次)<br/>過食 ${pet.overfeedCount || 0} · 蛋白過量 ${pet.proteinOverdose || 0}/7`;
    } else if (statusPage === 2) {
      body = `本階對戰 ${pet.stageBattles} 場 (${pet.stageWins} 勝)<br/>本階勝率 ${wr}% · 總勝 ${pet.totalWins} 場<br/>失誤 M:${pet.careMistakes} · 睡擾 Z:${pet.sleepDisturbances}<br/>睡眠 ${String(bedH).padStart(2, "0")}:00 - ${String(wakeH).padStart(2, "0")}:00${off ? " (" + (off > 0 ? "+" : "") + off + "h)" : ""}`;
    } else {
      const bk = state.backup;
      const bkTxt = bk ? `備份槽：V${bk.version} ${D.getSpecies(bk.speciesId).nameZh} (${D.STAGE_NAMES[bk.stage]})` : "備份槽：空置（可往燈凍備存入）";
      body = `${bkTxt}<br/>冷凍：${pet.isFrozen ? "❄️ 冷凍中" : "正常運作"}<br/>速度：${state.settings.speedMultiplier || 1}x · 步數回DP：${state.settings.stepDpEnabled ? "開" : "關"}<br/>${D.canJogress(state) ? "★ 可單機合體 Alter-S！" : "合體條件：電光暴龍獸 × 偃月加魯魯獸"}`;
    }
    const titlePrefix = sp.nameZh.indexOf("Ver.") === 0 ? "" : "Ver." + pet.version + " ";
    $("panel").innerHTML = `
      <div class="panel-hdr"><span>${titlePrefix}${sp.nameZh} 狀態</span><span>${statusPage + 1}/4</span></div>
      <div class="info-box">${body}</div>
      <div class="tab-row">
        ${[0,1,2,3].map(i => `<button class="tab-btn ${statusPage===i?'active':''}" data-sp="${i}">${["基本","數值","對戰","系統"][i]}</button>`).join("")}
      </div>
      <button class="btn purple sm" id="pinWidgetBtn">📌 將暴龍機小工具加入桌面</button>`;
    $("panel").querySelectorAll("[data-sp]").forEach(el => {
      el.onclick = () => { statusPage = Number(el.dataset.sp); vibe("light"); renderStatus(); };
    });
    $("pinWidgetBtn").onclick = () => {
      if (A && A.requestPinWidget) A.requestPinWidget();
      else showToast("請喺手機桌面長按 → 小工具 → 暴龍機 DMC", 8);
    };
  }

  function renderFeed() {
    const pet = state.active;
    const sp = D.getSpecies(pet.speciesId);
    const bgSrc = "../" + D.resolveBgAsset((state.settings && state.settings.selectedBg) || "grasslands", Date.now());
    $("panel").innerHTML = `
      <div class="panel-hdr"><span>餵食選擇</span><span style="font-size:12px;color:#cbd5e1;">飽${pet.hunger}/4 · 筋${pet.strength}/4 · DP${pet.dp}/${sp.maxDp}</span></div>
      <div class="sub-stage">
        <img class="stage-bg pixel" src="${bgSrc}" alt="" />
        <img id="feedPet" class="pixel" src="../${D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage, pose: pet.isSleeping ? 'sleep' : '' })}" style="position:absolute;width:36%;left:36%;bottom:18%;transition:all 0.14s;" alt="" />
        <img id="feedItem" class="pixel hidden" src="../icons/meat.png" style="position:absolute;width:14%;left:14%;bottom:30%;transition:all 0.15s;" alt="" />
        <img id="feedHeart" class="pixel hidden" src="../icons/heart_on.png" style="position:absolute;width:10%;left:62%;top:16%;transition:all 0.15s;" alt="" />
        <div id="feedMsg" class="stage-strip">過食 ${pet.overfeedCount || 0} · 蛋白過量 ${pet.proteinOverdose || 0}/7</div>
      </div>
      <div class="row">
        <button class="btn amber" id="btnFeedMeat"><img class="pixel" src="../icons/meat.png" style="width:22px;height:22px;" alt="" />肉塊 +飽</button>
        <button class="btn" id="btnFeedProt"><img class="pixel" src="../icons/protein.png" style="width:22px;height:22px;" alt="" />蛋白 +筋</button>
      </div>`;

    const doFeed = (kind) => {
      const res = kind === "meat" ? D.feedMeat(state, Date.now()) : D.feedProtein(state, Date.now());
      saveState();
      vibe(res.ok ? "light" : "strong");
      renderStage();
      $("feedMsg").textContent = res.msg;
      playFeedAnim(kind, !!res.ok);
    };
    $("btnFeedMeat").onclick = () => doFeed("meat");
    $("btnFeedProt").onclick = () => doFeed("protein");
  }

  function playFeedAnim(kind, ok) {
    if (feedTimer) clearInterval(feedTimer);
    const pet = state.active;
    const sp = D.getSpecies(pet.speciesId);
    const pEl = $("feedPet"), iEl = $("feedItem"), hEl = $("feedHeart");
    if (!pEl || !iEl || !hEl) return;
    let s = 0;
    iEl.src = kind === "protein" ? "../icons/protein.png" : "../icons/meat.png";
    feedTimer = setInterval(() => {
      if (!ok) {
        if (s >= 4) { clearInterval(feedTimer); feedTimer = null; pEl.style.left = "36%"; pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage }); return; }
        pEl.style.left = s % 2 === 0 ? "30%" : "42%";
        s += 1; return;
      }
      if (s === 0) {
        iEl.classList.remove("hidden"); hEl.classList.add("hidden");
        iEl.style.left = "14%"; iEl.style.width = "14%";
        pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage, facing: -1, frame: 1 });
      } else if (s === 1) {
        iEl.style.left = "24%"; iEl.style.width = "12%";
        pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage, facing: -1, frame: 0 });
      } else if (s === 2) {
        iEl.style.left = "33%"; iEl.style.width = "9%";
        pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage, facing: -1, frame: 1 });
      } else if (s === 3) {
        iEl.classList.add("hidden"); hEl.classList.remove("hidden"); hEl.style.top = "16%";
        pEl.style.bottom = "26%";
        pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage, pose: "happy" });
      } else if (s === 4) {
        pEl.style.bottom = "20%"; hEl.style.top = "10%";
      } else {
        clearInterval(feedTimer); feedTimer = null;
        hEl.classList.add("hidden"); pEl.style.bottom = "18%";
        pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: sp.stage });
        renderFeed();
      }
      s += 1;
    }, 170);
  }

  function renderTrain() {
    const pet = state.active;
    if (pet.isDead) { setView("rebirth"); return; }
    if (pet.isFrozen || pet.stage === D.STAGE.EGG) {
      $("panel").innerHTML = `<div class="panel-hdr"><span>訓練</span></div><div class="info-box">${pet.isFrozen ? "冷凍中請先解凍" : "孵化後先可訓練！"}</div>`;
      return;
    }
    const ver = pet.version === 2 ? 2 : 1;
    const bgSrc = "../" + D.resolveBgAsset((state.settings && state.settings.selectedBg) || "grasslands", Date.now());
    if (ver === 1) {
      v1Pattern = D.getNextV1TrainPattern(state).pattern;
      v1Choices = ""; v1Hits = 0; v1Done = false;
      $("panel").innerHTML = `
        <div class="panel-hdr"><span>Ver.1 上下段攻擊訓練</span><span id="v1Round">1/5 · 命中 0</span></div>
        <div class="sub-stage">
          <img class="stage-bg pixel" src="${bgSrc}" alt="" />
          <div id="tFlash" class="stage-overlay overlay-flash"></div>
          <img id="tPet" class="pixel" src="../${D.resolveSpriteSrc(pet.speciesId, { stage: pet.stage })}" style="position:absolute;width:36%;left:8%;bottom:18%;transition:all 0.1s;" alt="" />
          <img id="tBag" class="pixel" src="../icons/bag_idle.png" style="position:absolute;width:36%;right:8%;bottom:18%;transition:all 0.1s;" alt="" />
          <img id="tFx" class="pixel hidden" src="../icons/fx_hit.png" style="position:absolute;width:24%;left:38%;bottom:26%;" alt="" />
          <div id="tLog" class="stage-strip">選擇上段／下段擊破沙包！</div>
        </div>
        <div class="row" id="v1Btns">
          <button class="btn amber" id="btnV1H">▲ 上段</button>
          <button class="btn" id="btnV1L">▼ 下段</button>
        </div>
        <button class="btn hidden" id="btnV1Again">再訓練</button>`;
      $("btnV1H").onclick = () => pickV1("H");
      $("btnV1L").onclick = () => pickV1("L");
      $("btnV1Again").onclick = renderTrain;
    } else {
      v2Pct = 10; v2Dir = 1; v2Running = true; v2Done = false;
      $("panel").innerHTML = `
        <div class="panel-hdr"><span>Ver.2 力量計沙包訓練</span><span id="v2PctTxt" style="color:#fde047;">10%</span></div>
        <div class="meter-track"><div class="meter-sweet"></div><div class="meter-fill" id="v2Fill"></div></div>
        <div class="sub-stage">
          <img class="stage-bg pixel" src="${bgSrc}" alt="" />
          <div id="tFlash" class="stage-overlay overlay-flash"></div>
          <img id="tPet" class="pixel" src="../${D.resolveSpriteSrc(pet.speciesId, { stage: pet.stage })}" style="position:absolute;width:36%;left:8%;bottom:18%;transition:all 0.1s;" alt="" />
          <img id="tBag" class="pixel" src="../icons/bag_idle.png" style="position:absolute;width:36%;right:8%;bottom:18%;transition:all 0.1s;" alt="" />
          <img id="tFx" class="pixel hidden" src="../icons/fx_hit.png" style="position:absolute;width:24%;left:38%;bottom:26%;" alt="" />
          <div id="tLog" class="stage-strip">達 88% 以上出拳爆破沙包！</div>
        </div>
        <button class="btn" id="btnV2Punch">出拳擊破！</button>`;
      $("btnV2Punch").onclick = triggerV2Punch;
      trainTimer = setInterval(() => {
        if (!v2Running) return;
        v2Pct += v2Dir * 6;
        if (v2Pct >= 100) { v2Pct = 100; v2Dir = -1; }
        else if (v2Pct <= 6) { v2Pct = 6; v2Dir = 1; }
        const f = $("v2Fill"), t = $("v2PctTxt");
        if (f && t) {
          f.style.width = v2Pct + "%";
          f.style.background = v2Pct >= 88 ? "#4ade80" : v2Pct >= 60 ? "#fbbf24" : "#00e5ff";
          t.textContent = v2Pct + "%";
        }
      }, 55);
    }
  }

  function playBagAnim(hit, burst, high, keepBurst) {
    if (trainAnimTimer) clearInterval(trainAnimTimer);
    const pEl = $("tPet"), bEl = $("tBag"), fxEl = $("tFx"), flEl = $("tFlash");
    if (!pEl || !bEl) return;
    const pet = state.active;
    let s = 0;
    pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: pet.stage, pose: "atk" });
    pEl.style.left = "22%"; pEl.style.bottom = high ? "24%" : "16%";
    trainAnimTimer = setInterval(() => {
      s += 1;
      if (s === 1) {
        if (burst) {
          bEl.src = "../icons/bag_burst.png"; bEl.style.right = "6%";
          fxEl.src = "../icons/fx_clash.png"; fxEl.classList.remove("hidden");
          flEl.style.background = "#ffffff"; flEl.style.opacity = "0.7";
        } else if (hit) {
          bEl.src = "../icons/bag_hit.png"; bEl.style.right = "4%";
          fxEl.src = "../icons/fx_hit.png"; fxEl.classList.remove("hidden");
          flEl.style.background = "#fbbf24"; flEl.style.opacity = "0.3";
        } else {
          fxEl.src = "../icons/fx_guard.png"; fxEl.classList.remove("hidden");
        }
      } else if (s === 2) {
        if (burst) {
          pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: pet.stage, pose: "happy" });
          pEl.style.left = "8%"; pEl.style.bottom = "28%";
          flEl.style.background = "#fde047"; flEl.style.opacity = "0.35";
        } else {
          fxEl.classList.add("hidden"); flEl.style.opacity = "0";
          bEl.src = "../icons/bag_idle.png"; bEl.style.right = "8%";
          pEl.style.left = "8%"; pEl.style.bottom = "18%";
        }
      } else {
        clearInterval(trainAnimTimer); trainAnimTimer = null;
        fxEl.classList.add("hidden"); flEl.style.opacity = "0";
        bEl.src = (keepBurst && burst) ? "../icons/bag_burst.png" : "../icons/bag_idle.png";
        bEl.style.right = "8%"; pEl.style.left = "8%"; pEl.style.bottom = "18%";
        pEl.src = "../" + D.resolveSpriteSrc(pet.speciesId, { stage: pet.stage, pose: burst ? "happy" : "" });
      }
    }, 115);
  }

  function pickV1(ch) {
    if (v1Done) return;
    const idx = v1Choices.length;
    const hit = ch === v1Pattern[idx];
    v1Choices += ch;
    if (hit) v1Hits += 1;
    const done = v1Choices.length >= 5;
    let res = null;
    if (done) { v1Done = true; res = D.finishV1Training(state, v1Choices, Date.now()); saveState(); }
    playBagAnim(hit, done && !!res.success, ch === "H", done && !!res.success);
    renderStage();
    if (!done) {
      vibe(hit ? "light" : "strong");
      $("v1Round").textContent = (v1Choices.length + 1) + "/5 · 命中 " + v1Hits;
      $("tLog").textContent = hit ? "漂亮命中沙包！繼續進攻" : "被擋下！換個高低角度";
    } else {
      vibe(res.success ? "notify" : "strong");
      $("v1Round").textContent = "命中 " + res.hits + "/5 · 努力 " + res.effortHearts + "/4";
      $("tLog").textContent = res.msg;
      $("v1Btns").classList.add("hidden");
      $("btnV1Again").classList.remove("hidden");
    }
  }

  function triggerV2Punch() {
    if (v2Done) { renderTrain(); return; }
    v2Running = false; v2Done = true;
    if (trainTimer) { clearInterval(trainTimer); trainTimer = null; }
    const res = D.finishV2Training(state, v2Pct, Date.now());
    saveState();
    vibe(res.success ? "notify" : "strong");
    playBagAnim(true, !!res.success, res.success, !!res.success);
    $("tLog").textContent = res.msg;
    $("btnV2Punch").textContent = "再訓練";
    renderStage();
  }

  function renderAdventure() {
    const pet = state.active;
    const sp = D.getSpecies(pet.speciesId);
    const areas = D.getQuestAreas(questVer);
    const area = areas[areaIdx];
    const cleared = questVer === 2 ? state.quests.v2Cleared : state.quests.v1Cleared;
    const isCleared = area.area <= cleared;
    const isUnlocked = area.area <= cleared + 1;
    const boss = area.rounds[area.rounds.length - 1];
    const bossSp = D.getSpecies(boss.enemyId);
    const areaBg = area.unlockBg || (questVer === 2 ? "desert" : "grasslands");
    const jogReady = D.canJogress(state);

    $("panel").innerHTML = `
      <div class="tab-row">
        <button class="tab-btn ${questVer===1?'active':''}" id="qV1">V1 (${state.quests.v1Cleared}/8)</button>
        <button class="tab-btn ${questVer===2?'active':''}" id="qV2">V2 (${state.quests.v2Cleared}/8)</button>
        <button class="tab-btn" id="qPvp">⚔️ 對戰QR</button>
      </div>
      <div class="sub-stage">
        <img class="stage-bg pixel" src="../${D.resolveBgAsset(areaBg, Date.now())}" alt="" />
        <img class="pixel" src="../sprites/${boss.enemyId}_l0.png" style="position:absolute;width:36%;left:32%;bottom:18%;" alt="" />
        <div class="stage-name">V${questVer} ${area.label} · ${isCleared ? "✅已通關" : isUnlocked ? "⚔️可挑戰" : "🔒未解鎖"}</div>
        <div class="stage-strip">頭目：${bossSp.nameZh} [${D.ATTR_NAMES[boss.attr]}] 戰力 ${boss.power} · ${area.rounds.length} 連戰</div>
      </div>
      <div class="row">
        <button class="btn slate sm" id="qPrev">◀ 上一關</button>
        <button class="btn slate sm" id="qNext">下一關 ▶</button>
      </div>
      ${jogReady
        ? `<button class="btn amber" id="btnJogress">✨ 單機合體 奧米加獸 Alter-S</button>`
        : `<button class="btn red" id="btnFight">⚔️ 挑戰 ${area.label}（我方戰力 ${D.getEffectivePower(pet)}）</button>`}`;
    $("qV1").onclick = () => { questVer = 1; areaIdx = Math.min(7, state.quests.v1Cleared); renderAdventure(); };
    $("qV2").onclick = () => { questVer = 2; areaIdx = Math.min(7, state.quests.v2Cleared); renderAdventure(); };
    $("qPvp").onclick = () => { vibe("light"); setView("pvp"); };
    $("qPrev").onclick = () => { areaIdx = (areaIdx + 7) % 8; vibe("light"); renderAdventure(); };
    $("qNext").onclick = () => { areaIdx = (areaIdx + 1) % 8; vibe("light"); renderAdventure(); };
    if (jogReady) {
      $("btnJogress").onclick = () => {
        const prev = state.active.speciesId;
        const res = D.triggerJogress(state, Date.now());
        saveState();
        vibe(res.ok ? "notify" : "strong");
        if (res.ok) triggerEvoFlash(prev, state.active.speciesId);
        showToast(res.msg, 10);
        renderStage();
        renderAdventure();
      };
    } else {
      $("btnFight").onclick = () => {
        if (pet.isDead || pet.isFrozen) return showToast("冷凍或壽終中無法出戰");
        if (sp.stage < D.STAGE.CHILD) return showToast("需成長期以上先可出戰！");
        if (pet.isInjured) return showToast("受傷中！請先醫治");
        if (pet.dp < 1) return showToast("DP 不足！（蛋白質/睡覺/步數回復）");
        if (!isUnlocked) return showToast("請先通關 Area " + (area.area - 1));
        startBattle(questVer, area.area, 0);
      };
    }
  }

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[ch]));
  }

  function copyText(text, okMsg) {
    try {
      if (A && typeof A.copyText === "function") {
        A.copyText(text);
        showToast(okMsg || "已複製到剪貼簿！", 6);
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          () => showToast(okMsg || "已複製到剪貼簿！", 6),
          () => showToast("請手動長按複製代碼", 6)
        );
        return;
      }
    } catch (_) {}
    showToast("請手動長按複製代碼", 6);
  }

  function shareText(text) {
    try {
      if (A && typeof A.shareText === "function") {
        A.shareText(text);
        return;
      }
    } catch (_) {}
    copyText(text, "已複製分享內容！");
  }

  function loadImg(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = src;
    });
  }

  async function shareChallengeCardPng(enc) {
    const f = enc.fighter;
    const canvas = document.createElement("canvas");
    canvas.width = 540;
    canvas.height = 700;
    const ctx = canvas.getContext("2d");
    const isV2 = f.ver === 2;
    // Handheld-themed outer frame
    ctx.fillStyle = isV2 ? "#4a6178" : "#8e2d28";
    ctx.fillRect(0, 0, 540, 700);
    ctx.fillStyle = "#0a1222";
    ctx.fillRect(20, 20, 500, 660);
    ctx.strokeStyle = isV2 ? "#93c5fd" : "#fde047";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 500, 660);

    // Header
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("暴龍機 DMC · 對戰戰書", 270, 66);

    // Mini battle stage card
    const bgId = (state.settings && state.settings.selectedBg) || "grasslands";
    const bgImg = await loadImg("../" + D.resolveBgAsset(bgId, Date.now()));
    const spImg = await loadImg("../sprites/" + f.speciesId + "_0.png");
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (bgImg) ctx.drawImage(bgImg, 54, 86, 432, 210);
    else { ctx.fillStyle = "#10203a"; ctx.fillRect(54, 86, 432, 210); }
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(54, 86, 432, 210);
    if (spImg) ctx.drawImage(spImg, 186, 110, 168, 168);
    ctx.restore();

    // Fighter label & stats
    const owner = f.nick ? f.nick + " 的 " : "";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(owner + f.nameZh, 270, 336);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 20px monospace";
    const attrZh = D.ATTR_NAMES[f.attr] || f.attr;
    ctx.fillText(`V${f.ver} · [${attrZh}] · 戰力 ${f.power} · 勝率 ${f.winRate}%`, 270, 370);

    // QR box
    const qrCanvas = document.createElement("canvas");
    if (window.QRMatrix) {
      window.QRMatrix.drawToCanvas(qrCanvas, enc.shareUrl, { size: 224, margin: 2, ec: "M" });
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(148, 392, 244, 244);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, 158, 402, 224, 224);

    // Footer instruction + compact code
    ctx.fillStyle = "#94a3b8";
    ctx.font = "14px sans-serif";
    ctx.fillText("相機掃描 QR 或貼上以下代碼應戰：", 270, 654);
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "11px monospace";
    ctx.fillText(enc.code.slice(0, 62), 270, 674);

    const dataUrl = canvas.toDataURL("image/png");
    const caption = `⚔️ 我用【${owner}${f.nameZh}】(戰力 ${f.power}) 向你下戰書！\n貼上對戰碼或打開連結應戰：\n${enc.shareUrl}\n${enc.code}`;
    try {
      if (A && typeof A.sharePngDataUrl === "function") {
        A.sharePngDataUrl(dataUrl, caption);
        return;
      }
    } catch (_) {}
    // Fallback download in desktop browser preview
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `digivice-pvp-${f.speciesId}.png`;
    link.click();
    showToast("已產生戰書 QR 圖卡！", 6);
  }

  function renderPvp() {
    const pet = state.active;
    const sp = D.getSpecies(pet.speciesId);
    let body = "";

    if (pvpTab === "share") {
      if (!pvpChallengeSeed) pvpChallengeSeed = Math.floor(Math.random() * 900000) + 100000;
      const enc = D.encodeFighterCode(state, { seed: pvpChallengeSeed });
      const nick = (state.settings && state.settings.trainerName) || "";
      if (!enc.ok) {
        body = `<div class="info-box">${escHtml(enc.msg)}</div>`;
      } else {
        const f = enc.fighter;
        body = `
          <div class="row" style="align-items:center;">
            <input class="pvp-input" id="pvpNick" maxlength="12" placeholder="訓練師暱稱（選填）" value="${escHtml(nick)}" />
            <button class="btn slate sm" id="pvpRoll" style="flex:0 0 auto;">🎲 換場次</button>
          </div>
          <div class="pvp-qr-box">
            <canvas id="pvpQrCanvas"></canvas>
            <div style="font-size:10px;color:#334155;font-weight:700;">${escHtml(f.nick ? f.nick + " · " : "")}${escHtml(f.nameZh)} · 戰力 ${f.power}</div>
          </div>
          <div class="pvp-code-pill" id="pvpCodeText">${escHtml(enc.code)}</div>
          <div class="row">
            <button class="btn sm" id="pvpCopy">📋 複製代碼</button>
            <button class="btn amber sm" id="pvpShareTxt">📤 分享戰書</button>
            <button class="btn purple sm" id="pvpShareImg">🖼️ QR圖卡</button>
          </div>`;
      }
    } else {
      const dec = pvpInput.trim() ? D.decodePvpCode(pvpInput) : null;
      let previewHtml = `<div class="info-box" style="font-size:12px;color:#94a3b8;">貼上朋友傳來的 <b>DMC1:</b> 戰書碼（或連結）即可開戰；<br/>亦可以貼上 <b>DMCR:</b> 戰報碼重播對方勝負！</div>`;
      if (dec && !dec.ok) {
        previewHtml = `<div class="info-box" style="border-color:#b91c1c;color:#fca5a5;">⚠️ ${escHtml(dec.msg)}</div>`;
      } else if (dec && dec.ok && dec.type === "challenge") {
        const ch = dec.fighter;
        const myPw = D.getEffectivePower(pet);
        const myHit = sp.stage >= D.STAGE.CHILD ? Math.max(5, Math.min(95, Math.round(
          (myPw * 100) / Math.max(1, myPw + ch.power) +
          ((sp.attr === "Va" && ch.attr === "Vi") || (sp.attr === "Vi" && ch.attr === "Da") || (sp.attr === "Da" && ch.attr === "Va") ? 15
            : (ch.attr === "Va" && sp.attr === "Vi") || (ch.attr === "Vi" && sp.attr === "Da") || (ch.attr === "Da" && sp.attr === "Va") ? -15 : 0)
        ))) : 0;
        previewHtml = `
          <div class="pvp-card">
            <img class="pixel" src="../sprites/${escHtml(ch.speciesId)}_l0.png" alt="" />
            <div class="meta">
              <b>${escHtml(ch.nick ? ch.nick + " 的 " : "")}${escHtml(ch.nameZh)}</b><span class="pvp-badge">V${ch.ver} ${escHtml(D.ATTR_NAMES[ch.attr] || ch.attr)}</span><br/>
              戰力 ${ch.power}${ch.clamped ? " (已校驗)" : ""} · 勝率 ${ch.winRate}%<br/>
              我方戰力 ${myPw} · 預計命中 <b>${myHit}%</b>
            </div>
          </div>
          <div class="pvp-mode-row">
            <button class="pvp-mode-btn ${!pvpFriendly ? "on" : ""}" id="mOfficial">⚔️ 正式 (扣1DP・計勝率)</button>
            <button class="pvp-mode-btn ${pvpFriendly ? "on" : ""}" id="mFriendly">🤝 友誼 (免DP・無傷)</button>
          </div>
          <button class="btn red" id="pvpFightBtn">⚔️ 立即應戰！</button>`;
      } else if (dec && dec.ok && dec.type === "report") {
        const rp = dec.report;
        const winSide = rp.challengerWin
          ? `${rp.challengerNick || rp.challengerName} 獲勝`
          : `${rp.defenderNick || rp.defenderName} 獲勝`;
        previewHtml = `
          <div class="pvp-card">
            <img class="pixel" src="../sprites/${escHtml(rp.challengerId)}_0.png" alt="" />
            <div class="meta" style="text-align:center;">
              <b>${rp.friendly ? "友誼戰報" : "正式戰報"}</b><br/>
              ${escHtml(rp.challengerName)} <b>${rp.challengerHits}-${rp.defenderHits}</b> ${escHtml(rp.defenderName)}<br/>
              <span style="color:#4ade80;">🏆 ${escHtml(winSide)}</span>
            </div>
            <img class="pixel" src="../sprites/${escHtml(rp.defenderId)}_l0.png" alt="" />
          </div>
          <button class="btn purple" id="pvpReplayBtn">▶️ 重播此場對戰動畫</button>`;
      }

      body = `
        <textarea class="pvp-input" id="pvpBox" placeholder="貼上 DMC1:... 戰書碼、連結，或 DMCR:... 戰報碼">${escHtml(pvpInput)}</textarea>
        <div class="row">
          <button class="btn sm" id="pvpPaste">📋 貼上剪貼簿</button>
          <button class="btn slate sm" id="pvpClear">清空</button>
        </div>
        ${previewHtml}`;
    }

    $("panel").innerHTML = `
      <div class="tab-row">
        <button class="tab-btn" id="pvpBackV1">V1 (${state.quests.v1Cleared}/8)</button>
        <button class="tab-btn" id="pvpBackV2">V2 (${state.quests.v2Cleared}/8)</button>
        <button class="tab-btn active">⚔️ 對戰QR</button>
      </div>
      <div class="tab-row">
        <button class="tab-btn ${pvpTab === "share" ? "active" : ""}" id="ptShare">📤 我嘅戰書 QR</button>
        <button class="tab-btn ${pvpTab === "scan" ? "active" : ""}" id="ptScan">📥 挑戰 / 戰報</button>
      </div>
      ${body}`;

    $("pvpBackV1").onclick = () => { questVer = 1; setView("adventure"); };
    $("pvpBackV2").onclick = () => { questVer = 2; setView("adventure"); };
    $("ptShare").onclick = () => { pvpTab = "share"; vibe("light"); renderPvp(); };
    $("ptScan").onclick = () => { pvpTab = "scan"; vibe("light"); renderPvp(); };

    if (pvpTab === "share") {
      const enc = D.encodeFighterCode(state, { seed: pvpChallengeSeed });
      if (enc.ok && window.QRMatrix && $("pvpQrCanvas")) {
        window.QRMatrix.drawToCanvas($("pvpQrCanvas"), enc.shareUrl, { size: 172, margin: 2, ec: "M" });
      }
      if ($("pvpNick")) {
        $("pvpNick").onchange = (e) => {
          state.settings.trainerName = String(e.target.value || "").trim().slice(0, 12);
          saveState();
          renderPvp();
        };
      }
      if ($("pvpRoll")) {
        $("pvpRoll").onclick = () => {
          pvpChallengeSeed = Math.floor(Math.random() * 900000) + 100000;
          vibe("light");
          renderPvp();
        };
      }
      if ($("pvpCopy") && enc.ok) {
        $("pvpCopy").onclick = () => { vibe("light"); copyText(enc.code, "已複製 DMC1 對戰碼！"); };
      }
      if ($("pvpShareTxt") && enc.ok) {
        $("pvpShareTxt").onclick = () => {
          const who = enc.fighter.nick ? enc.fighter.nick + " 的 " : "";
          shareText(`⚔️ 暴龍機 DMC 對戰戰書！\n${who}${enc.fighter.nameZh} [戰力 ${enc.fighter.power}]\n貼上代碼或開連結應戰：\n${enc.shareUrl}\n${enc.code}`);
        };
      }
      if ($("pvpShareImg") && enc.ok) {
        $("pvpShareImg").onclick = () => { vibe("light"); shareChallengeCardPng(enc); };
      }
    } else {
      const box = $("pvpBox");
      box.oninput = () => {
        pvpInput = box.value;
        // Re-render only when a complete valid code appears or box cleared
        const trimmed = pvpInput.trim();
        if (!trimmed || /DMC[1R]:[A-Za-z0-9\-_]+-[0-9a-fA-F]{6}/.test(trimmed)) {
          renderPvp();
        }
      };
      $("pvpPaste").onclick = () => {
        const apply = (txt) => {
          pvpInput = String(txt || "").trim();
          vibe("light");
          renderPvp();
        };
        if (A && typeof A.readClipboard === "function") {
          const t = A.readClipboard();
          if (t) apply(t);
          else showToast("剪貼簿入面冇文字");
        } else if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(apply, () => showToast("請手動貼上代碼"));
        } else {
          showToast("請手動貼上代碼");
        }
      };
      $("pvpClear").onclick = () => { pvpInput = ""; vibe("light"); renderPvp(); };

      const dec = pvpInput.trim() ? D.decodePvpCode(pvpInput) : null;
      if (dec && dec.ok && dec.type === "challenge") {
        $("mOfficial").onclick = () => { pvpFriendly = false; vibe("light"); renderPvp(); };
        $("mFriendly").onclick = () => { pvpFriendly = true; vibe("light"); renderPvp(); };
        $("pvpFightBtn").onclick = () => {
          const res = D.resolvePvpDuel(state, dec.fighter, { friendly: pvpFriendly, nowMs: Date.now() });
          if (!res.ok) { vibe("strong"); showToast(res.msg, 8); return; }
          saveState();
          renderStage();
          playPvpDuelAnim({
            headerLeft: (pvpFriendly ? "🤝 友誼對戰" : "⚔️ 正式對戰"),
            headerRight: `命中 ${res.pHit}%`,
            pId: state.active.speciesId,
            pName: sp.nameZh,
            pAttr: sp.attr,
            eId: dec.fighter.speciesId,
            eName: dec.fighter.nameZh,
            eAttr: dec.fighter.attr,
            win: res.win,
            pHits: res.pHits,
            eHits: res.eHits,
            log: res.log,
            injuredNow: res.injuredNow,
            reportCode: res.reportCode,
            reportShareUrl: res.reportShareUrl,
            isReplay: false,
          });
        };
      } else if (dec && dec.ok && dec.type === "report") {
        $("pvpReplayBtn").onclick = () => {
          const rp = dec.report;
          playPvpDuelAnim({
            headerLeft: rp.friendly ? "📺 友誼戰報重播" : "📺 正式戰報重播",
            headerRight: `戰力 ${rp.challengerPower} vs ${rp.defenderPower}`,
            pId: rp.challengerId,
            pName: rp.challengerName,
            pAttr: rp.challengerAttr,
            eId: rp.defenderId,
            eName: rp.defenderName,
            eAttr: rp.defenderAttr,
            win: rp.challengerWin,
            pHits: rp.challengerHits,
            eHits: rp.defenderHits,
            log: rp.log,
            injuredNow: false,
            reportCode: "",
            isReplay: true,
          });
        };
      }
    }
  }

  function playPvpDuelAnim(d) {
    clearPanelTimers();
    view = "battle";
    const bgSrc = "../" + D.resolveBgAsset((state.settings && state.settings.selectedBg) || "grasslands", Date.now());
    const pProj = projFor(d.pId, d.pAttr), eProj = projFor(d.eId, d.eAttr);

    $("panel").innerHTML = `
      <div class="panel-hdr"><span>${escHtml(d.headerLeft)}</span><span>${escHtml(d.headerRight)}</span></div>
      <div class="battle-bar-row">
        <div class="hit-pills" id="pBars"><div class="hit-pill"></div><div class="hit-pill"></div><div class="hit-pill"></div></div>
        <span style="font-size:11px;color:#fbbf24;font-weight:700;">${escHtml(d.pName)} VS ${escHtml(d.eName)}</span>
        <div class="hit-pills" id="eBars"><div class="hit-pill"></div><div class="hit-pill"></div><div class="hit-pill"></div></div>
      </div>
      <div class="sub-stage">
        <img class="stage-bg pixel" src="${bgSrc}" alt="" />
        <div id="bFlash" class="stage-overlay overlay-flash"></div>
        <img id="bP" class="pixel" src="../sprites/${escHtml(d.pId)}_0.png" style="position:absolute;width:34%;left:6%;bottom:18%;transition:all 0.1s;" alt="" />
        <img id="bE" class="pixel" src="../sprites/${escHtml(d.eId)}_l0.png" style="position:absolute;width:34%;right:6%;bottom:18%;transition:all 0.1s;" alt="" />
        <img id="bPP" class="pixel hidden" src="${pProj}" style="position:absolute;width:13%;left:32%;bottom:32%;" alt="" />
        <img id="bEP" class="pixel hidden" src="${eProj}" style="position:absolute;width:13%;right:32%;bottom:32%;" alt="" />
        <img id="bFx" class="pixel hidden" src="../icons/fx_hit.png" style="position:absolute;width:24%;left:38%;bottom:24%;" alt="" />
        <div id="bLog" class="stage-strip">READY!</div>
      </div>
      <div id="pvpEndArea" class="row"><button class="btn" id="bBtn">略過動畫 ⏭</button></div>`;

    const setBars = (ph, eh) => {
      const pKids = $("pBars")?.children, eKids = $("eBars")?.children;
      if (!pKids || !eKids) return;
      for (let i = 0; i < 3; i += 1) {
        pKids[i].className = "hit-pill" + (i < ph ? " p-on" : "");
        eKids[2 - i].className = "hit-pill" + (i < eh ? " e-on" : "");
      }
    };

    const finish = () => {
      clearPanelTimers();
      setBars(d.pHits, d.eHits);
      const bPP = $("bPP"), bEP = $("bEP"), bFx = $("bFx"), bFl = $("bFlash"), bP = $("bP"), bE = $("bE");
      if (bPP) bPP.classList.add("hidden"); if (bEP) bEP.classList.add("hidden");
      if (bFx) bFx.classList.add("hidden"); if (bFl) bFl.style.opacity = "0";
      if (bP && bE) {
        bP.src = "../" + D.resolveSpriteSrc(d.pId, { pose: d.win ? "happy" : "" });
        bE.src = "../" + D.resolveSpriteSrc(d.eId, { facing: -1, frame: d.win ? 0 : 1 });
        bP.style.bottom = d.win ? "24%" : "12%";
        bE.style.bottom = d.win ? "12%" : "24%";
      }
      const logEl = $("bLog"), endArea = $("pvpEndArea");
      if (d.isReplay) {
        logEl.textContent = (d.win ? `🏆 ${d.pName} 勝` : `🏆 ${d.eName} 勝`) + ` (${d.pHits}-${d.eHits})`;
        endArea.innerHTML = `<button class="btn" id="pvpDoneBtn">返回對戰QR</button>`;
        $("pvpDoneBtn").onclick = () => setView("pvp");
      } else {
        logEl.textContent = d.win
          ? (d.injuredNow ? `🏆 勝利但受傷 (${d.pHits}-${d.eHits})` : `🏆 勝利！(${d.pHits}-${d.eHits})`)
          : (d.injuredNow ? `💔 落敗且受傷 (${d.pHits}-${d.eHits})` : `💔 落敗… (${d.pHits}-${d.eHits})`);
        endArea.innerHTML = `
          <button class="btn amber sm" id="pvpSendRep">📤 回傳戰報碼</button>
          <button class="btn sm" id="pvpDoneBtn">返回</button>`;
        $("pvpSendRep").onclick = () => {
          shareText(`📊 暴龍機 DMC 戰報回傳！\n${d.pName} ${d.pHits}-${d.eHits} ${d.eName}（${d.win ? d.pName + " 勝" : d.eName + " 勝"}）\n貼上 DMCR 碼或開連結重播：\n${d.reportShareUrl}\n${d.reportCode}`);
        };
        $("pvpDoneBtn").onclick = () => setView("pvp");
      }
    };

    $("bBtn").onclick = finish;
    let logIdx = 0, sub = 0;
    battleTimer = setInterval(() => {
      if (logIdx >= d.log.length) { vibe(d.win ? "notify" : "strong"); finish(); return; }
      const step = d.log[logIdx];
      const bP = $("bP"), bE = $("bE"), bPP = $("bPP"), bEP = $("bEP"), bFx = $("bFx"), bFl = $("bFlash"), bLog = $("bLog");
      if (!bP) { clearPanelTimers(); return; }
      if (sub === 0) {
        bFl.style.opacity = "0"; bFx.classList.add("hidden");
        bP.src = "../" + D.resolveSpriteSrc(d.pId, { pose: "atk" }); bP.style.left = "14%";
        bE.src = "../" + D.resolveSpriteSrc(d.eId, { facing: -1, pose: "atk" }); bE.style.right = "14%";
        bPP.classList.remove("hidden"); bEP.classList.remove("hidden");
        bPP.style.left = "32%"; bEP.style.right = "32%";
        bLog.textContent = "第 " + step.turn + " 回合：雙方出招！";
      } else if (sub <= 3) {
        const p = 32 + sub * 11;
        bPP.style.left = p + "%"; bEP.style.right = p + "%";
      } else if (sub === 4) {
        bPP.classList.add("hidden"); bEP.classList.add("hidden");
        setBars(step.pHits, step.eHits);
        bFx.classList.remove("hidden");
        if (step.pLand && step.eLand) {
          bFx.src = "../icons/fx_clash.png"; bFx.style.left = "38%";
          bFl.style.background = "#ffffff"; bFl.style.opacity = "0.55"; vibe("strong");
          bLog.textContent = "⚡ 雙方互擊！(" + step.pHits + "-" + step.eHits + ")";
        } else if (step.pLand) {
          bFx.src = "../icons/fx_hit.png"; bFx.style.left = "62%";
          bFl.style.background = "#fbbf24"; bFl.style.opacity = "0.35"; vibe("light");
          bLog.textContent = `💥 ${d.pName} 命中！(${step.pHits}-${step.eHits})`;
        } else if (step.eLand) {
          bFx.src = "../icons/fx_hit.png"; bFx.style.left = "14%";
          bFl.style.background = "#ef4444"; bFl.style.opacity = "0.4"; vibe("strong");
          bLog.textContent = `💢 ${d.eName} 命中！(${step.pHits}-${step.eHits})`;
        } else {
          bFx.src = "../icons/fx_guard.png"; bFx.style.left = "38%";
          bLog.textContent = "💨 雙方閃避！";
        }
      } else if (sub === 5) {
        bFl.style.opacity = "0"; bFx.classList.add("hidden");
        bP.style.left = "6%"; bE.style.right = "6%";
        bP.src = "../sprites/" + d.pId + "_0.png"; bE.src = "../sprites/" + d.eId + "_l0.png";
      }
      sub += 1;
      if (sub >= 6) { sub = 0; logIdx += 1; }
    }, 125);
  }

  function startBattle(qVer, areaNum, roundIdx) {
    clearPanelTimers();
    view = "battle";
    const area = D.getQuestArea(qVer, areaNum);
    const enemy = area.rounds[roundIdx];
    const res = D.resolveSingleBattle(state, enemy, Date.now());
    saveState();
    renderStage();
    if (!res.ok) { showToast(res.msg); renderAdventure(); return; }

    const pId = state.active.speciesId, pSp = D.getSpecies(pId);
    const eId = enemy.enemyId, eSp = D.getSpecies(eId);
    const bgSrc = "../" + D.resolveBgAsset((state.settings && state.settings.selectedBg) || "grasslands", Date.now());
    const pProj = projFor(pId, pSp.attr), eProj = projFor(eId, enemy.attr);

    $("panel").innerHTML = `
      <div class="panel-hdr"><span>V${qVer} ${area.label} (${roundIdx + 1}/${area.rounds.length})</span><span>命中 ${res.pHit}%</span></div>
      <div class="battle-bar-row">
        <div class="hit-pills" id="pBars"><div class="hit-pill"></div><div class="hit-pill"></div><div class="hit-pill"></div></div>
        <span style="font-size:11px;color:#fbbf24;font-weight:700;">${pSp.nameZh} VS ${eSp.nameZh}</span>
        <div class="hit-pills" id="eBars"><div class="hit-pill"></div><div class="hit-pill"></div><div class="hit-pill"></div></div>
      </div>
      <div class="sub-stage">
        <img class="stage-bg pixel" src="${bgSrc}" alt="" />
        <div id="bFlash" class="stage-overlay overlay-flash"></div>
        <img id="bP" class="pixel" src="../sprites/${pId}_0.png" style="position:absolute;width:34%;left:6%;bottom:18%;transition:all 0.1s;" alt="" />
        <img id="bE" class="pixel" src="../sprites/${eId}_l0.png" style="position:absolute;width:34%;right:6%;bottom:18%;transition:all 0.1s;" alt="" />
        <img id="bPP" class="pixel hidden" src="${pProj}" style="position:absolute;width:13%;left:32%;bottom:32%;" alt="" />
        <img id="bEP" class="pixel hidden" src="${eProj}" style="position:absolute;width:13%;right:32%;bottom:32%;" alt="" />
        <img id="bFx" class="pixel hidden" src="../icons/fx_hit.png" style="position:absolute;width:24%;left:38%;bottom:24%;" alt="" />
        <div id="bLog" class="stage-strip">READY!</div>
      </div>
      <button class="btn" id="bBtn">略過動畫 ⏭</button>`;

    const setBars = (ph, eh) => {
      const pKids = $("pBars")?.children, eKids = $("eBars")?.children;
      if (!pKids || !eKids) return;
      for (let i = 0; i < 3; i += 1) {
        pKids[i].className = "hit-pill" + (i < ph ? " p-on" : "");
        eKids[2 - i].className = "hit-pill" + (i < eh ? " e-on" : "");
      }
    };

    const finish = () => {
      clearPanelTimers();
      setBars(res.pHits, res.eHits);
      const bPP = $("bPP"), bEP = $("bEP"), bFx = $("bFx"), bFl = $("bFlash"), bP = $("bP"), bE = $("bE");
      if (bPP) bPP.classList.add("hidden"); if (bEP) bEP.classList.add("hidden");
      if (bFx) bFx.classList.add("hidden"); if (bFl) bFl.style.opacity = "0";
      if (bP && bE) {
        bP.src = "../" + D.resolveSpriteSrc(pId, { pose: res.win ? "happy" : "" });
        bE.src = "../" + D.resolveSpriteSrc(eId, { facing: -1, frame: res.win ? 0 : 1 });
        bP.style.bottom = res.win ? "24%" : "12%";
        bE.style.bottom = res.win ? "12%" : "24%";
      }
      const btn = $("bBtn"), logEl = $("bLog");
      if (!res.win) {
        logEl.textContent = res.injuredNow ? "💔 落敗且受傷！請醫治" : "💔 落敗… (" + res.pHits + "-" + res.eHits + ")";
        btn.textContent = "返回關卡"; btn.onclick = renderAdventure; return;
      }
      if (res.injuredNow || state.active.isInjured) {
        logEl.textContent = "⚠️ 獲勝但受傷！中止進軍";
        btn.textContent = "返回醫治"; btn.onclick = () => setView("status"); return;
      }
      if (roundIdx + 1 < area.rounds.length) {
        logEl.textContent = "🏆 勝利 (" + res.pHits + "-" + res.eHits + ")！準備下一戰";
        btn.textContent = "下一戰 (" + (roundIdx + 2) + "/" + area.rounds.length + ") ▶";
        btn.onclick = () => startBattle(qVer, areaNum, roundIdx + 1);
      } else {
        const key = qVer === 2 ? "v2Cleared" : "v1Cleared";
        let bgMsg = "";
        if (areaNum > (state.quests[key] || 0)) {
          state.quests[key] = areaNum;
          if (area.unlockBg) { D.unlockBackground(state, area.unlockBg); bgMsg = " · 解鎖「" + D.BACKGROUNDS[area.unlockBg].nameZh + "」"; }
          saveState();
        }
        logEl.textContent = "🎉 " + area.label + " 全勝通關！" + bgMsg;
        btn.textContent = "凱旋返回"; btn.onclick = renderAdventure;
      }
    };

    $("bBtn").onclick = finish;

    let logIdx = 0, sub = 0;
    battleTimer = setInterval(() => {
      if (logIdx >= res.log.length) { vibe(res.win ? "notify" : "strong"); finish(); return; }
      const step = res.log[logIdx];
      const bP = $("bP"), bE = $("bE"), bPP = $("bPP"), bEP = $("bEP"), bFx = $("bFx"), bFl = $("bFlash"), bLog = $("bLog");
      if (!bP) { clearPanelTimers(); return; }
      if (sub === 0) {
        bFl.style.opacity = "0"; bFx.classList.add("hidden");
        bP.src = "../" + D.resolveSpriteSrc(pId, { pose: "atk" }); bP.style.left = "14%";
        bE.src = "../" + D.resolveSpriteSrc(eId, { facing: -1, pose: "atk" }); bE.style.right = "14%";
        bPP.classList.remove("hidden"); bEP.classList.remove("hidden");
        bPP.style.left = "32%"; bEP.style.right = "32%";
        bLog.textContent = "第 " + step.turn + " 回合：雙方蓄力攻擊！";
      } else if (sub <= 3) {
        const p = 32 + sub * 11;
        bPP.style.left = p + "%"; bEP.style.right = p + "%";
      } else if (sub === 4) {
        bPP.classList.add("hidden"); bEP.classList.add("hidden");
        setBars(step.pHits, step.eHits);
        bFx.classList.remove("hidden");
        if (step.pLand && step.eLand) {
          bFx.src = "../icons/fx_clash.png"; bFx.style.left = "38%";
          bFl.style.background = "#ffffff"; bFl.style.opacity = "0.55"; vibe("strong");
          bLog.textContent = "⚡ 雙方互擊！(" + step.pHits + "-" + step.eHits + ")";
        } else if (step.pLand) {
          bFx.src = "../icons/fx_hit.png"; bFx.style.left = "62%";
          bFl.style.background = "#fbbf24"; bFl.style.opacity = "0.35"; vibe("light");
          bLog.textContent = "💥 我方命中！(" + step.pHits + "-" + step.eHits + ")";
        } else if (step.eLand) {
          bFx.src = "../icons/fx_hit.png"; bFx.style.left = "14%";
          bFl.style.background = "#ef4444"; bFl.style.opacity = "0.4"; vibe("strong");
          bLog.textContent = "💢 敵方反擊！(" + step.pHits + "-" + step.eHits + ")";
        } else {
          bFx.src = "../icons/fx_guard.png"; bFx.style.left = "38%";
          bLog.textContent = "💨 雙方閃避！";
        }
      } else if (sub === 5) {
        bFl.style.opacity = "0"; bFx.classList.add("hidden");
        bP.style.left = "6%"; bE.style.right = "6%";
        bP.src = "../sprites/" + pId + "_0.png"; bE.src = "../sprites/" + eId + "_l0.png";
      }
      sub += 1;
      if (sub >= 6) { sub = 0; logIdx += 1; }
    }, 125);
  }

  function renderLights() {
    const pet = state.active;
    const bk = state.backup;
    $("panel").innerHTML = `
      <div class="panel-hdr"><span>燈光 · 冰箱 · 備份</span></div>
      <button class="btn amber" id="lBtn">${pet.lightsOff ? "☀️ 開燈 (目前關燈)" : "🌙 關燈睡覺 (目前開燈)"}</button>
      <button class="btn" id="cBtn">${pet.isFrozen ? "☀️ 解除冰箱冷凍" : "❄️ 放入冰箱冷凍"}</button>
      <div class="info-box">${bk ? "備份槽：V" + bk.version + " " + D.getSpecies(bk.speciesId).nameZh + " (" + D.STAGE_NAMES[bk.stage] + ")" : "備份槽空置（存入後開新數碼蛋）"}</div>
      ${bk
        ? `<button class="btn purple" id="bkSwap">🔄 換出備份</button>`
        : `<div class="row"><button class="btn purple" id="bkV1">備份 + V1 蛋</button><button class="btn teal" id="bkV2">備份 + V2 蛋</button></div>`}`;
    $("lBtn").onclick = () => { const r = D.toggleLights(state, Date.now()); saveState(); vibe("light"); showToast(r.msg); renderStage(); renderLights(); };
    $("cBtn").onclick = () => { const r = D.toggleColdMode(state, Date.now()); saveState(); vibe("notify"); showToast(r.msg); renderStage(); renderLights(); };
    if (bk) {
      $("bkSwap").onclick = () => { const r = D.backupAndSwap(state, 1, Date.now()); saveState(); vibe(r.ok ? "notify" : "strong"); showToast(r.msg); renderStage(); renderLights(); };
    } else {
      $("bkV1").onclick = () => { const r = D.backupAndSwap(state, 1, Date.now()); saveState(); vibe("notify"); showToast(r.msg); renderStage(); renderLights(); };
      $("bkV2").onclick = () => { const r = D.backupAndSwap(state, 2, Date.now()); saveState(); vibe("notify"); showToast(r.msg); renderStage(); renderLights(); };
    }
  }

  function renderDex() {
    const discovered = (state.meta && state.meta.discovered) || [];
    const unlockedBgs = (state.meta && state.meta.unlockedBgs) || ["grasslands", "desert", "office"];
    let body = "";
    if (dexTab === "dex") {
      body = `<div class="dex-grid">${D.DEX_SPECIES.map((id, i) => {
        const sp = D.getSpecies(id);
        const ok = discovered.includes(id);
        return `<div class="dex-cell ${ok ? "" : "locked"}">
          <img class="pixel" src="${ok ? "../sprites/" + id + "_0.png" : "../sprites_sil/" + id + ".png"}" alt="" />
          <div>#${i + 1} ${ok ? sp.nameZh : "???"}</div>
        </div>`;
      }).join("")}</div>`;
    } else if (dexTab === "bg") {
      const id = D.BG_ORDER[bgIdx];
      const bg = D.BACKGROUNDS[id];
      const ok = unlockedBgs.includes(id);
      const act = state.settings.selectedBg === id;
      body = `
        <img class="bg-preview pixel" src="../${D.resolveBgAsset(id, Date.now())}" alt="" />
        <div class="info-box"><b>${bg.nameZh}</b> (${bgIdx + 1}/${D.BG_ORDER.length})<br/>${ok ? (act ? "✅ 目前使用中" : "已解鎖！點擊套用") : "🔒 " + bg.unlockDesc}</div>
        <div class="row">
          <button class="btn slate sm" id="bgPrev">◀</button>
          <button class="btn ${ok ? "green" : "slate"}" id="bgApply">${act ? "使用中" : ok ? "套用此背景" : "未解鎖"}</button>
          <button class="btn slate sm" id="bgNext">▶</button>
        </div>`;
    } else {
      const off = Number(state.settings.sleepOffsetHours) || 0;
      body = `
        <button class="btn" id="sSpd">${state.settings.speedMultiplier === 2 ? "⚡ 育成速度：2x 雙倍速" : "⏱️ 育成速度：1x 官方原速"}</button>
        <button class="btn teal" id="sStep">${state.settings.stepDpEnabled ? "👟 步數回 DP (+2/千步)：開" : "👟 步數回 DP：關"}</button>
        <button class="btn purple" id="sSleep">🌙 作息偏移：${off > 0 ? "+" + off : off}h（點擊調整 -4~+4h）</button>
        <button class="btn green" id="sPin">📌 將暴龍機小工具加入桌面</button>
        <div class="row">
          <button class="btn red sm" id="sNew1">重孵 V1 蛋</button>
          <button class="btn sm" id="sNew2">重孵 V2 蛋</button>
        </div>
        <div class="info-box" style="font-size:11px;color:#94a3b8;">版本：${A && A.getAppVersion ? A.getAppVersion() : "v2.0.16 Web Preview"} · 存檔已與桌面小工具即時同步</div>`;
    }
    $("panel").innerHTML = `
      <div class="tab-row">
        <button class="tab-btn ${dexTab==='dex'?'active':''}" data-dt="dex">圖鑑 ${discovered.length}/35</button>
        <button class="tab-btn ${dexTab==='bg'?'active':''}" data-dt="bg">背景 ${unlockedBgs.length}/${D.BG_ORDER.length}</button>
        <button class="tab-btn ${dexTab==='set'?'active':''}" data-dt="set">設定</button>
      </div>${body}`;
    $("panel").querySelectorAll("[data-dt]").forEach(el => { el.onclick = () => { dexTab = el.dataset.dt; vibe("light"); renderDex(); }; });
    if (dexTab === "bg") {
      $("bgPrev").onclick = () => { bgIdx = (bgIdx + D.BG_ORDER.length - 1) % D.BG_ORDER.length; vibe("light"); renderDex(); };
      $("bgNext").onclick = () => { bgIdx = (bgIdx + 1) % D.BG_ORDER.length; vibe("light"); renderDex(); };
      $("bgApply").onclick = () => {
        const id = D.BG_ORDER[bgIdx];
        if (!unlockedBgs.includes(id)) { vibe("strong"); return; }
        state.settings.selectedBg = id; saveState(); vibe("notify"); showToast("已套用背景：" + D.BACKGROUNDS[id].nameZh); renderStage(); renderDex();
      };
    } else if (dexTab === "set") {
      $("sSpd").onclick = () => { state.settings.speedMultiplier = state.settings.speedMultiplier === 2 ? 1 : 2; saveState(); vibe("light"); renderDex(); };
      $("sStep").onclick = () => { state.settings.stepDpEnabled = !state.settings.stepDpEnabled; saveState(); vibe("light"); renderDex(); };
      $("sSleep").onclick = () => {
        const order = [0, 1, 2, 3, 4, -4, -3, -2, -1];
        const i = order.indexOf(Number(state.settings.sleepOffsetHours) || 0);
        state.settings.sleepOffsetHours = order[(i + 1) % order.length];
        saveState(); vibe("light"); renderDex();
      };
      $("sPin").onclick = () => { if (A && A.requestPinWidget) A.requestPinWidget(); else showToast("請長按桌面 → 小工具 → 暴龍機 DMC", 8); };
      $("sNew1").onclick = () => { D.rebirth(state, 1, Date.now()); saveState(); vibe("notify"); renderStage(); setView("status"); };
      $("sNew2").onclick = () => { D.rebirth(state, 2, Date.now()); saveState(); vibe("notify"); renderStage(); setView("status"); };
    }
  }

  function renderRebirth() {
    const pet = state.active;
    $("panel").innerHTML = `
      <div class="panel-hdr"><span>孵化新數碼蛋</span></div>
      <div class="info-box">${pet.deathReason ? "死因：" + pet.deathReason + "<br/>" : ""}${pet.traitedEggDrop ? "✨ 掉落特徵蛋！新蛋附帶永久戰鬥力加成<br/>" : ""}圖鑑、關卡進度與背景全部保留</div>
      <button class="btn red" id="rb1">🥚 Ver.1 蛋（亞古獸 / 電光暴龍）</button>
      <button class="btn" id="rb2">🥚 Ver.2 蛋（加布獸 / 偃月加魯魯）</button>`;
    $("rb1").onclick = () => { const r = D.rebirth(state, 1, Date.now()); saveState(); vibe("notify"); showToast(r.msg); renderStage(); setView("status"); };
    $("rb2").onclick = () => { const r = D.rebirth(state, 2, Date.now()); saveState(); vibe("notify"); showToast(r.msg); renderStage(); setView("status"); };
  }

  // Bind 8 DMC action icons
  document.querySelectorAll("[data-act]").forEach(btn => {
    btn.onclick = () => {
      const act = btn.dataset.act;
      if (state.active.isDead && act !== "dex") { setView("rebirth"); return; }
      if (act === "clean") {
        const res = D.cleanPoop(state);
        saveState();
        vibe(res.ok ? "light" : "strong");
        if (res.ok && res.cleaned > 0) { triggerFlush(); D.triggerHappyBehavior(beh, 6); }
        showToast(res.msg);
        renderStage();
        return;
      }
      if (act === "heal") {
        const res = D.healPet(state);
        saveState();
        vibe(res.ok ? "notify" : "light");
        if (res.ok && res.cured) D.triggerHappyBehavior(beh, 6);
        showToast(res.msg);
        renderStage();
        return;
      }
      vibe("light");
      setView(act);
    };
  });

  // Tap Digimon = pet happy hop + heart; double tap = Status
  $("petSprite").onclick = () => {
    if (state.active.isDead) { setView("rebirth"); return; }
    const now = Date.now();
    if (now - lastTapMs <= 1400) { lastTapMs = 0; setView("status"); return; }
    lastTapMs = now;
    D.triggerHappyBehavior(beh, 6);
    vibe("light");
    showToast("💕 好開心！再撳一次睇狀態", 4);
    renderStage();
  };

  window.onPvpCodeReceived = (raw) => {
    const code = D.extractPvpCode(raw);
    if (!code) return;
    pvpInput = code;
    pvpTab = "scan";
    setView("pvp");
    showToast("⚔️ 已載入對戰碼！", 6);
  };

  window.onAndroidResume = () => {
    loadState();
    renderStage();
    if (A && typeof A.consumePendingPvpCode === "function") {
      const pending = A.consumePendingPvpCode();
      if (pending) { window.onPvpCodeReceived(pending); return; }
    }
    if (view === "status") renderStatus();
    else if (view === "feed") renderFeed();
    else if (view === "lights") renderLights();
  };

  window.__handleAndroidBack = () => {
    if (view === "pvp") { setView("adventure"); return true; }
    if (view !== "status") { setView("status"); return true; }
    return false;
  };

  // Boot & 500ms behavior/simulation loop
  loadState();
  renderStage();
  let bootCode = "";
  try {
    if (A && typeof A.consumePendingPvpCode === "function") bootCode = A.consumePendingPvpCode() || "";
    if (!bootCode && window.location && window.location.search) {
      bootCode = D.extractPvpCode(window.location.search) || "";
    }
  } catch (_) {}
  if (bootCode && /^DMC[1R]:/.test(bootCode)) {
    pvpInput = bootCode;
    pvpTab = "scan";
    setView("pvp");
  } else {
    setView("status");
  }

  setInterval(() => {
    tickCount += 1;
    let shouldSave = false;
    if (tickCount % 3 === 0) {
      const prev = state.active.speciesId;
      const events = D.tickTime(state, Date.now(), getSteps());
      if (events && events.length > 0) {
        shouldSave = true;
        const ev = events[events.length - 1];
        if (ev.type === "hatch" || ev.type === "evolve") {
          vibe("notify");
          triggerEvoFlash(prev, ev.speciesId);
          showToast((ev.type === "hatch" ? "🥚 孵化！" : "★ 進化！") + D.getSpecies(ev.speciesId).nameZh, 8);
        } else if (ev.type === "call") {
          vibe("notify"); showToast("🔔 " + (ev.reason || "數碼獸呼叫中！"), 9);
        } else if (ev.type === "death") {
          vibe("strong"); showToast("已壽終 · 點擊重生", 9);
        } else if (ev.type === "injured") {
          vibe("strong"); showToast("⚠️ " + (ev.reason || "受傷了！"), 8);
        }
      }
    }
    if (state.active.speciesId !== lastSpeciesId || tickCount % 16 === 0) {
      lastSpeciesId = state.active.speciesId;
      shouldSave = true;
    }
    if (shouldSave) saveState();

    D.stepBehavior(beh, state.active, {
      minX: -54, maxX: 54, walkStep: 12, dashStep: 20, hopMax: 12, avoidSide: "right",
    });

    if (toastTicks > 0) {
      toastTicks -= 1;
      if (toastTicks === 0) $("toastBar").textContent = "輕觸怪獸摸頭 · 雙擊睇狀態";
    }
    renderStage();
  }, 500);
})();
