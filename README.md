# Amazfit T-Rex 3 彩屏暴龍機 — Digital Monster COLOR Ver.1 & Ver.2 合體版（v2.0.0）

專為 **Amazfit T-Rex 3 / T-Rex 3 Pro (48mm)** 打造的 **Digital Monster COLOR (DMC) Ver.1 & Ver.2 合體版**（Zepp OS），參考官方 DMC Ver.1 / Ver.2 規則與數值表完全重構：

1. **獨立手錶 App（`watch-app/`，AppID `2039801`）**：
   - **完整 35 隻 DMC Ver.1 & Ver.2 數碼獸**（Ver.1 18 隻 + Ver.2 18 隻，共享超究極體合體 **奧米加獸 Alter-S**）+ Ver.1 / Ver.2 雙數碼蛋。
   - **正統 DMC 育成規則**：失誤 `M`、訓練 `T`、過食 `O`、睡擾 `Z`、蛋白質過量（最高 7 層提高受傷率）、15 場對戰＋`40%/60%/80%` 勝率門檻、究極體 `M <= 1`、特徵蛋（完全體以上陣亡 30% 掉落）。
   - **雙版本專屬訓練**：Ver.1 **5 回合上下段攻擊**（10 輪固定防守節奏，3/5 命中勝）；Ver.2 **力量計擊破沙包**（`>= 88%` 成功，支援按掣與搖錶出拳）。
   - **雙版本 8 大 Quest 關卡（Area 1–7 + Area F）**：還原官方屬性、戰力（15–220）與頭目配置，先取 3 次命中即勝，通關解鎖 **7 款彩色動態舞台背景**。
   - **冰箱冷凍（Cold Mode）＋單機備份槽＋單機合體**：可將主位冷凍存入備份並孵化另一版本數碼蛋，兩者育成至 **電光暴龍獸 × 偃月加魯魯獸** 即可單錶觸發 **奧米加獸 Alter-S** 合體進化！
   - **T-Rex 3 特色輔助（可自由開關）**：步數回復 DP（每 1,000 步 `+2 DP`）、`1x` 原速 / `2x` 雙倍育成速度切換。
2. **互動錶面（`watchface/`，AppID `2039802`）**：
   - AMOLED 純黑慳電底、像素數字時鐘、DP / 電量左右弧形進度條、低功耗 AOD（實測最壞 OPR **2.38%**）、透過 `ShareTypedStorage` 自動同步 V1/V2 精靈、冷凍、合體與 DP 狀態，輕觸中央直達 App！
3. **即時網頁模擬器（`simulator/index.html` / `docs/simulator.html`）**：
   - 毋須手錶即可直接試玩全部 35 隻數碼獸、V1/V2 雙訓練、16 個關卡、冰箱冷凍、單機合體、錶面與 AOD！

---

## 安裝上 Amazfit T-Rex 3 實錶（推薦：免登入 Preview QR Code）

1. 打開手機 **Zepp App** → **個人檔案 → 設定 → 關於** → 連續點擊 **Zepp 圖示 7 次**開啟「開發者模式」。
2. 返回 **個人檔案 → 你的 Amazfit T-Rex 3 → 開發者模式 → 右上角「＋ / 掃描」**。
3. 打開 GitHub Pages 安裝頁 `https://aps19esec2-oss.github.io/trex3-digivice/`（或掃描 `docs/qr/app-install-qr.png` 與 `docs/qr/watchface-install-qr.png`），建議直接用鏡頭對住螢幕掃描。

> 安裝包採用 Zepp 10.8+ 驗證的 **Preview Mode `.zip`**（同時支援 T-Rex 3 及 T-Rex 3 Pro 48mm），完全毋須 `zeus login`。

---

## 實體 4 掣操作說明

| 按掣 | 主畫面 | 狀態 / 餵食 / 關卡 / 圖鑑 | V1 / V2 訓練與對戰 |
| :--- | :--- | :--- | :--- |
| **UP（左上）** | 上一個功能圖示 | 上一頁 / 肉塊 / 上一關 / 上一隻 | V1：**上段攻擊 ▲** / V2：出拳 |
| **DOWN（左下）** | 下一個功能圖示 | 下一頁 / 蛋白質 / 下一關 / 下一隻 | V1：**下段攻擊 ▼** / V2：出拳 |
| **SELECT（右上）** | 確定執行 | 確認操作 / 挑戰 / 合體 / 套用背景 | V2：**出拳擊破**（或直接搖錶） |
| **BACK（右下）** | 退出返回錶面 | 返回上一頁 | 退出目前頁面 |

---

## 常用開發指令

```bash
npm run assets          # 驗證 37x2 精靈與 7 張背景，產生 PNG 並審計 AOD OPR
npm run sync:shared     # 將 shared/ 核心引擎同步至 watch-app/utils/
npm test                # 執行 12 項 DMC Ver.1 & Ver.2 核心單元測試
npm run sim             # 建置獨立 HTML 網頁模擬器
node scripts/build_preview_packages.mjs       # 編譯 Preview Mode .zip
node scripts/generate_install_qr.mjs pages    # 產生 GitHub Pages 免登入 QR
```

---

## 系統規格與進化路線文件

詳細 DMC Ver.1 & Ver.2 進化條件、訓練節奏、16 關卡數值表與背景解鎖條件，請參閱：
- [docs/DESIGN_DMC_V1_V2.md](docs/DESIGN_DMC_V1_V2.md)
- [docs/DESIGN_REBORN_SYSTEM.md](docs/DESIGN_REBORN_SYSTEM.md)
