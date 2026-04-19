# VSCode Extension v1 Development Specification

## 文件目的與來源依據

本文件根據 [user_story.md](/Users/Shared/Project/product/opencodee/user_story.md)、[component_spec.md](/Users/Shared/Project/product/opencodee/component_spec.md) 與 [design/index.html](/Users/Shared/Project/product/opencodee/design/index.html)，定義 VS Code Extension v1 若採用 `opencode serve` 作為底層 backend 時的實作架構、API 使用方式、資料來源對應與能力邊界。

本文件的目的不是重寫 UI 規格，而是回答以下工程問題：

- Extension 與 `opencode serve` 應如何分層。
- 哪些 UI state 由 extension 本地維護，哪些資料由 `opencode` 提供。
- 每個 v1 component 應讀取或寫入哪個 API。
- `opencode` 當前能力限制會如何影響 v1 產品行為。

本文件採用以下正式決策：

- 連線架構採 `Extension Host BFF`，webview 不直接呼叫 `openc ode serve`。
- 規格範圍以 `v1 required` 為主，另補充可見占位元件的未來資料來源方向。
- `Model Selector` / `Reasoning Selector` 在 v1 透過 `PATCH /config` 實作全域切換 workaround。
- `question.asked` / `permission.asked` 在 v1 明確標記為不支援；收到事件時只做 host-level 錯誤處理，不新增 webview 元件。

### 外部參考來源

- OpenCode Server docs: <https://dev.opencode.ai/docs/server/>
- OpenCode Config docs: <https://dev.opencode.ai/docs/config>
- OpenCode Models docs: <https://dev.opencode.ai/docs/models/>
- OpenCode HTTP model selection limitation: <https://github.com/anomalyco/opencode/issues/3517>
- OpenCode Web Interface / SSE architecture: <https://github.com/anomalyco/opencode/issues/11616>

## 推薦架構總覽

VS Code Extension v1 採三層架構：

1. `Webview UI Layer`
2. `Extension Host BFF Layer`
3. `OpenCode Serve Layer`

核心原則如下：

- UI rendering 與 backend I/O 分離。
- `opencode` 只作為 sessions、messages、providers、config、session status 的真實資料來源。
- `Home Draft`、`Thread Draft`、popup 開關、搜尋字串等純 UI state 不回寫到 `opencode`。
- 所有 REST 與 SSE 都由 extension host 統一管理，再把整理後的 view model 同步給 webview。
- Webview 不承擔認證、CORS、SSE lifecycle、process management 或 capability 判斷。

## Runtime 拓樸與責任分層

### A. Webview UI Layer

`Webview UI Layer` 只負責渲染 [component_spec.md](/Users/Shared/Project/product/opencodee/component_spec.md) 中定義的 v1 元件與互動。

責任如下：

- 顯示 `Task List`、`Task History Popup`、`Chat Thread`、`Composer` 與 footer 占位元件。
- 保存純前端 state：
  - `Home Draft`
  - `Thread Draft`
  - `Task History Popup State`
  - 搜尋輸入字串
  - hover state
  - copy feedback state
  - local selection state
- 將使用者互動轉成 bridge command 發送給 extension host。
- 接收 extension host 傳回的 normalized snapshot，重新渲染 UI。

明確不做的事：

- 不直接呼叫 `opencode serve`
- 不直接建立 SSE 連線
- 不直接決定 backend capability
- 不直接管理 `opencode` process

### B. Extension Host BFF Layer

`Extension Host BFF Layer` 是 v1 的中樞層，負責將 `opencode serve` 的 REST 與 SSE 轉成 UI 可消費的資料與事件。

責任如下：

- 啟動、重連、停止 `opencode serve`
- 執行健康檢查與 workspace 一致性檢查
- 建立單一 `GET /event` SSE 訂閱
- 呼叫所有 `opencode serve` REST API
- 保存 normalized store：
  - `sessionIndex`
  - `sessionStatus`
  - `messageBySession`
  - `providerCatalog`
  - `configSnapshot`
  - `capabilityFlags`
