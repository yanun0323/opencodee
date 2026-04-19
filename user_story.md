# VSCode Extension v1 User Story

## 文件目的與判讀原則

本文件用來根據 [design/index.html](/Users/Shared/Project/product/opencodee/design/index.html) 目前已出現的畫面、按鈕、註解與文案，整理出 VSCode Extension v1 的使用者流程與 user stories，供後續實作者對齊前端互動。

判讀原則如下：

- 只描述前端可見互動與狀態切換，不定義後端協議、模型供應商、權限實作細節或資料來源。
- 只有在畫面上有明確入口、狀態變化或註解支撐的內容才納入 v1。
- 已出現在畫面上，但註解明示暫不實作、或缺少完整流程定義的內容，列入後續 scope。

## 介面角色與狀態定義

### 介面名詞

- `Task List`：首頁任務列表，顯示近期任務。
- `Task History Popup`：右上 history 彈窗，包含近期任務搜尋與快速切換。
- `Chat Thread`：單一任務的對話頁，顯示使用者訊息、系統回覆與工具列。
- `Composer`：底部輸入區，包含文字輸入、模型、reasoning 與送出。
- `Model Selector`：模型選單。
- `Reasoning Selector`：推理強度選單。
- `Message Actions`：訊息與程式碼區塊上的複製操作。
- `New Chat Action`：右上新增按鈕，作用是回到 `Home State` 並準備發起新對話。

### 主要 UI State

- `Home State`：顯示 `Task List` 與 `Composer`，可用來發起新對話。
- `Thread State`：顯示單一 `Chat Thread` 與其對應的 `Composer`，可用來延續既有對話。
- `Streaming Response State`：系統正在流式回覆的暫時狀態，此時送出按鈕與 `Return` 送出能力不可用。
- `Task History Popup State`：整個 extension 只存在一個 `Task History Popup` 狀態，所有會開啟任務歷史的入口都共用這個狀態。

### 核心資料概念

- `Task`：列表中的單位，至少包含標題與時間資訊，可被搜尋、選取並進入既有對話。
- `Home Draft`：屬於 `Home State` 的 composer 草稿，用來準備新對話。
- `Thread Draft`：屬於特定 `Chat Thread` 的 composer 草稿，用來延續該 thread。

### 草稿規則

- `Home Draft` 與每個 `Thread Draft` 彼此獨立保存，不互相覆蓋。
- 從 `Thread State` 按下 `New Chat Action` 回到 `Home State` 時，畫面上的 composer 會切換為 `Home Draft`。
- 若 `Home Draft` 尚未建立，回到 `Home State` 時 composer 顯示空白。
- 若使用者先前已在 `Home State` 輸入內容，之後回到 `Home State` 時應恢復該 `Home Draft`。
- 使用者重新進入某個 thread 時，composer 應恢復該 thread 先前的 `Thread Draft`。

### 操作結果類型

- `State transition`：在 `Home State` 與 `Thread State` 之間切換，例如點擊既有 task、返回首頁、按下 `New Chat Action`、在 `Home State` 送出後建立新 thread。
- `In-thread action`：在目前對話中操作，不離開當前 thread，例如複製內容、切換模型、切換 reasoning、在 `Thread State` 內繼續送出訊息。

### Popup 規則

- `Task History Popup` 的 popup state 只會有一個。
- 右上 history 按鈕與 `View all` 都共用同一個 `Task History Popup State`。
- 任一入口開啟的都是同一個 `Task History Popup`，不另外建立新的 popup instance 或獨立狀態。

## 本期 v1 User Stories

### US-01 查看近期任務

- `Story ID`：US-01
- `As a` 使用者，`I want` 在 `Task List` 查看近期任務，`So that` 我可以理解有哪些既有工作能回到原本上下文。
- `入口與觸發`：Extension 開啟時進入 `Home State`，畫面直接顯示任務列表與 `Composer`。
- `預期結果`：列表中的每個 `Task` 至少顯示任務標題與相對時間，讓使用者能快速辨識先前工作。

### US-02 從首頁進入既有對話

