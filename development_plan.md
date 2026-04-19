# VS Code Extension v1 Development Plan

## 文件目的

本文件根據 [development_spec.md](/Users/Shared/Project/product/opencodee/development_spec.md)、[component_spec.md](/Users/Shared/Project/product/opencodee/component_spec.md) 與 [user_story.md](/Users/Shared/Project/product/opencodee/user_story.md)，整理 VS Code Extension v1 的實作開發計畫，供工程排程、拆工與驗收使用。

本文件聚焦回答以下問題：

- 開發應該分成哪些 phase 逐步完成。
- 每個 phase 要交付哪些功能與模組。
- 每個 phase 的依賴、驗收標準與風險是什麼。
- 哪些項目屬於 v1 完成定義，哪些只保留占位。

## 實作總覽

### 目標

以 `Vanilla TypeScript + VS Code Webview` 實作一個採用 `opencode serve` 作為底層 backend 的 VS Code Extension v1，完成以下能力：

- 顯示近期任務列表與歷史 popup
- 進入既有 thread 與建立新 thread
- 顯示 thread 訊息與串流回覆
- 送出訊息、切換 model、切換 reasoning
- 維持 `Home Draft` / `Thread Draft`
- 支援一般訊息與 code block 複製

### 正式架構

- `Webview UI Layer`
- `Extension Host BFF Layer`
- `OpenCode Serve Layer`

### v1 完成定義

以下項目視為 v1 完成範圍：

- `Task List`
- `Task History Popup`
- `Chat Thread`
- `Composer`
- `Model Selector`
- `Reasoning Selector`
- `Message Copy Action`
- `Code Copy Action`
- `Streaming Response State`
- `Home Draft` / `Thread Draft`

以下項目不列入 v1 功能完成定義：

- `Settings Button`
- `Add Files Entry`
- `Permission Mode Control`
- `Usage Indicator`
- `question.asked` / `permission.asked` 的互動式 UI

## 開發階段規劃

### Phase 1: Extension 啟動與 Backend Bootstrap

#### 目標

建立 extension 基礎骨架，打通 `opencode serve` 啟動、健康檢查、bootstrap snapshot 與 webview 初次渲染。

#### 實作內容

- 建立 extension 基礎專案結構與 TypeScript 編譯流程
- 建立 webview panel 與基本 HTML shell
- 實作 `ServeProcessManager`
- 實作 `ServeHttpClient`
- 實作 `ServeEventSubscriber`
- 實作初版 `SessionRepository`
- 實作初版 `ConfigRepository`
- 實作 `ComponentViewModelMapper`
- 實作 `webview-bridge.ts`
- 定義 `bridge-contract.ts` 與 `view-models.ts`
- 啟動時依序呼叫：
  - `GET /global/health`
  - `GET /project/current`
  - `GET /config`
  - `GET /config/providers`
  - `GET /session`
  - `GET /session/status`
  - `GET /event`

#### 交付物

- 可啟動的 VS Code extension
- 可開啟的 webview panel
- 初版 `syncState(snapshot)` 流程
- 首頁基本畫面，至少能顯示：
  - header
  - 空白 `Composer`
  - 由 `GET /session` 取得的 `Task List`

#### 依賴

- 無前置 phase

#### 驗收標準

- extension activate 後能完成 bootstrap
- webview 不直接呼叫 backend
- `GET /event` SSE 成功建立且維持單一連線
- backend 發生健康檢查或 workspace 檢查錯誤時，可顯示 `showBackendError(error)`

#### 風險

- `opencode serve` 啟動失敗或本機環境不一致
- SSE 連線生命週期管理不完整，造成重複訂閱

### Phase 2: Home / History Navigation

#### 目標

完成首頁任務列表、history popup、既有 thread 進入與首頁返回流程。

#### 實作內容

