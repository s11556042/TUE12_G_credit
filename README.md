# 學分大作戰 V4.0

以 Flask + HTML/CSS/JavaScript + Three.js 製作的本機多人輪流制網頁桌遊。V4.0 在保留原有遊戲規則、Flask JSON API、程序化 3D 校園及四種角色模型的基礎上，沿用 V3.0 動畫，新增開場鏡頭、落點課程聚焦、回合後全景復位、結算冠軍聚焦，以及光影與畫面品質調整。

## 環境需求
- Windows 10/11
- Python 3.10 或更新版本
- Chrome / Edge 等現代瀏覽器

## Windows 本機啟動
在專案資料夾開啟 PowerShell：

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
py app.py
```

瀏覽器開啟 http://127.0.0.1:5000 。若 PowerShell 不允許啟用腳本，可直接執行 `.venv\Scripts\python.exe -m pip install -r requirements.txt`，再執行 `.venv\Scripts\python.exe app.py`。

## Render 部署
1. 將專案推送至 GitHub。
2. 在 Render 建立 **Web Service** 並連結該 repository。
3. Runtime 選 Python；Build Command：`pip install -r requirements.txt`。
4. Start Command：`gunicorn app:app`。
5. 部署後使用 Render 提供的 HTTPS 網址。

## 原始程式保留
- `original_source/main.py` 為原始 Python 程式碼備份，本階段未修改；目前網頁版仍由 `app.py`、`game.py`、`questions.py` 執行。

## V2.0 3D 場景與角色
- 使用 Three.js 程序化建立明亮校園、中央廣場、圖書館、自然科學實驗室、藝術／音樂教室、體育館、樹木、花圃、長椅、路燈與校園指示牌。
- 24 格課程棋盤以 3D 立體牌塊呈現，保留課程編號與名稱；玩家棋子改為程序化 Q 版學生模型。
- 開局可為每位玩家選擇不同角色：全勤學霸、選課精算師、歐氣賭徒、社團萬事通。角色目前僅有外觀差異，不含技能效果。
- Three.js 使用 jsDelivr CDN 載入；首次開啟需要瀏覽器可連線至 CDN。若 WebGL 初始化失敗，會顯示提示，遊戲 API 與操作介面仍保留。

## 遊戲內容
- 2～3 位玩家，同一裝置輪流操作（pass-and-play）。
- 每人 12 回合；擲骰點數 1–2 / 3–4 / 5–6 分別前進 1 / 2 / 3 格。
- 僅觸發最後停留格；24 格循環。
- 答對 +2 學分、答錯 0 學分。
- 24 門課程依期中報告棋盤編號排列；每門暫置 2 道原創示範題，共 48 題。

## API
- `POST /api/game` 建立遊戲，JSON：`{"players":["玩家1","玩家2"]}`
- `GET /api/game/<game_id>` 取得狀態
- `POST /api/game/<game_id>/roll` 擲骰並移動
- `POST /api/game/<game_id>/answer` 作答，JSON：`{"choice":"A"}`
- `POST /api/game/<game_id>/reset` 重新開始
- `GET /health` 健康檢查

## V2.0 開發者測試紀錄
- 測試結果以本次交付的 `PROGRESS.md` 為準；已執行 Python 編譯、JavaScript 語法檢查、角色選擇／遊戲規則單元測試與 Flask 測試用戶端 API 測試。
- 真實 Chrome/WebGL 畫面、不同顯示卡的效能及 Render 線上部署尚未在此環境實測，不能視為通過。

## 重要限制與待確認
- Three.js 透過 CDN 載入，離線環境無法顯示 3D 場景；需確認是否要改為專案內本地套件。
- 本階段只有靜態 3D 場景與角色模型，沒有加入動畫或鏡頭運鏡（留待第三、四階段）。
- 期中報告 PDF 內含 24 格棋盤與規則，但沒有附上 48 張實際題卡的題目與答案；`questions.py` 因此先放入 48 道原創示範題，不能視為原題卡轉錄。
- 使用者本次提供的原始 Python 原始碼未出現在本次附件或可檢索檔案中；此版本採新模組實作，未覆寫任何原始檔。若需逐函式保留／移植，需補上原始 `.py`。
- 角色特殊能力、道具卡、真人關主、線上跨裝置同步、角色動畫、移動動畫、鏡頭運鏡及特效尚未實作。
- 目前題目依停留課程抽取該科兩題；該科兩題用完後便在該科重置。這與「全 48 題整體一輪不重複」的要求可能不同，需確認優先規則。
- 遊戲狀態目前保存在 Flask 程序記憶體，重啟服務會清空；Render 多實例或重啟持久化需另加資料庫／Redis。


## V3.0 動畫及互動演出
- 四種既有角色模型加入程序化待機動態：輕微呼吸起伏、頭部／身體擺動及手臂微動；角色仍使用既有模型與材質。
- 骰子擲出後會播放介面翻轉動畫；棋子依實際移動步數逐格跳躍，包含弧線位移、落地擠壓回彈及落點光圈。
- 停留課程格會高亮；答題彈窗淡入；答對／答錯結果加入慶祝粒子或失誤回饋。
- Three.js 動畫介面提供 `Campus3D.skillEffect(index, type)` 與 `Campus3D.propCardEffect(index, label)`，作為未來技能／道具卡系統的視覺演出入口。
- 支援 `prefers-reduced-motion`，降低使用者偏好減少動態效果時的動畫。
- 動畫採 requestAnimationFrame 與程序化幾何，不使用付費 AI API 或外部角色模型。

### V3.0 範圍限制
- 本階段未新增角色技能的可用次數、技能觸發時機或技能對分數／步數的實際影響；既有遊戲規則完全不變。技能動畫目前為可呼叫的視覺接口，尚未接入技能操作流程。
- 本階段未新增道具卡牌堆、抽牌、手牌、使用規則或道具效果結算。道具卡動畫接口僅提供視覺演出基礎，沒有在遊戲中假裝道具可使用。
- 技能／道具動畫介面可供後續版本接線；需先確認技能與道具的正式遊戲規則及使用時機。
- 真實 Chrome/WebGL GPU 渲染、跨裝置效能與 Render 部署需在目標環境另行驗收。


## V3.0 測試紀錄
- 已執行 Python 編譯、前端 JavaScript 語法檢查，以及 2 人／3 人完整遊戲規則模擬。
- 已驗證答對仍為 +2 學分、非法答案仍會被拒絕。
- 本次執行環境未安裝 Flask，故未執行 Flask HTTP/API 整合測試；Windows Chrome/WebGL 實機及 Render 部署亦未測試。請以 `pip install -r requirements.txt` 安裝依賴後，在目標環境驗收。


## V4.0 運鏡、光影及品質改善
- 保留正交俯視攝影機，讓 24 格棋盤持續可辨識；開局增加短暫推近再回到全景的鏡頭演出。
- 棋子完成逐格移動後，攝影機平滑聚焦最終停留課程格；作答與結果畫面維持聚焦，按下「繼續」後平滑回到棋盤全景。
- 全部玩家完成 12 回合後，攝影機聚焦領先玩家並播放慶祝粒子效果。
- 調整環境光、補光、方向光與陰影參數；課程落點增加柔和發光提示，校旗加入輕微擺動。
- 調整 WebGL renderer 的像素比上限與陰影設定，兼顧一般桌面瀏覽器畫質及效能；保留 `prefers-reduced-motion` 樣式。
- 沒有更動 Python 遊戲規則、API、題庫、角色能力或道具系統。

## V4.0 測試限制
- 本次已執行 Python 編譯、前端 JavaScript 語法檢查及遊戲規則模擬。
- 執行環境未安裝 Flask，且沒有可用的 Playwright Chromium 瀏覽器，因此未執行 Flask HTTP/API 整合測試或真實瀏覽器 WebGL 視覺驗收。
- Three.js 仍透過 CDN 載入，實際鏡頭、陰影品質及不同顯示卡效能需在 Windows Chrome 實機確認。