- `Story ID`：US-02
- `As a` 使用者，`I want` 從 `Task List` 點擊任一 `Task`，`So that` 我可以進入對應的 `Chat Thread` 繼續同一個任務。
- `入口與觸發`：在 `Home State` 點擊任務列表中的任一列。
- `預期結果`：介面切換到 `Thread State`，頁首顯示目前任務標題，對話區載入該任務既有訊息，composer 載入該 task 的 `Thread Draft`。

### US-03 從歷史彈窗進入既有對話

- `Story ID`：US-03
- `As a` 使用者，`I want` 從 `Task History Popup` 選取任一 `Task`，`So that` 我可以不離開目前上下文位置就快速切換到其他對話。
- `入口與觸發`：透過任一可用入口開啟共用的 `Task History Popup`，再點擊其中一筆任務。
- `預期結果`：介面切換到對應的 `Chat Thread`；若目前在 `Home State`，也應直接進入該任務對話，並恢復該 task 的 `Thread Draft`。

### US-04 搜尋近期任務

- `Story ID`：US-04
- `As a` 使用者，`I want` 在 `Task History Popup` 使用搜尋框過濾任務，`So that` 我可以更快找到想回去的工作。
- `入口與觸發`：開啟 `Task History Popup` 後，在搜尋框輸入關鍵字。
- `預期結果`：近期任務清單依輸入條件縮小範圍，只保留符合搜尋條件的 `Task`。
- `不含內容`：本期不定義搜尋排序規則、模糊比對策略或跨頁結果來源。

### US-05 在首頁展開完整任務歷史

- `Story ID`：US-05
- `As a` 使用者，`I want` 點擊 `View all` 查看更多任務入口，`So that` 我可以打開完整的任務歷史視圖來找既有對話。
- `入口與觸發`：在 `Home State` 點擊 `Task List` 底部的 `View all`。
- `預期結果`：系統顯示共用的 `Task History Popup`，讓使用者可以接著搜尋或選取既有 `Task`。

### US-06 從對話頁返回首頁

- `Story ID`：US-06
- `As a` 使用者，`I want` 在 `Chat Thread` 使用左上返回控制，`So that` 我可以回到 `Home State` 查看其他任務或準備發起新對話。
- `入口與觸發`：在 `Thread State` 點擊左上返回按鈕。
- `預期結果`：介面切回 `Home State`，重新顯示近期任務列表，composer 顯示目前的 `Home Draft`；若沒有 `Home Draft` 則顯示空白。

### US-07 在 Home State 輸入新對話草稿

- `Story ID`：US-07
- `As a` 使用者，`I want` 在 `Home State` 的 `Composer` 輸入自然語言 prompt，`So that` 我可以準備發起新的對話。
- `入口與觸發`：在 `Home State` 的底部輸入區輸入文字。
- `預期結果`：輸入區可承載使用者文字內容，內容屬於 `Home Draft`，且之後回到 `Home State` 時可被恢復。
- `不含內容`：本期不展開 `/ for commands` 與 `$ for skills` 的具體互動。

### US-08 在 Home State 送出訊息以建立新對話

- `Story ID`：US-08
- `As a` 使用者，`I want` 在 `Home State` 送出 prompt，`So that` 我可以建立新的 `Chat Thread`。
- `入口與觸發`：在 `Home State` 的 `Composer` 輸入內容後，點擊送出按鈕或在 composer focus 狀態下按 `Return`。
- `預期結果`：系統建立新的 `Chat Thread`，介面切換到該 thread 的 `Thread State`，新送出的內容成為該 thread 的第一則使用者訊息。
- `不含內容`：本期不定義 thread 命名規則與建立後的自動摘要策略。

### US-09 使用鍵盤送出與換行

- `Story ID`：US-09
- `As a` 使用者，`I want` 在 `Composer` focus 時使用鍵盤控制送出與換行，`So that` 我可以更有效率地編寫訊息。
- `入口與觸發`：composer 取得 focus 後按下 `Return` 或 `Shift+Return`。
- `預期結果`：`Return` 會送出當前訊息；`Shift+Return` 會在 composer 內插入換行，不觸發送出。

### US-10 切換模型

- `Story ID`：US-10
- `As a` 使用者，`I want` 在送出前切換模型，`So that` 我可以依任務性質選擇合適的執行模式。
- `入口與觸發`：點擊 `Model Selector`。
- `預期結果`：畫面展開模型清單，使用者可看到目前選中的模型，並能改選其他模型作為後續送出的設定。