- 將原始資料轉成 component view model
- 將 backend 錯誤、unsupported flow 與 capability 降級轉成 UI 可理解的狀態

### C. OpenCode Serve Layer

`OpenCode Serve Layer` 是系統資料真實來源，負責提供：

- `Session[]`
- `Message[]`
- `Part[]`
- config / providers / model defaults
- session running status
- 即時事件流

它不承擔以下資料：

- `Home Draft`
- `Thread Draft`
- popup 開關
- 歷史搜尋字串
- local hover / copy / selection state

## Extension Host 與 Webview 溝通介面

### Webview -> Extension Host Commands

以下 command name 在 v1 視為固定 contract：

| Command | Purpose | Input |
| --- | --- | --- |
| `bootstrap` | 要求初始化畫面資料 | none |
| `openThread(sessionID)` | 開啟既有 thread | `{ sessionID }` |
| `createThreadAndSend(input)` | 在 `Home State` 建立新 thread 並送出第一則訊息 | `{ text, draftState, selectedModel?, selectedReasoning? }` |
| `sendMessage(sessionID, input)` | 在既有 thread 送訊息 | `{ sessionID, text, draftState, selectedModel?, selectedReasoning? }` |
| `returnHome()` | 切回 `Home State` | none |
| `openHistoryPopup()` | 開啟共用 history popup | none |
| `filterHistory(query)` | 更新 popup 搜尋條件 | `{ query }` |
| `selectModel(modelID)` | 更新 UI 目前選中的 model | `{ modelID }` |
| `selectReasoning(level)` | 更新 UI 目前選中的 reasoning level | `{ level }` |

說明：

- `selectedModel` 與 `selectedReasoning` 是 UI 選中值，不代表 backend 已成功套用。
- 真正套用 model / reasoning 的時間點定義在送訊息前，由 extension host 先做 `PATCH /config`。

### Extension Host -> Webview Events

以下 event name 在 v1 視為固定 contract：

| Event | Purpose | Payload |
| --- | --- | --- |
| `syncState(snapshot)` | 同步完整畫面狀態 | `{ route, tasks, thread, composer, popup, capabilities, backend }` |
| `showBackendError(error)` | 顯示 backend 錯誤或 unsupported flow | `{ code, message, retryable }` |

`syncState(snapshot)` 至少需要包含以下 view model：

- `TaskSummaryVM[]`
- `ThreadHeaderVM`
- `MessageVM[]`
- `ComposerVM`
- `ModelOptionVM[]`
- `ReasoningOptionVM[]`
- `BackendCapabilityVM`

## Extension Host Internal Services

以下 internal service name 與責任在 v1 視為固定：

| Service | Responsibility |
| --- | --- |
| `ServeProcessManager` | 啟動、重啟、停止 `opencode serve`，並管理 port / host / auth 設定 |
| `ServeHttpClient` | 封裝 REST API 呼叫、timeout、錯誤轉換與 auth header |
| `ServeEventSubscriber` | 建立與維護 `GET /event` SSE 訂閱，轉發 bus events |
| `SessionRepository` | 管理 session list、session status 與 session metadata 快取 |
| `ThreadRepository` | 管理 thread messages、message parts 與 streaming merge |
| `ConfigRepository` | 管理 `/config`、`/config/providers` 與全域 model / reasoning workaround |
| `ComponentViewModelMapper` | 把 normalized backend data 轉成 UI view model |
| `CapabilityRegistry` | 根據 config/providers/docs limitation 判斷功能是否可用 |

## UI-facing View Models

以下 view model 為 v1 正式 contract：