- 實作 `Header Container`
- 實作 `History Button`
- 實作 `Task List`、`Task Row`、`Relative Time Display`
- 實作 `View All Entry`
- 實作 `Task History Popup`
- 實作 `Search Input` 與 local filter
- 實作 `Popup Task Row`
- 實作 `Back To Home Button`
- 實作 `New Chat Button`
- 實作 `Home State` / `Thread State` route 切換
- 實作 `openThread(sessionID)`
- 進入既有 thread 時呼叫：
  - `GET /session/:id`
  - `GET /session/:id/message`

#### 交付物

- 可操作的首頁與 history popup
- 共用的 `Task History Popup State`
- 可從首頁與 popup 進入既有 thread
- 可從 thread 返回首頁

#### 依賴

- 需要 Phase 1 完成 bootstrap 與 session 快取

#### 驗收標準

- `Task List` 與 `Task History Popup` 共用同一份 `Session[]`
- `View All Entry` 與 `History Button` 操作同一個 popup state
- 點擊 `Task Row` 與 `Popup Task Row` 都能進入正確 thread
- 返回首頁時恢復 `Home Draft`，不覆蓋 `Thread Draft`

#### 風險

- route state 與 draft state 綁定錯誤，導致切頁覆蓋草稿
- popup state 被拆成多份，破壞規格中的共用 state 假設

### Phase 3: Thread Rendering 與 Streaming

#### 目標

完成 thread 畫面、訊息渲染與 SSE 串流更新。

#### 實作內容

- 實作 `Chat Thread`
- 實作 `User Message Bubble`
- 實作 `Assistant Response Bubble`
- 實作 `Code Block`
- 實作 `Code Block Header`
- 實作 `Bubble Toolbar`
- 擴充 `ThreadRepository`
- 先以 `GET /session/:id/message` hydrate thread
- 接收並 merge 以下 SSE 事件：
  - `message.updated`
  - `message.part.updated`
  - `message.part.removed`
  - `message.removed`
  - `session.updated`
  - `session.status`
  - `session.created`
  - `session.deleted`

#### 交付物

- 可完整顯示 thread 訊息的 thread view
- assistant 串流回覆更新
- `Current Task Title` 與任務列表相對時間更新
- `Streaming Response State` 與 UI 狀態同步

#### 依賴

- 需要 Phase 2 可進入 thread
- 需要 Phase 1 已建立 SSE 訂閱

#### 驗收標準

- 進入 thread 後會先看到已有 message，再收到後續 streaming 更新
- `message.part.updated` 可增量更新 assistant 回覆
- `session.status=active` 時 UI 進入 `Streaming Response State`
- `session.updated` 會刷新 thread title 與首頁列表資訊

#### 風險

- message part merge 錯誤造成重複內容或順序錯亂
- SSE 與初始 hydrate 不一致，導致 thread 狀態不同步

### Phase 4: Composer 與送訊息流程

#### 目標

完成 `Composer`、草稿保存與新 thread / 既有 thread 送訊息流程。

#### 實作內容

- 實作 `Composer`
- 實作 `Editable Input`
- 實作 `Send Button`
- 實作 `Return` / `Shift+Return`
- 實作 `Home Draft`
- 實作 `Thread Draft`
- 在 `Home State` 送出時：
  - `POST /session`
  - `POST /session/:id/message`
- 在 `Thread State` 送出時：
  - `POST /session/:id/message`
- 依 `session.status` 控制 `Send Button` disabled

#### 交付物

- 可用的 composer 與草稿系統
- 新對話建立流程
- 既有 thread 延續對話流程
- composer keyboard behavior

#### 依賴

- 需要 Phase 2 route state
- 需要 Phase 3 `session.status` 與 thread 畫面

#### 驗收標準

- `Home Draft` 與各 thread 的 `Thread Draft` 分開保存
- `Return` 送出、`Shift+Return` 換行
- `Home State` 送出會先建 session，再送第一則訊息
- `Thread State` 送出不建立新 session
- `session.status=active` 時不可再次送出

#### 風險

- draft 生命周期錯誤導致回首頁時內容消失
- send flow 與 route 切換時序錯誤，導致新 thread 畫面不同步

### Phase 5: Model / Reasoning Controls

#### 目標

