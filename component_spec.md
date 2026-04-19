# VSCode Extension v1 Component Specification

## 文件目的與判讀原則

本文件根據 [user_story.md](/Users/Shared/Project/product/opencodee/user_story.md) 與 [design/index.html](/Users/Shared/Project/product/opencodee/design/index.html) 中目前已落盤的畫面結構、文案、註解與可見互動，整理 VSCode Extension v1 的 UI 元件功能規格，供前端拆件、互動實作與驗收對齊使用。

判讀原則如下：

- 以 `design/index.html` 的實際畫面結構為主軸，不延伸到未保存的設計稿或口頭假設。
- 以「區塊 + 子元件」方式整理，讓實作者可以直接對應畫面區域與拆件責任。
- 只定義前端可見行為、狀態切換與元件關係，不定義後端協議、資料來源、模型供應商實作或權限系統細節。
- 畫面上可見但尚未有完整流程定義的元件，仍會列入文件，但會明確標示 scope，避免誤當成 v1 已定案功能。
- 文件中的 `Component Name`、`State`、`Scope Tag` 等關鍵欄位保留固定英文名詞，以利後續文件與實作對齊。

## 全域狀態與共用互動規則

### 介面狀態

- `Home State`：顯示首頁任務列表與共用 `Composer`，用來查看近期任務或準備發起新對話。
- `Thread State`：顯示單一 `Chat Thread` 與對應 `Composer`，用來延續既有對話。
- `Streaming Response State`：系統正在輸出 assistant 回覆的期間狀態；此時使用者不可再次送出訊息。
- `Task History Popup State`：整個 extension 共用一個任務歷史 popup 狀態，所有 history 入口都操作同一個 popup instance。

### Draft 規則

- `Home Draft` 與每個 thread 專屬的 `Thread Draft` 必須獨立保存。
- 從 `Home State` 進入 thread 時，畫面需切換到該 thread 的 `Thread Draft`。
- 從 `Thread State` 返回 `Home State` 時，畫面需恢復 `Home Draft`；若尚未建立，顯示空白 composer。
- 按下 `New Chat Action` 的產品意圖是回到 `Home State` 並顯示 `Home Draft`，不是立即建立空白 thread。

### Popup 規則

- 右上 `History` 按鈕與首頁 `View all` 都共用同一個 `Task History Popup`。
- 任一入口打開 popup 後，顯示的都是同一組近期任務資料概念 `Task`。
- 從 popup 點選任一 `Task` 後，介面切換到對應的 `Thread State`。

### 送出與鍵盤規則

- `Return`：在 composer focus 狀態下送出訊息。
- `Shift+Return`：在 composer 內插入換行，不觸發送出。
- `Streaming Response State` 期間，送出按鈕不可用，`Return` 也不可送出。
- 在 `Home State` 送出訊息時，系統建立新 thread，並切換到該 thread 的 `Thread State`。
- 在 `Thread State` 送出訊息時，新訊息附加到目前 thread，不建立新 thread。

### Scope Tag 定義

- `v1 required`：已由 `user_story.md` 明確支撐，屬於 v1 必要實作範圍。
- `visible but unspecified`：畫面上可見，但目前只有入口或意圖，尚未具備完整流程定義。
- `out of scope for v1`：畫面上可見，且註解或 user story 已明示本期不實作。

## 元件列表