| View Model | Purpose |
| --- | --- |
| `TaskSummaryVM` | 給 `Task List` 與 `Task History Popup` 使用的單筆任務摘要 |
| `ThreadHeaderVM` | 給 `Current Task Title` 與 thread header 使用 |
| `MessageVM` | 給 `Chat Thread` 渲染一般訊息與回覆 |
| `CodeBlockVM` | 給 `Code Block` 與 `Copy code` 使用 |
| `ComposerVM` | 給 `Editable Input`、`Send Button`、model / reasoning controls 使用 |
| `ModelOptionVM` | 給 `Model Dropdown` 使用 |
| `ReasoningOptionVM` | 給 `Reasoning Dropdown` 使用 |
| `BackendCapabilityVM` | 給 disabled / unsupported / degraded state 判斷使用 |

## `opencode serve` API 調用清單

### 啟動與連線

| 用途 | Endpoint | 對應元件 / Flow |
| --- | --- | --- |
| 健康檢查與版本確認 | `GET /global/health` | extension activation |
| 驗證目前 project context | `GET /project/current` | bootstrap、workspace 一致性檢查 |
| 讀取目前 config snapshot | `GET /config` | `Model Selector`、`Reasoning Selector`、capability mapping |
| 讀取 providers 與 default model | `GET /config/providers` | `Model Selector`、`Model Dropdown` |
| 建立單一即時事件流 | `GET /event` | streaming、task list 更新、status 更新 |

### Task List / History

| 用途 | Endpoint | 對應元件 / Flow |
| --- | --- | --- |
| 讀取所有 sessions | `GET /session` | `Task List`、`Task History Popup`、`Popup Task Row` |
| 讀取所有 session status | `GET /session/status` | `Streaming Response State`、`Send Button` disabled state |
| 讀取單一 session metadata | `GET /session/:id` | `Current Task Title`、thread hydration fallback |
| 更新 session title | `PATCH /session/:id` | v1 不主動使用，僅保留未來擴充 |
| 刪除 session | `DELETE /session/:id` | v1 不納入 |

### Thread / Messaging

| 用途 | Endpoint | 對應元件 / Flow |
| --- | --- | --- |
| 讀取 thread 初始訊息 | `GET /session/:id/message` | `Chat Thread`、`User Message Bubble`、`Assistant Response Bubble` |
| 讀取單筆 message detail | `GET /session/:id/message/:messageID` | message detail fallback，v1 非主流程 |
| 建立新 session | `POST /session` | `Home State` 第一次送出 |
| 送出訊息 | `POST /session/:id/message` | 新 thread 第一則訊息與既有 thread 後續訊息 |
| 中止執行 | `POST /session/:id/abort` | v1 不納入 |
| 讀取 todo | `GET /session/:id/todo` | v1 不接 UI；保留為未來 planning 類資訊來源 |

### Config / Model / Reasoning

| 用途 | Endpoint | 對應元件 / Flow |
| --- | --- | --- |
| 全域更新 config | `PATCH /config` | `Model Selector`、`Reasoning Selector` workaround |
| 讀取 providers 狀態 | `GET /provider` | backend debug / capability 補充 |
| 讀取 provider auth 方法 | `GET /provider/auth` | backend readiness 註記，v1 不接主畫面 |

### Future-only Placeholder APIs

| 用途 | Endpoint | 對應元件 |
| --- | --- | --- |
| 查找檔案名稱 | `GET /find/file` | 未來 `Add Files Entry` |
| 列目錄 / 檔案 | `GET /file` | 未來 `Add Files Entry` |
| 讀取檔案內容 | `GET /file/content` | 未來 `Add Files Entry` |
| 讀取 pending questions | `GET /question/` | 未來 question UI |
| 回覆問題 | `POST /question/:requestID/reply` | 未來 question UI |
| 拒絕問題 | `POST /question/:requestID/reject` | 未來 question UI |
| 讀取 pending permissions | `GET /permission/` | 未來 permission UI |
| 回覆 permission | `POST /permission/:requestID/reply` | 未來 permission UI |

## `opencode serve` 事件使用策略