### US-11 切換 reasoning effort

- `Story ID`：US-11
- `As a` 使用者，`I want` 在送出前切換 reasoning effort，`So that` 我可以調整回應時的推理強度。
- `入口與觸發`：點擊 `Reasoning Selector`。
- `預期結果`：畫面展開 reasoning 清單，使用者可看到目前選中的強度，並能改選其他強度作為後續送出的設定。

### US-12 在 Thread State 繼續對話

- `Story ID`：US-12
- `As a` 使用者，`I want` 在 `Thread State` 的 `Composer` 送出訊息，`So that` 我可以延續目前的對話。
- `入口與觸發`：在 `Thread State` 的 `Composer` 輸入內容後，點擊送出按鈕或在 composer focus 狀態下按 `Return`。
- `預期結果`：新訊息會附加到目前 `Chat Thread`，不建立新的 thread；該 thread 的 `Thread Draft` 會依當前編輯內容保存與恢復。

### US-13 回覆中暫時禁止再次送出

- `Story ID`：US-13
- `As a` 使用者，`I want` 在系統回覆期間避免重複送出，`So that` 我不會在同一時間對同一個 composer 連續發送多筆訊息。
- `入口與觸發`：使用者送出訊息後，系統進入 `Streaming Response State`。
- `預期結果`：在流式回覆尚未結束前，送出按鈕不可用，`Return` 也不可觸發送出；待系統回覆完成後，送出能力恢復。
- `不含內容`：本期不定義停止回覆、取消生成或錯誤重試規則。

### US-14 按下新增按鈕回到新對話準備態

- `Story ID`：US-14
- `As a` 使用者，`I want` 按下新增按鈕回到 `Home State`，`So that` 我可以開始準備另一個新對話，而不覆蓋目前 thread 的草稿。
- `入口與觸發`：在任一畫面點擊右上 `New Chat Action`。
- `預期結果`：介面切換或維持在 `Home State`，composer 顯示 `Home Draft`；若尚未建立 `Home Draft` 則顯示空白；既有 thread 的 `Thread Draft` 不會被覆蓋。

### US-15 複製一般回覆內容

- `Story ID`：US-15
- `As a` 使用者，`I want` 複製一般回覆內容，`So that` 我可以把回答貼到其他地方使用。
- `入口與觸發`：在一般訊息區塊上使用 `Message Actions` 的 `Copy`。
- `預期結果`：對應的回覆文字會被複製到剪貼簿。

### US-16 複製程式碼區塊

- `Story ID`：US-16
- `As a` 使用者，`I want` 單獨複製程式碼區塊，`So that` 我可以直接貼到編輯器或終端使用。
- `入口與觸發`：在程式碼區塊標頭使用 `Copy code`。
- `預期結果`：只複製該程式碼區塊內容，不混入周邊說明文字。

## 後續 Scope / 暫不納入 v1

- `Settings`：HTML 註解已明示 v1 不實作，先不整理成 user story。
- `/ for commands`：placeholder 有提到指令入口，但沒有對應 UI 結果與流程定義，先不納入 v1。
- `$ for skills`：placeholder 有提到 skills 入口，但沒有對應 UI 結果與流程定義，先不納入 v1。

## 重要假設

- 這份文件的目標是幫工程師釐清前端互動與狀態，不是定義後端協議。
- 目前只根據 `design/index.html` 真實存在的內容推導，不把 IDE 中未落盤的 `design/design.html` 當作需求來源。
- 英文 tooltip、placeholder 與選單名稱只作為互動線索，不代表底層能力已定案。
- `Task History Popup` 與 `Task List` 顯示的都是同一類 `Task`，差異只在入口位置與使用情境。
- `Task History Popup` 只有一個共用 state，所有相關入口都操作同一個 popup。
- `Home State` 與每個 `Thread State` 都各自擁有獨立 draft，切換 state 時不互相覆蓋。
- `New Chat Action` 的產品意圖不是立即建立空白 thread，而是帶使用者回到可發起新對話的 `Home State`。
- 流式回覆期間只鎖送出能力，不延伸定義模型選單、reasoning 選單或其他 UI 是否同步鎖定。