完成模型與 reasoning 控制項，並正確反映 `opencode` 現有限制。

#### 實作內容

- 實作 `Model Selector`
- 實作 `Model Dropdown`
- 實作 `Reasoning Selector`
- 實作 `Reasoning Dropdown`
- 擴充 `ConfigRepository`
- 建立 `CapabilityRegistry`
- 以 `GET /config` + `GET /config/providers` 建立 option list
- 使用者選擇後只更新 UI 選中值
- 真正送訊息前由 extension host 先執行 `PATCH /config`
- 若 model 不支援 reasoning，控制項保留但 disabled

#### 交付物

- 可展開與選擇的 model / reasoning controls
- backend capability 映射
- 全域 config workaround 流程

#### 依賴

- 需要 Phase 4 的送訊息流程
- 需要 Phase 1 的 config bootstrap

#### 驗收標準

- `Model Selector` 顯示當前 global model
- `Reasoning Selector` 顯示當前 reasoning 狀態
- 送訊息前若 model / reasoning 變更，先 `PATCH /config`
- 不支援 reasoning 的 model 顯示 disabled，不假裝可切換

#### 風險

- 實作者誤把 model / reasoning 當成 thread-local state
- `PATCH /config` 時序錯誤，導致送訊息使用舊設定

### Phase 6: v1 收尾與降級

#### 目標

完成複製操作、占位元件、錯誤處理與 v1 不支援能力的降級路徑。

#### 實作內容

- 實作 `Message Copy Action`
- 實作 `Code Copy Action`
- `Settings Button` 保留 UI，不接功能
- `Add Files Entry` 保留 UI，不接功能
- `Permission Mode Control` 保留 UI，不接功能
- `Usage Indicator` 保留 UI，不接功能
- `question.asked` / `permission.asked` 轉成 `showBackendError(error)`
- 處理：
  - SSE 中斷
  - backend 健康檢查失敗
  - workspace 不一致
  - unsupported flow

#### 交付物

- 複製功能
- v1 降級與錯誤顯示策略
- 非 v1 元件的安全占位行為

#### 依賴

- 需要前 5 個 phase 已完成主流程

#### 驗收標準

- `Copy` 只複製一般訊息文字
- `Copy code` 只複製 code block 內容
- 收到 `question.asked` / `permission.asked` 時，webview 不 crash
- 非 v1 元件不會誤接 backend API

#### 風險

- 占位元件被誤接臨時邏輯，導致 scope 漂移
- backend error 沒有統一處理，造成 UI 處於半失敗狀態

## 固定接口與型別

以下接口在 v1 實作期間不得臨時改名或隨意變更責任：

### Webview -> Host

- `bootstrap`
- `openThread(sessionID)`
- `createThreadAndSend(input)`
- `sendMessage(sessionID, input)`
- `returnHome()`
- `openHistoryPopup()`
- `filterHistory(query)`
- `selectModel(modelID)`
- `selectReasoning(level)`

### Host -> Webview

- `syncState(snapshot)`
- `showBackendError(error)`

### Shared View Models

- `TaskSummaryVM`
- `ThreadHeaderVM`
- `MessageVM`
- `CodeBlockVM`
- `ComposerVM`
- `ModelOptionVM`
- `ReasoningOptionVM`
- `BackendCapabilityVM`

## 模組與責任分工

### Extension Host

- `activate.ts`
- `serve-process-manager.ts`
- `serve-http-client.ts`
- `serve-event-subscriber.ts`
- `session-repository.ts`
- `thread-repository.ts`
- `config-repository.ts`
- `component-view-model-mapper.ts`
- `webview-bridge.ts`

### Webview

- `app.ts`
- `state.ts`
- `components/`
- `copy-actions.ts`

### Shared

- `bridge-contract.ts`
- `view-models.ts`

## API 與元件對應落地