| 元件名稱 | 所在區塊 | 功能簡介 | Scope Tag |
| --- | --- | --- | --- |
| `Header Container` | App Shell / Header | 承載頁首標題、導覽與全域操作入口。 | `v1 required` |
| `Home Title Area` | App Shell / Header | 在首頁顯示 `Tasks` 標題，標示目前位於任務列表。 | `v1 required` |
| `Thread Header Area` | App Shell / Header | 在對話頁顯示返回入口與目前 task 標題。 | `v1 required` |
| `Back To Home Button` | App Shell / Header | 讓使用者從 thread 返回 `Home State`。 | `v1 required` |
| `Current Task Title` | App Shell / Header | 顯示目前 thread 對應的任務標題。 | `v1 required` |
| `History Button` | App Shell / Header | 開啟共用的 `Task History Popup`。 | `v1 required` |
| `Settings Button` | App Shell / Header | 保留未來設定入口位置。 | `out of scope for v1` |
| `New Chat Button` | App Shell / Header | 回到首頁並準備新對話。 | `v1 required` |
| `Task List` | Home Content | 顯示近期任務與進入既有對話的入口集合。 | `v1 required` |
| `Task Row` | Home Content | 顯示單一 task 的標題與時間，並可進入對話。 | `v1 required` |
| `Relative Time Display` | Home Content | 顯示 task 的相對時間資訊。 | `v1 required` |
| `View All Entry` | Home Content | 從首頁開啟完整任務歷史 popup。 | `v1 required` |
| `Task History Popup` | Task History Popup | 承載近期任務搜尋與快速切換流程。 | `v1 required` |
| `Search Input` | Task History Popup | 讓使用者輸入關鍵字過濾近期任務。 | `v1 required` |
| `Search Result List` | Task History Popup | 顯示 popup 內的任務搜尋結果清單。 | `v1 required` |
| `Popup Task Row` | Task History Popup | 在 popup 中提供單一 task 的切換入口。 | `v1 required` |
| `Chat Thread` | Thread Content | 顯示單一任務下的完整對話內容。 | `v1 required` |
| `User Message Bubble` | Thread Content | 呈現使用者已送出的訊息。 | `v1 required` |
| `Assistant Response Bubble` | Thread Content | 呈現 assistant 的回覆內容。 | `v1 required` |
| `Bubble Toolbar` | Thread Content | 提供訊息層級的複製與時間顯示。 | `v1 required` |
| `Message Copy Action` | Thread Content | 複製一般訊息內容到剪貼簿。 | `v1 required` |
| `Code Block` | Thread Content | 呈現 assistant 回覆中的程式碼區塊。 | `v1 required` |
| `Code Block Header` | Thread Content | 顯示程式語言並提供程式碼區塊操作入口。 | `v1 required` |
| `Code Copy Action` | Thread Content | 單獨複製指定程式碼區塊內容。 | `v1 required` |
| `Composer` | Composer | 承載輸入、送出前設定與送出操作。 | `v1 required` |
| `Editable Input` | Composer | 讓使用者輸入 prompt，並綁定對應 draft。 | `v1 required` |
| `Placeholder Hint` | Composer | 在空白輸入區提示可用輸入形式與未來入口。 | `visible but unspecified` |
| `Add Files Entry` | Composer | 保留未來加入檔案與附加資源的入口。 | `visible but unspecified` |
| `Model Selector` | Composer | 讓使用者選擇後續送出所用模型。 | `v1 required` |
| `Model Dropdown` | Composer | 顯示可選模型清單與目前選中項目。 | `v1 required` |
| `Reasoning Selector` | Composer | 讓使用者調整 reasoning effort。 | `v1 required` |
| `Reasoning Dropdown` | Composer | 顯示可選 reasoning 強度清單。 | `v1 required` |
| `Send Button` | Composer | 送出目前 composer 內容。 | `v1 required` |
| `Permission Mode Control` | Footer Status | 保留未來調整權限模式的入口。 | `visible but unspecified` |
| `Usage Indicator` | Footer Status | 顯示用量或資源狀態的占位資訊。 | `visible but unspecified` |

## 元件規格

### A. App Shell / Header

#### A-01 Header Container

- `Component Name`：Header Container
- `Parent Section`：App Shell / Header
- `Primary Purpose`：承載頁首導覽、頁面標題與全域快速操作入口。
- `Visible Elements`：Home 標題區、Thread Header 區、右上工具列。
- `User Actions`：無直接操作；由內部子元件承接操作。
- `Behavior`：依目前狀態切換顯示 `Tasks` 標題或 thread 標題區，不同子區塊不可同時作為主視圖。
- `State Dependencies`：`Home State`、`Thread State`
- `Story Mapping`：US-02、US-06、US-14
- `Scope Tag`：`v1 required`

#### A-02 Home Title Area

