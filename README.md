# 學分大作戰 V1.0

以 Flask + HTML/CSS/JavaScript 製作的本機多人輪流制網頁桌遊。V1.0 聚焦完整可玩的 2D 介面與原始 24 格、擲骰、答題、計分規則；尚未進入 Three.js 3D 場景階段。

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

## 開發者測試紀錄
- 已通過 Python 語法編譯、JavaScript 語法檢查、題庫數量檢查、遊戲規則函式模擬及得分規則測試。
- Flask HTTP/API 與 Chrome 瀏覽器測試尚未執行：建置環境無法連外安裝 Flask。請依上方步驟安裝後再實際啟動驗收。

## 重要限制與待確認
- 期中報告 PDF 內含 24 格棋盤與規則，但沒有附上 48 張實際題卡的題目與答案；`questions.py` 因此先放入 48 道原創示範題，不能視為原題卡轉錄。
- 使用者本次提供的原始 Python 原始碼未出現在本次附件或可檢索檔案中；此版本採新模組實作，未覆寫任何原始檔。若需逐函式保留／移植，需補上原始 `.py`。
- V1.0 尚未加入角色特殊能力、道具卡、真人關主、線上跨裝置同步、Three.js 3D 場景及角色動畫。
- 目前題目依停留課程抽取該科兩題；該科兩題用完後便在該科重置。這與「全 48 題整體一輪不重複」的要求可能不同，需確認優先規則。
- 遊戲狀態目前保存在 Flask 程序記憶體，重啟服務會清空；Render 多實例或重啟持久化需另加資料庫／Redis。