v1 使用單一 `GET /event` SSE 連線，並接收下列事件：

| Event | 用途 | v1 處理方式 |
| --- | --- | --- |
| `server.connected` | 確認 SSE 建立成功 | 標記 event stream ready |
| `message.updated` | 同步 message metadata | 更新 `messageBySession` |
| `message.part.updated` | 串流更新 assistant parts | 增量更新 thread UI |
| `message.part.removed` | 移除 part | 同步刪除 |
| `message.removed` | 移除整筆 message | 同步刪除 |
| `session.created` | 新增 session | 刷新 `Task List` / history |
| `session.updated` | 更新 session metadata | 刷新標題與相對時間 |
| `session.deleted` | 刪除 session | 從快取與列表移除 |
| `session.status` | 反映 `idle` / `active` / `error` | 控制 composer 可送出狀態 |
| `question.asked` | AI 請求使用者輸入 | v1 標記 unsupported flow，顯示 host-level error |
| `permission.asked` | AI 請求權限回覆 | v1 標記 unsupported flow，顯示 host-level error |

## Component ↔ Data Source 對照表

### Header / Home / History

| Component | 資料來源 | Notes |
| --- | --- | --- |
| `Home Title Area` | local route state | 純 UI route state |
| `History Button` | local popup state + cached `Session[]` | 開關由本地管理，內容由 `GET /session` 提供 |
| `New Chat Button` | local route state + `Home Draft` | 不呼叫 backend |
| `Task List` | `GET /session` + cached `Session[]` | 首頁與 popup 共用同一份快取 |
| `Task Row` | 單筆 `Session` | 由 `SessionRepository` 映射成 `TaskSummaryVM` |
| `Relative Time Display` | `Session` 時間欄位 | 前端轉相對時間文字 |
| `View All Entry` | local popup state | 不額外打 API |
| `Task History Popup` | cached `Session[]` | 不另建資料來源 |
| `Search Input` | local query state | v1 僅做 client-side filter |
| `Popup Task Row` | filtered `Session[]` | 從同一份 session 快取過濾而來 |

### Thread

| Component | 資料來源 | Notes |
| --- | --- | --- |
| `Current Task Title` | `GET /session/:id` | 若 session list 已有完整 title，可直接先渲染再補細節 |
| `Chat Thread` | `GET /session/:id/message` + `GET /event` | 初始 hydrate + 即時事件更新 |
| `User Message Bubble` | message list 中的 user message | 由 `MessageVM` 提供 |
| `Assistant Response Bubble` | message list 中的 assistant message + parts | 由 streaming parts merge 組裝 |
| `Code Block` | message parts 中的 code/text-like structured parts | 由 `CodeBlockVM` 正規化輸出 |
| `Bubble Toolbar` | local rendered state | backend 不提供 hover/copy UI state |
| `Copy` / `Copy code` | local rendered state | 不依賴 backend |

### Composer

| Component | 資料來源 | Notes |
| --- | --- | --- |
| `Editable Input` | `Home Draft` / `Thread Draft` | 純 local，不回寫 `opencode` |
| `Send Button` | 寫入 `POST /session`、`POST /session/:id/message` | disabled 由 `session.status` 決定 |
| `Model Selector` | `GET /config` + `GET /config/providers` | 顯示當前 global model 與可選 model |
| `Model Dropdown` | `GET /config/providers` | option list 由 provider catalog 組成 |
| `Reasoning Selector` | `GET /config` | 顯示當前 reasoning 與 capability |
| `Reasoning Dropdown` | `GET /config` + capability mapping | 不支援時保留但 disabled |

### Footer Placeholder

| Component | v1 資料來源 | 未來資料來源 |
| --- | --- | --- |
| `Add Files Entry` | 無 | `/find/file`、`/file`、`/file/content` |
| `Permission Mode Control` | 無正式 backend mapping | config `permission` 與 permission APIs |
| `Usage Indicator` | 無 | 官方 docs 目前沒有明確 API |