- `Component Name`：Home Title Area
- `Parent Section`：Header Container
- `Primary Purpose`：在 `Home State` 清楚標示目前位於近期任務首頁。
- `Visible Elements`：`Tasks` 標題文字。
- `User Actions`：無。
- `Behavior`：只在 `Home State` 顯示；切到 `Thread State` 後隱藏。
- `State Dependencies`：`Home State`
- `Story Mapping`：US-01、US-07、US-08
- `Scope Tag`：`v1 required`

#### A-03 Thread Header Area

- `Component Name`：Thread Header Area
- `Parent Section`：Header Container
- `Primary Purpose`：在 `Thread State` 提供返回首頁入口與目前任務辨識資訊。
- `Visible Elements`：返回按鈕、當前 task 標題。
- `User Actions`：點擊返回首頁按鈕。
- `Behavior`：只在 `Thread State` 顯示；不顯示時由 `Home Title Area` 取代。
- `State Dependencies`：`Thread State`
- `Story Mapping`：US-02、US-06
- `Scope Tag`：`v1 required`

#### A-04 Back To Home Button

- `Component Name`：Back To Home Button
- `Parent Section`：Thread Header Area
- `Primary Purpose`：讓使用者從當前 thread 返回首頁。
- `Visible Elements`：左箭頭圖示按鈕。
- `User Actions`：點擊。
- `Behavior`：觸發 `Thread State` -> `Home State` 的 state transition；返回後顯示 `Task List` 與 `Home Draft`。
- `State Dependencies`：`Thread State`、`Home Draft`
- `Story Mapping`：US-06
- `Scope Tag`：`v1 required`

#### A-05 Current Task Title

- `Component Name`：Current Task Title
- `Parent Section`：Thread Header Area
- `Primary Purpose`：顯示目前 thread 所對應的 task 標題，協助使用者確認上下文。
- `Visible Elements`：單行 task title 文字。
- `User Actions`：無。
- `Behavior`：進入 thread 後顯示對應 task 標題；若標題過長，仍以單一標題欄位承載，不在本文件定義截斷策略以外的行為。
- `State Dependencies`：`Thread State`
- `Story Mapping`：US-02、US-03
- `Scope Tag`：`v1 required`

#### A-06 History Button

- `Component Name`：History Button
- `Parent Section`：Header Toolbar
- `Primary Purpose`：開啟共用的 `Task History Popup`。
- `Visible Elements`：history icon、tooltip `Task history`。
- `User Actions`：點擊。
- `Behavior`：切換 `Task History Popup State`；開啟後顯示搜尋框與近期任務清單。
- `State Dependencies`：`Task History Popup State`
- `Story Mapping`：US-03、US-04、US-05
- `Scope Tag`：`v1 required`

#### A-07 Settings Button

- `Component Name`：Settings Button
- `Parent Section`：Header Toolbar
- `Primary Purpose`：保留未來設定入口位置。
- `Visible Elements`：gear icon、tooltip `Settings`。
- `User Actions`：目前無。
- `Behavior`：`index.html` 註解明示 v1 不實作任何功能，因此只保留 UI 位置與命名，不定義點擊結果。
- `State Dependencies`：無
- `Story Mapping`：無
- `Scope Tag`：`out of scope for v1`

#### A-08 New Chat Button

- `Component Name`：New Chat Button
- `Parent Section`：Header Toolbar
- `Primary Purpose`：讓使用者回到可準備新對話的首頁狀態。
- `Visible Elements`：new chat icon、tooltip `New chat`。
- `User Actions`：點擊。
- `Behavior`：切換或維持於 `Home State`，並顯示 `Home Draft`；不得覆蓋既有 thread 的 `Thread Draft`。
- `State Dependencies`：`Home State`、`Home Draft`、各 thread 的 `Thread Draft`
- `Story Mapping`：US-14
- `Scope Tag`：`v1 required`

### B. Home Content

#### B-01 Task List

