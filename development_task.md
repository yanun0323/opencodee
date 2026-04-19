# VS Code Extension v1 Task Breakdown

## Purpose

This document breaks [development_plan.md](/Users/Shared/Project/product/opencodee/development_plan.md) into implementation-ready tasks for VS Code Extension v1. Each task is intended to be small enough for assignment, review, and incremental delivery.

## Task List

### TASK-01 Extension Scaffold and Build Setup

- Goal: Create the minimal extension and webview project skeleton.
- Scope:
  - Create the TypeScript extension entrypoint.
  - Create the webview HTML shell and asset loading path.
  - Set up Bun-based scripts for build and development.
  - Add shared folder structure for `src/extension`, `src/webview`, and `src/shared`.
- Depends on: none
- Outputs:
  - Bootable VS Code extension scaffold.
  - Webview panel opens successfully.
- Acceptance:
  - Extension activates without runtime errors.
  - Webview panel renders a placeholder shell.

### TASK-02 Shared Contracts and View Models

- Goal: Lock the shared interfaces used by the extension host and webview.
- Scope:
  - Implement `bridge-contract.ts`.
  - Implement `view-models.ts`.
  - Define command payloads and `syncState` / `showBackendError` payloads.
- Depends on: `TASK-01`
- Outputs:
  - Stable shared contracts for host/webview communication.
- Acceptance:
  - Both host and webview compile against the same shared types.
  - Contract names match `development_spec.md`.

### TASK-03 Serve Process Manager and Backend Bootstrap

- Goal: Start or connect to `opencode serve` and complete backend readiness checks.
- Scope:
  - Implement `ServeProcessManager`.
  - Run `GET /global/health`.
  - Run `GET /project/current`.
  - Handle workspace mismatch and startup failures.
- Depends on: `TASK-01`
- Outputs:
  - Managed `opencode serve` lifecycle.
  - Backend readiness state available to the extension host.
- Acceptance:
  - Extension can connect to a running server or start one.
  - Bootstrap failures surface through host-level error handling.

### TASK-04 HTTP Client and Event Subscriber

- Goal: Implement all low-level transport primitives for REST and SSE.
- Scope:
  - Implement `ServeHttpClient`.
  - Implement `ServeEventSubscriber`.
  - Add timeout, auth header, and reconnection handling.
  - Enforce a single active `GET /event` subscription.
- Depends on: `TASK-02`, `TASK-03`
- Outputs:
  - Reusable REST client.
  - Reusable SSE subscriber with lifecycle controls.
- Acceptance:
  - REST calls can hit the required bootstrap endpoints.
  - SSE subscription is single-instance and reconnect-safe.

### TASK-05 Session and Config Repositories

- Goal: Build the first normalized stores needed for the home screen.
- Scope:
  - Implement `SessionRepository`.
  - Implement `ConfigRepository`.
  - Cache `GET /session`, `GET /session/status`, `GET /config`, and `GET /config/providers`.
  - Normalize data for `TaskSummaryVM`, `ModelOptionVM`, and `ReasoningOptionVM`.
- Depends on: `TASK-04`
- Outputs:
  - Session cache.
  - Config cache.
- Acceptance:
  - Home screen snapshot can be produced from repository data.
  - Task list and config state are available without direct webview API calls.

### TASK-06 Webview State Core

- Goal: Implement webview-local state that must never be stored in `opencode`.
- Scope:
  - Implement route state for `Home State` and `Thread State`.
  - Implement `Home Draft`.
  - Implement per-thread `Thread Draft`.
  - Implement `Task History Popup State`.
  - Implement local search query and selection state.
- Depends on: `TASK-01`, `TASK-02`
- Outputs:
  - Stable client-side state container for webview-only data.
- Acceptance:
  - Route changes do not lose drafts.
  - Popup state is shared across all history entry points.

### TASK-07 Bootstrap Snapshot and Home Screen UI

- Goal: Render the initial home screen from backend data.
- Scope:
  - Implement `ComponentViewModelMapper`.
  - Implement `webview-bridge.ts`.
  - Render `Header Container`, `Home Title Area`, `Task List`, `Task Row`, `Relative Time Display`, and base `Composer`.
  - Push initial `syncState(snapshot)` to the webview.
- Depends on: `TASK-05`, `TASK-06`
- Outputs:
  - Working home screen.
- Acceptance:
  - Home screen shows the task list from `GET /session`.
  - Webview never calls backend directly.

### TASK-08 History Popup and Navigation

- Goal: Complete task history popup behavior and route transitions to existing threads.
- Scope:
  - Implement `History Button`, `View All Entry`, `Task History Popup`, `Search Input`, `Search Result List`, and `Popup Task Row`.
  - Implement local filter behavior for cached sessions.
  - Implement `openThread(sessionID)` route transition.
  - Implement `Back To Home Button` and `New Chat Button`.
- Depends on: `TASK-07`
- Outputs:
  - Shared task history popup.
  - Existing thread navigation flow.
- Acceptance:
  - `History Button` and `View All Entry` open the same popup state.
  - Selecting any task opens the correct thread context.
  - Returning home restores `Home Draft`.

### TASK-09 Thread Repository and Initial Thread Hydration

