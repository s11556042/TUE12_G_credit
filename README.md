# 學分大作戰 V2.0

以 Flask + HTML/CSS/JavaScript + Three.js 製作的本機多人輪流制網頁桌遊。V2.0 在保留 V1.0 遊戲規則及 JSON API 的基礎上，加入程序化 3D 校園、24 格立體課程棋盤及四種可選角色模型。

## 環境需求
- Windows 10/11
- Python 3.10 或更新版本
- Chrome / Edge 等現代瀏覽器

## Windows 本機啟動
在專案資料夾開啟 PowerShell：

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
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