- `Component Name`：Task List
- `Parent Section`：Home Content
- `Primary Purpose`：在首頁呈現近期可返回的任務集合。
- `Visible Elements`：多筆 `Task Row` 與底部 `View all` 入口。
- `User Actions`：點擊任一 task、點擊 `View all`。
- `Behavior`：只在 `Home State` 顯示；每筆 task 至少呈現標題與相對時間。
- `State Dependencies`：`Home State`
- `Story Mapping`：US-01、US-02、US-05
- `Scope Tag`：`v1 required`

#### B-02 Task Row

- `Component Name`：Task Row
- `Parent Section`：Task List
- `Primary Purpose`：提供單一 task 的快速辨識與進入入口。
- `Visible Elements`：task title、相對時間。
- `User Actions`：點擊。
- `Behavior`：點擊後切換到對應的 `Thread State`，並載入該 task 的既有訊息與 `Thread Draft`。
- `State Dependencies`：`Home State`、`Thread State`
- `Story Mapping`：US-01、US-02
- `Scope Tag`：`v1 required`

#### B-03 Relative Time Display

- `Component Name`：Relative Time Display
- `Parent Section`：Task Row
- `Primary Purpose`：讓使用者快速判斷任務的近期程度。
- `Visible Elements`：如 `1m`、`1d`、`1w` 的相對時間文字。
- `User Actions`：無獨立操作。
- `Behavior`：作為 `Task Row` 的輔助資訊，與 task title 同時顯示。
- `State Dependencies`：無
- `Story Mapping`：US-01
- `Scope Tag`：`v1 required`

#### B-04 View All Entry

- `Component Name`：View All Entry
- `Parent Section`：Task List
- `Primary Purpose`：讓使用者從首頁展開完整任務歷史入口。
- `Visible Elements`：`View all` 文字按鈕。
- `User Actions`：點擊。
- `Behavior`：開啟共用的 `Task History Popup`，不直接切換 thread。
- `State Dependencies`：`Task History Popup State`
- `Story Mapping`：US-05
- `Scope Tag`：`v1 required`

### C. Task History Popup

#### C-01 Task History Popup Container

- `Component Name`：Task History Popup
- `Parent Section`：Task History Popup
- `Primary Purpose`：集中承載近期任務搜尋與快速切換流程。
- `Visible Elements`：搜尋框、分隔線、搜尋結果清單。
- `User Actions`：開啟、關閉、在內部搜尋、點選任務。
- `Behavior`：整個 extension 只存在一個 popup state；`History Button` 與 `View All Entry` 都打開這個同一個 popup。
- `State Dependencies`：`Task History Popup State`
- `Story Mapping`：US-03、US-04、US-05
- `Scope Tag`：`v1 required`

#### C-02 Search Input

- `Component Name`：Search Input
- `Parent Section`：Task History Popup
- `Primary Purpose`：讓使用者輸入關鍵字過濾近期任務。
- `Visible Elements`：magnifying glass icon、搜尋輸入框、placeholder `Search recent tasks`。
- `User Actions`：輸入、刪除文字。
- `Behavior`：輸入內容後，近期任務清單依條件縮小範圍；本期不定義排序、模糊比對或跨來源搜尋策略。
- `State Dependencies`：`Task History Popup State`
- `Story Mapping`：US-04
- `Scope Tag`：`v1 required`

#### C-03 Search Result List

- `Component Name`：Search Result List
- `Parent Section`：Task History Popup
- `Primary Purpose`：承載 popup 內可選擇的近期任務結果。
- `Visible Elements`：多筆 `Popup Task Row`。
- `User Actions`：滾動、點擊任一 task。
- `Behavior`：依搜尋輸入更新顯示內容；清單高度可滾動。
- `State Dependencies`：`Task History Popup State`
- `Story Mapping`：US-03、US-04
- `Scope Tag`：`v1 required`

#### C-04 Popup Task Row

- `Component Name`：Popup Task Row
- `Parent Section`：Search Result List
- `Primary Purpose`：在 popup 中提供 task 快速切換入口。
- `Visible Elements`：task title、相對時間。
- `User Actions`：點擊。
- `Behavior`：點擊後切換到選取 task 的 `Thread State`；若目前在 `Home State` 也直接進入 thread。
- `State Dependencies`：`Home State`、`Thread State`、`Task History Popup State`
- `Story Mapping`：US-03、US-04
- `Scope Tag`：`v1 required`