## 核心資料流

### App Bootstrap

1. extension activate。
2. `ServeProcessManager` 確認 `opencode serve` 是否已可連線；若否則啟動新 process。
3. 呼叫 `GET /global/health`。
4. 呼叫 `GET /project/current`，驗證目前 server 綁定的 project 與 extension workspace 一致。
5. 呼叫 `GET /config`。
6. 呼叫 `GET /config/providers`。
7. 呼叫 `GET /session`。
8. 呼叫 `GET /session/status`。
9. 建立 `GET /event` SSE 連線。
10. `ComponentViewModelMapper` 將 bootstrap snapshot 轉成 UI snapshot。
11. 透過 `syncState(snapshot)` 推送給 webview。

### Home -> Existing Thread

1. 使用者點擊 `Task Row` 或 `Popup Task Row`。
2. webview 呼叫 `openThread(sessionID)`。
3. extension host 檢查本地是否已有該 session metadata；若不足則呼叫 `GET /session/:id`。
4. 呼叫 `GET /session/:id/message`。
5. 將 messages 寫入 `messageBySession`。
6. 切換 route 至 `Thread State`。
7. 還原該 thread 的 `Thread Draft`。
8. 推送新的 `syncState(snapshot)`。

### Home -> New Thread

1. 使用者在 `Home State` 輸入 prompt。
2. webview 呼叫 `createThreadAndSend(input)`。
3. extension host 若 UI 選中的 model / reasoning 與當前 `configSnapshot` 不一致，先執行 `PATCH /config`。
4. 呼叫 `POST /session` 建立新 session。
5. 立即對新 session 呼叫 `POST /session/:id/message`。
6. 切換 UI 至該 thread。
7. assistant 串流回覆由 `session.status` 與 message events 驅動。

### Existing Thread Send

1. 使用者在 thread composer 輸入內容。
2. webview 呼叫 `sendMessage(sessionID, input)`。
3. extension host 若有待套用的 model / reasoning 變更，先執行 `PATCH /config`。
4. 呼叫 `POST /session/:id/message`。
5. 依 `message.updated`、`message.part.updated`、`session.status` 更新 thread。

### Streaming

- `message.updated`：同步 message metadata，確保順序與 message identity 正確。
- `message.part.updated`：將 `delta` 或最新 part 內容 merge 到 assistant response。
- `message.part.removed`：從對應 message 移除 part。
- `message.removed`：從對應 thread 移除 message。
- `session.status`：控制 `Send Button` 是否 disabled。
- `session.updated`：刷新 thread title 與 task list 的時間資訊。
- `session.created` / `session.deleted`：刷新首頁任務列表與 popup。

## Backend 能力限制與 v1 降級策略

### Model Selector

根據官方 issue，`opencode` HTTP API 目前無法可靠地在 session 或 message request 層級指定 provider / model，實際行為會回退到 server default model。

v1 規則如下：

- `Model Selector` 仍保留在 UI。
- 真正套用方式是送訊息前先 `PATCH /config` 更新全域 `model`。
- 此變更會影響 server 後續訊息，不是 thread-local 設定。
- `ComponentViewModelMapper` 必須把這項限制反映到 `BackendCapabilityVM`，避免實作者誤以為是 per-thread model。

### Reasoning Selector

v1 規則如下：

- `Reasoning Selector` 同樣透過 `PATCH /config` 套用。
- 若當前 model 不支援 reasoning 或無法穩定套用，控制項保留但顯示 disabled。
- UI 不應假裝已成功套用不支援的 reasoning level。

### question / permission flows

`question.asked` 與 `permission.asked` 雖然有官方 SSE 與 REST flow，但目前 `user_story.md` 與 `component_spec.md` 沒有對應 UI 元件，因此 v1 明確不支援。

v1 規則如下：