- Goal: Build normalized thread storage and load existing thread content.
- Scope:
  - Implement `ThreadRepository`.
  - Fetch `GET /session/:id` and `GET /session/:id/message`.
  - Normalize messages and message parts into `MessageVM` and `CodeBlockVM`.
  - Hydrate `Current Task Title` and initial thread content.
- Depends on: `TASK-08`
- Outputs:
  - Existing thread load path.
  - Initial message normalization.
- Acceptance:
  - Opening a thread shows its title and message history.
  - Message data is normalized before rendering.

### TASK-10 Thread Rendering and Streaming Merge

- Goal: Render thread UI and apply live updates from SSE.
- Scope:
  - Render `Chat Thread`, `User Message Bubble`, `Assistant Response Bubble`, `Code Block`, `Code Block Header`, and `Bubble Toolbar`.
  - Consume `message.updated`, `message.part.updated`, `message.part.removed`, `message.removed`, `session.updated`, `session.created`, `session.deleted`, and `session.status`.
  - Merge streaming parts into rendered assistant output.
- Depends on: `TASK-09`
- Outputs:
  - Fully rendered thread view.
  - Live assistant streaming updates.
- Acceptance:
  - Existing content loads before streaming begins.
  - Streaming updates append or revise the correct message parts.
  - Session updates refresh title and list metadata.

### TASK-11 Composer Send Flows and Keyboard Behavior

- Goal: Implement message sending for both home and thread contexts.
- Scope:
  - Render and wire `Editable Input` and `Send Button`.
  - Implement `Return` send and `Shift+Return` newline behavior.
  - Implement `createThreadAndSend(input)`.
  - Implement `sendMessage(sessionID, input)`.
  - Call `POST /session` and `POST /session/:id/message` in the correct order.
- Depends on: `TASK-10`
- Outputs:
  - New-thread send flow.
  - Existing-thread send flow.
- Acceptance:
  - Home send creates a session and sends the first message.
  - Thread send appends to the current thread only.
  - Keyboard behavior matches `user_story.md`.

### TASK-12 Streaming Lock and Draft Persistence

- Goal: Enforce `Streaming Response State` behavior and preserve drafts across navigation.
- Scope:
  - Disable send while `session.status=active`.
  - Restore `Thread Draft` when reopening a thread.
  - Restore `Home Draft` when returning home.
  - Ensure state transitions never overwrite the wrong draft.
- Depends on: `TASK-11`
- Outputs:
  - Stable draft lifecycle.
  - Correct send-lock behavior during streaming.
- Acceptance:
  - Send is blocked during active streaming.
  - Drafts survive route changes and thread switches.

### TASK-13 Model and Reasoning Controls

- Goal: Implement model and reasoning UI using the global config workaround.
- Scope:
  - Render `Model Selector`, `Model Dropdown`, `Reasoning Selector`, and `Reasoning Dropdown`.
  - Implement `CapabilityRegistry`.
  - Keep model/reasoning selection in UI state until send time.
  - Apply `PATCH /config` before send when selected values differ from current config.
  - Disable reasoning when unsupported by the selected model.
- Depends on: `TASK-05`, `TASK-11`
- Outputs:
  - Working model/reasoning controls.
  - Global config workaround flow.
- Acceptance:
  - Model list comes from `GET /config/providers`.
  - Current config comes from `GET /config`.
  - Unsupported reasoning stays visible but disabled.
  - The implementation does not pretend model selection is thread-local.

### TASK-14 Copy Actions, Placeholder Components, and Error Fallbacks

- Goal: Finish v1-safe behavior for copy actions, placeholders, and unsupported backend flows.
- Scope:
  - Implement `Message Copy Action`.
  - Implement `Code Copy Action`.
  - Keep `Settings Button`, `Add Files Entry`, `Permission Mode Control`, and `Usage Indicator` as non-functional placeholders.
  - Convert `question.asked` and `permission.asked` into `showBackendError(error)`.
  - Handle SSE disconnects, backend bootstrap errors, and unsupported flow errors.
- Depends on: `TASK-10`, `TASK-11`, `TASK-13`
- Outputs:
  - Complete v1-safe error and placeholder behavior.
- Acceptance:
  - Copy actions only copy the intended content.
  - Placeholder components never call unsupported APIs.
  - Unsupported backend interaction flows do not crash the webview.

## Suggested Execution Order

1. `TASK-01`
2. `TASK-02`
3. `TASK-03`
4. `TASK-04`
5. `TASK-05`
6. `TASK-06`
7. `TASK-07`
8. `TASK-08`
9. `TASK-09`
10. `TASK-10`
11. `TASK-11`
12. `TASK-12`
13. `TASK-13`
14. `TASK-14`

## Parallelization Notes

- `TASK-02` can start once the scaffold exists.
- `TASK-06` can run in parallel with `TASK-03` to `TASK-05`.
- `TASK-08` UI work can partially overlap with `TASK-09` repository work after contracts are stable.
- `TASK-14` should wait until the main happy path is complete.

## Done Criteria for v1

v1 is ready only when all tasks below are complete:

- `TASK-07`
- `TASK-08`
- `TASK-10`
- `TASK-11`
- `TASK-12`
- `TASK-13`
- `TASK-14`

The following remain intentionally out of scope for v1:

- Settings functionality
- Add-files functionality
- Permission mode configuration UI
- Usage indicator backend mapping
- Interactive handling for `question.asked` and `permission.asked`