### D. Thread Content

#### D-01 Chat Thread Container

- `Component Name`：Chat Thread
- `Parent Section`：Thread Content
- `Primary Purpose`：顯示單一 task 下的使用者訊息與 assistant 回覆。
- `Visible Elements`：user bubble、assistant response、code block、bubble toolbar。
- `User Actions`：閱讀、在內容上執行複製。
- `Behavior`：只在 `Thread State` 顯示；進入 thread 後載入對應任務既有訊息。
- `State Dependencies`：`Thread State`
- `Story Mapping`：US-02、US-03、US-12
- `Scope Tag`：`v1 required`

#### D-02 User Message Bubble

- `Component Name`：User Message Bubble
- `Parent Section`：Chat Thread
- `Primary Purpose`：呈現使用者已送出的訊息內容。
- `Visible Elements`：訊息文字、時間、bubble toolbar。
- `User Actions`：hover 後使用 `Copy`。
- `Behavior`：新訊息送出後附加在 thread 內；hover 時顯示對應工具列。
- `State Dependencies`：`Thread State`
- `Story Mapping`：US-08、US-12、US-15
- `Scope Tag`：`v1 required`

#### D-03 Assistant Response Bubble

- `Component Name`：Assistant Response Bubble
- `Parent Section`：Chat Thread
- `Primary Purpose`：呈現 assistant 的自然語言回覆內容。
- `Visible Elements`：回覆文字段落、時間、bubble toolbar。
- `User Actions`：hover 後使用 `Copy`。
- `Behavior`：在 assistant 回覆中可夾帶程式碼區塊；hover 時顯示對應工具列。
- `State Dependencies`：`Thread State`、`Streaming Response State`
- `Story Mapping`：US-13、US-15、US-16
- `Scope Tag`：`v1 required`

#### D-04 Bubble Toolbar

- `Component Name`：Bubble Toolbar
- `Parent Section`：User Message Bubble / Assistant Response Bubble
- `Primary Purpose`：承載訊息層級的輔助操作。
- `Visible Elements`：`Copy` 按鈕、時間顯示。
- `User Actions`：hover、點擊 `Copy`。
- `Behavior`：預設隱藏，滑過對應訊息區塊時顯示。
- `State Dependencies`：`Thread State`
- `Story Mapping`：US-15
- `Scope Tag`：`v1 required`

#### D-05 Message Copy Action

- `Component Name`：Message Copy Action
- `Parent Section`：Bubble Toolbar
- `Primary Purpose`：複製一般訊息內容供外部使用。
- `Visible Elements`：copy icon、tooltip `Copy`。
- `User Actions`：點擊。
- `Behavior`：複製對應訊息區塊的文字內容到剪貼簿，不包含其他訊息或非本訊息所屬內容。
- `State Dependencies`：無
- `Story Mapping`：US-15
- `Scope Tag`：`v1 required`

#### D-06 Code Block

- `Component Name`：Code Block
- `Parent Section`：Assistant Response Bubble
- `Primary Purpose`：呈現 assistant 回覆中的程式碼內容。
- `Visible Elements`：code body、`Code Block Header`。
- `User Actions`：閱讀、使用 `Copy code`。
- `Behavior`：作為 assistant 回覆中的獨立內容塊，不與一般回覆文字混為同一個複製對象。
- `State Dependencies`：`Thread State`
- `Story Mapping`：US-16
- `Scope Tag`：`v1 required`

#### D-07 Code Block Header

- `Component Name`：Code Block Header
- `Parent Section`：Code Block
- `Primary Purpose`：標示程式碼區塊語言並提供區塊層級操作入口。
- `Visible Elements`：語言標記文字、`Copy code` 按鈕。
- `User Actions`：點擊 `Copy code`。
- `Behavior`：位於 code block 頂部，與 code body 清楚區隔。
- `State Dependencies`：無
- `Story Mapping`：US-16
- `Scope Tag`：`v1 required`