- extension host 收到 `question.asked` 或 `permission.asked` 時，不把事件導入 webview 新元件。
- host 轉成 `showBackendError(error)`。
- 錯誤訊息需明確表示「此互動流程不在 v1 支援範圍」。
- 不主動回覆 `/question` 或 `/permission` API。

### Task History Popup 搜尋

v1 規則如下：

- 搜尋只對本地 cached `Session[]` 做 client-side filter。
- 不額外引入 backend 搜尋 API。
- 不定義 server-side ranking、fuzzy search 或 pagination。

### Footer Placeholder

v1 規則如下：

- `Add Files Entry` 僅保留 UI 位置，不接 backend。
- `Permission Mode Control` 僅保留 UI 位置，不接 backend。
- `Usage Indicator` 明確標註目前無官方 API 對應，不建立假的資料管線。

## Backend Readiness 與啟動約束

v1 假設 extension 會在使用者本機啟動或連到本機 `opencode serve`，並遵守以下原則：

- 優先使用 loopback host，如 `127.0.0.1`
- 若需要保護 server，支援 `OPENCODE_SERVER_PASSWORD` / basic auth
- extension host 必須處理 server 不可用、啟動失敗、workspace 不一致與 SSE 中斷
- OpenAPI `/doc` 可作為人工檢視依據，但本文件不依賴 runtime 自動抽型別

補充：

- 本機檢查顯示 `opencode serve` 可啟動
- 但在本 workspace 直接打 `/doc` 曾出現 `DrizzleError`，因此 v1 不以 runtime 抓 `/doc` 作為啟動必要步驟

## 驗證與測試情境

### 啟動流程

- `opencode serve` 可連線時，extension 可以完成 bootstrap。
- `GET /global/health` 與 `GET /project/current` 成功後，首頁可顯示初始任務列表。
- `GET /event` 建立成功後，能持續接收 SSE 更新。

### Task List / History

- `GET /session` 的結果能同時餵給 `Task List` 與 `Task History Popup`。
- 搜尋僅過濾本地快取，不額外打 API。
- `session.created` / `session.deleted` 會即時反映到首頁與 popup。

### Thread Hydration

- 進入 thread 時先呼叫 `GET /session/:id/message`。
- 後續 SSE 事件更新同一份 `messageBySession` store。
- `Current Task Title` 可由 `GET /session/:id` 補足 metadata。

### 發送訊息

- 在 `Home State` 送出時，先 `POST /session`，再 `POST /session/:id/message`。
- 在 `Thread State` 送出時，只呼叫 `POST /session/:id/message`。
- `session.status=active` 時 `Send Button` 必須 disabled。

### 模型 / reasoning

- `Model Selector` 的選項來自 `GET /config/providers`。
- 送訊息前若 model 改變，先 `PATCH /config`。
- 不支援 reasoning 的 model 仍顯示 `Reasoning Selector`，但為 disabled。

### 降級情境

- 收到 `question.asked` 或 `permission.asked` 時，不會造成 webview crash。
- `Add Files Entry`、`Permission Mode Control`、`Usage Indicator` 在 v1 不會誤接不存在的 API。
- 若 `opencode serve` 健康檢查失敗或 SSE 中斷，extension host 可回報 backend error，而不是讓 UI 停在不一致狀態。

## 重要假設

- 本文件只設計 VS Code Extension v1，不設計 generic web client。
- Webview 不直接呼叫 `opencode serve`；所有 backend 互動都必須經過 extension host。
- `Home Draft`、`Thread Draft`、popup 開關、搜尋字串都屬於 extension 本地 state，不回寫到 `opencode`。
- `Task List` 與 `Task History Popup` 共用同一份 `Session[]` 快取。
- `Model Selector` / `Reasoning Selector` 在 v1 是全域 config workaround，不是 per-session 能力。
- `Usage Indicator` 在目前官方 docs 中沒有明確 API 對應，因此 v1 不建立 backend mapping。