| 元件 / 狀態 | 資料來源 / API | 實作規則 |
| --- | --- | --- |
| `Task List` | `GET /session` | 與 `Task History Popup` 共用同一份 session 快取 |
| `Task History Popup` | `GET /session` + local filter | 搜尋只做 client-side filter |
| `Current Task Title` | `GET /session/:id` | 進入 thread 時補足 metadata |
| `Chat Thread` | `GET /session/:id/message` + `GET /event` | 初始 hydrate + SSE 增量更新 |
| `Send Button` | `POST /session`、`POST /session/:id/message` | disabled 狀態由 `session.status` 驅動 |
| `Model Selector` | `GET /config` + `GET /config/providers` + `PATCH /config` | 全域 config workaround |
| `Reasoning Selector` | `GET /config` + `PATCH /config` | 不支援時 disabled |
| `Streaming Response State` | `GET /session/status` + SSE `session.status` | 不可再次送出 |
| `Copy` / `Copy code` | local UI state | 不依賴 backend |
| `Home Draft` / `Thread Draft` | webview local state | 不回寫 `opencode` |

## 驗證與測試計畫

### 功能驗證

- 啟動 extension 後，首頁可完成 bootstrap，顯示 `Task List`、`Composer` 與目前 config。
- 點首頁 `Task Row` 與 popup `Popup Task Row` 都能進入 thread，且恢復對應 `Thread Draft`。
- 點 `Back To Home Button` 與 `New Chat Button` 都回到 `Home State`，且顯示 `Home Draft`。
- `View All Entry` 與 `History Button` 操作的是同一個 `Task History Popup State`。
- `Return` 送出、`Shift+Return` 換行。
- 在 `Home State` 送出時，先建立 session 再送第一則訊息。
- 在 `Thread State` 送出時，只送 message，不建立新 session。
- `session.status=active` 時 `Send Button` disabled。
- `Copy` 只複製一般訊息文字；`Copy code` 只複製 code block 內容。

### Backend / 狀態驗證

- `GET /session` 結果同時驅動首頁與歷史 popup。
- SSE `message.part.updated` 能正確增量更新 assistant 回覆。
- SSE `session.created` / `session.deleted` 能即時更新首頁與 popup。
- 送訊息前若選中的 model / reasoning 與目前 config 不一致，先執行 `PATCH /config`。
- 不支援 reasoning 的 model 會顯示 disabled。
- 收到 `question.asked` / `permission.asked` 時，webview 不 crash，且顯示 v1 unsupported 錯誤。

### 最小測試配置

- Host 層：
  - `ServeHttpClient`
  - `SessionRepository`
  - `ThreadRepository`
  - `ConfigRepository`
  - `ComponentViewModelMapper`
- Webview 層：
  - route state
  - draft 保存 / 還原
  - popup 搜尋 filter
  - composer keyboard behavior
- 整合流程：
  - bootstrap
  - home -> thread
  - new thread send
  - streaming update
  - model / reasoning workaround

## 排程與執行建議

建議依 phase 逐步合併，不要一次實作全部能力：

1. Phase 1 完成後先驗證 bootstrap 與首頁。
2. Phase 2 完成後驗證導航、history popup 與草稿切換。
3. Phase 3 完成後驗證 thread 與 streaming correctness。
4. Phase 4 完成後驗證送訊息流程。
5. Phase 5 完成後驗證 model / reasoning workaround。
6. Phase 6 完成後再關閉 v1 驗收。

若需要平行開發，建議這樣拆工：

- 工程師 A：extension host 與 repositories
- 工程師 B：webview UI 與 route / draft state
- 工程師 C：streaming merge、config workaround、驗證測試

## 重要假設

- 這是 greenfield implementation，repo 目前沒有既有 extension code 可沿用。
- package manager / script runner 採 `Bun`，語言採 `TypeScript`。
- UI 以 `Vanilla TypeScript + Webview` 實作，不引入 React / Solid。
- `Model Selector` / `Reasoning Selector` 在 v1 是全域 config workaround，不是 per-thread 能力。
- `Settings`、`Add Files`、`Permission Mode Control`、`Usage Indicator` 不列入 v1 功能完成定義。
- `question.asked` / `permission.asked` 在 v1 不做互動式 UI，只做 host-level 錯誤處理。