#### D-08 Code Copy Action

- `Component Name`：Code Copy Action
- `Parent Section`：Code Block Header
- `Primary Purpose`：單獨複製指定程式碼區塊內容。
- `Visible Elements`：copy icon、tooltip `Copy code`。
- `User Actions`：點擊。
- `Behavior`：只複製該 code block 的程式碼文字，不應夾帶回覆說明、時間或其他訊息內容。
- `State Dependencies`：無
- `Story Mapping`：US-16
- `Scope Tag`：`v1 required`

### E. Composer

#### E-01 Composer Container

- `Component Name`：Composer
- `Parent Section`：Composer
- `Primary Purpose`：承載訊息輸入、送出前設定與送出操作。
- `Visible Elements`：可編輯輸入區、加號入口、模型選擇、reasoning 選擇、送出按鈕。
- `User Actions`：輸入、選模型、選 reasoning、送出。
- `Behavior`：同一個畫面位置在 `Home State` 與 `Thread State` 都存在，但所綁定的 draft 依 state 切換。
- `State Dependencies`：`Home State`、`Thread State`、`Home Draft`、`Thread Draft`、`Streaming Response State`
- `Story Mapping`：US-07、US-08、US-09、US-10、US-11、US-12、US-13
- `Scope Tag`：`v1 required`

#### E-02 Editable Input

- `Component Name`：Editable Input
- `Parent Section`：Composer
- `Primary Purpose`：讓使用者輸入自然語言 prompt。
- `Visible Elements`：可編輯文字區域。
- `User Actions`：輸入、刪除、換行、送出。
- `Behavior`：內容在 `Home State` 屬於 `Home Draft`，在 `Thread State` 屬於目前 thread 的 `Thread Draft`；送出與換行遵循全域鍵盤規則。
- `State Dependencies`：`Home Draft`、`Thread Draft`、`Streaming Response State`
- `Story Mapping`：US-07、US-08、US-09、US-12、US-13
- `Scope Tag`：`v1 required`

#### E-03 Placeholder Hint

- `Component Name`：Placeholder Hint
- `Parent Section`：Editable Input
- `Primary Purpose`：在輸入區為空時提示可輸入的內容型態與未來入口。
- `Visible Elements`：`Ask OpenCodee anything, @ to add files, / for commands, $ for skills`
- `User Actions`：無獨立操作。
- `Behavior`：只在輸入區為空時顯示；其中 `@ to add files` 可視為現有入口提示，`/ for commands` 與 `$ for skills` 本期只保留線索，不展開互動規格。
- `State Dependencies`：`Home State`、`Thread State`
- `Story Mapping`：US-07
- `Scope Tag`：`visible but unspecified`

#### E-04 Add Files Entry

- `Component Name`：Add Files Entry
- `Parent Section`：Composer Toolbar
- `Primary Purpose`：保留未來加入檔案與其他附加資源的入口位置。
- `Visible Elements`：plus icon、tooltip `Add files and more`。
- `User Actions`：畫面上可見，但本期不定義互動結果。
- `Behavior`：目前只有入口與命名線索；未定義 popup、選檔流程或附加行為。
- `State Dependencies`：無
- `Story Mapping`：無
- `Scope Tag`：`visible but unspecified`

#### E-05 Model Selector

- `Component Name`：Model Selector
- `Parent Section`：Composer Toolbar
- `Primary Purpose`：讓使用者在送出前決定後續請求使用的模型。
- `Visible Elements`：目前選中的模型名稱、向下箭頭、tooltip `Choose model`。
- `User Actions`：點擊展開選單、選擇模型。
- `Behavior`：展開 `Model Dropdown`，並顯示目前選中的模型；改選後作為後續送出設定。
- `State Dependencies`：無
- `Story Mapping`：US-10
- `Scope Tag`：`v1 required`

#### E-06 Model Dropdown

- `Component Name`：Model Dropdown
- `Parent Section`：Model Selector
- `Primary Purpose`：提供可選模型清單。
- `Visible Elements`：清單標題 `Model`、多個模型選項、當前選項 checkmark。
- `User Actions`：點擊任一模型選項。
- `Behavior`：顯示目前選中的模型，並允許改選其他模型作為後續送出設定；本期不定義模型能力差異說明。
- `State Dependencies`：無
- `Story Mapping`：US-10
- `Scope Tag`：`v1 required`

#### E-07 Reasoning Selector

- `Component Name`：Reasoning Selector
- `Parent Section`：Composer Toolbar
- `Primary Purpose`：讓使用者在送出前調整 reasoning effort。
- `Visible Elements`：目前選中的強度文字、向下箭頭、tooltip `Select reasoning effort`。
- `User Actions`：點擊展開選單、選擇強度。
- `Behavior`：展開 `Reasoning Dropdown`，並顯示目前選中的強度；改選後作為後續送出設定。
- `State Dependencies`：無
- `Story Mapping`：US-11
- `Scope Tag`：`v1 required`

#### E-08 Reasoning Dropdown

- `Component Name`：Reasoning Dropdown
- `Parent Section`：Reasoning Selector
- `Primary Purpose`：提供可選推理強度清單。
- `Visible Elements`：清單標題 `Reasoning`、`Low`、`Medium`、`High`、`Extra High`、當前選項 checkmark。
- `User Actions`：點擊任一強度選項。
- `Behavior`：顯示目前選中的強度，並允許改選其他強度作為後續送出設定；本期不定義強度對成本或延遲的實際影響。
- `State Dependencies`：無
- `Story Mapping`：US-11
- `Scope Tag`：`v1 required`

#### E-09 Send Button

- `Component Name`：Send Button
- `Parent Section`：Composer Toolbar
- `Primary Purpose`：送出目前 composer 內容。
- `Visible Elements`：arrow up circle icon、tooltip `Send`。
- `User Actions`：點擊。
- `Behavior`：在 `Home State` 送出時建立新 thread；在 `Thread State` 送出時附加到目前 thread；`Streaming Response State` 期間不可用。
- `State Dependencies`：`Home State`、`Thread State`、`Streaming Response State`
- `Story Mapping`：US-08、US-12、US-13
- `Scope Tag`：`v1 required`

### F. Footer Status

#### F-01 Permission Mode Control

- `Component Name`：Permission Mode Control
- `Parent Section`：Footer Status
- `Primary Purpose`：保留未來調整權限模式的入口位置。
- `Visible Elements`：gear icon、`Custom` 標籤、向下箭頭、tooltip `Change permissions`。
- `User Actions`：畫面上可見，但本期不定義點擊結果。
- `Behavior`：目前只表達有權限模式概念存在；不定義 menu、模式集合或切換副作用。
- `State Dependencies`：無
- `Story Mapping`：無
- `Scope Tag`：`visible but unspecified`

#### F-02 Usage Indicator

- `Component Name`：Usage Indicator
- `Parent Section`：Footer Status
- `Primary Purpose`：顯示某種用量或資源狀態的占位資訊。
- `Visible Elements`：圓形圖示、`0%` 文字。
- `User Actions`：無。
- `Behavior`：目前只有顯示，不定義百分比意義、更新時機或點擊行為。
- `State Dependencies`：無
- `Story Mapping`：無
- `Scope Tag`：`visible but unspecified`

## 後續 scope / 暫不納入 v1

以下項目雖出現在畫面中，但目前不納入 v1 完整互動規格：

| 項目 | 目前狀態 | 原因 |
| --- | --- | --- |
| `Settings Button` | `out of scope for v1` | `index.html` 註解已明示 v1 不實作任何功能。 |
| `Add Files Entry` | `visible but unspecified` | 只有入口與 tooltip，未定義選檔、附加或後續流程。 |
| `Permission Mode Control` | `visible but unspecified` | 只有文案與入口，未定義模式集合、切換結果或權限模型。 |
| `Usage Indicator` | `visible but unspecified` | 只有顯示數值，未定義數值來源、計算方式與使用意義。 |
| `/ for commands` | `visible but unspecified` | 只存在於 placeholder 提示，沒有對應 UI 流程。 |
| `$ for skills` | `visible but unspecified` | 只存在於 placeholder 提示，沒有對應 UI 流程。 |

## 覆蓋對照表

### 元件 -> User Story

| 元件 | 對應 User Stories |
| --- | --- |
| `Task List` / `Task Row` / `Relative Time Display` | US-01、US-02 |
| `Task History Popup` / `Search Input` / `Popup Task Row` | US-03、US-04、US-05 |
| `Back To Home Button` | US-06 |
| `Editable Input` / `Composer` | US-07、US-08、US-09、US-12、US-13 |
| `Model Selector` / `Model Dropdown` | US-10 |
| `Reasoning Selector` / `Reasoning Dropdown` | US-11 |
| `New Chat Button` | US-14 |
| `Message Copy Action` | US-15 |
| `Code Block` / `Code Copy Action` | US-16 |

### User Story -> 元件

| Story ID | 涵蓋元件 |
| --- | --- |
| US-01 | `Task List`、`Task Row`、`Relative Time Display` |
| US-02 | `Task List`、`Task Row`、`Chat Thread`、`Current Task Title` |
| US-03 | `History Button`、`Task History Popup`、`Popup Task Row`、`Chat Thread` |
| US-04 | `Task History Popup`、`Search Input`、`Search Result List`、`Popup Task Row` |
| US-05 | `View All Entry`、`Task History Popup` |
| US-06 | `Thread Header Area`、`Back To Home Button`、`Composer` |
| US-07 | `Composer`、`Editable Input` |
| US-08 | `Composer`、`Editable Input`、`Send Button`、`Chat Thread` |
| US-09 | `Editable Input`、`Send Button` |
| US-10 | `Model Selector`、`Model Dropdown` |
| US-11 | `Reasoning Selector`、`Reasoning Dropdown` |
| US-12 | `Composer`、`Editable Input`、`Send Button`、`Chat Thread` |
| US-13 | `Composer`、`Send Button`、`Assistant Response Bubble` |
| US-14 | `New Chat Button`、`Composer` |
| US-15 | `Bubble Toolbar`、`Message Copy Action` |
| US-16 | `Code Block`、`Code Block Header`、`Code Copy Action` |

### `design/index.html` 可見元件 -> 納入情況

| 畫面元件 | 是否納入規格 | v1 狀態 |
| --- | --- | --- |
| Header 標題與工具列 | 是 | `v1 required` |
| Home 任務列表 | 是 | `v1 required` |
| `View all` | 是 | `v1 required` |
| Task History Popup | 是 | `v1 required` |
| 搜尋框 | 是 | `v1 required` |
| Thread 內容區 | 是 | `v1 required` |
| 一般訊息 `Copy` | 是 | `v1 required` |
| `Copy code` | 是 | `v1 required` |
| Composer 輸入區 | 是 | `v1 required` |
| `Model Selector` | 是 | `v1 required` |
| `Reasoning Selector` | 是 | `v1 required` |
| `Send Button` | 是 | `v1 required` |
| `Settings Button` | 是 | `out of scope for v1` |
| `Add Files Entry` | 是 | `visible but unspecified` |
| `Permission Mode Control` | 是 | `visible but unspecified` |
| `Usage Indicator` | 是 | `visible but unspecified` |

## 重要假設

- 本文件目標是為 UI 拆件與互動實作提供依據，不是定義 wire protocol、資料 schema 或後端 contract。
- `Task List` 與 `Task History Popup` 顯示的是同一類 `Task` 概念，差異只在入口位置與使用情境。
- `Task History Popup` 在整個 extension 內只有一個共用 state，不建立多個 popup instance。
- `New Chat Action` 代表回到 `Home State` 準備新對話，不代表立即建立空白 thread。
- `Streaming Response State` 只明確鎖定送出能力；模型選單、reasoning 選單與其他 UI 是否同步鎖定，現階段不額外定義。
- 畫面上可見但缺少流程定義的元件只保留存在事實與範圍標記，不推導未被 user story 支撐的商業邏輯。
