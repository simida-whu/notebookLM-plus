# NotebookLM Chrome Extension - Technical Research

## 1. Page Architecture

| Item | Details |
|------|---------|
| **Framework** | Angular (uses `ng-tns-*` namespace, Material Design components) |
| **Root Element** | `<labs-tailwind-root>` → `<div class="app-body">` → `<notebook>` |
| **Layout** | Three-panel: `source-panel` / `chat-panel` / `studio-panel`, separated by draggable `panel-gutter` |
| **API Protocol** | Google `batchexecute` RPC (POST to `/_/LabsTailwindUi/data/batchexecute`) |
| **Auth** | Cookie-based + XSRF token (`at=` parameter in request body) |
| **Session Data** | `WIZ_global_data` object, `FdrFJe` = session ID, `SNlM0e` = XSRF token, `cfb2h` = build version |

## 2. Source Panel DOM Structure

```
section.source-panel
├── div.panel-header
│   └── h2.panel-header-content (title: "来源")
└── div.source-panel-content
    ├── button.add-source-button              (aria-label="添加来源")
    ├── div.source-discovery-container         (search: "在网络中搜索新来源")
    │   └── textarea.query-box-textarea
    ├── div.select-checkbox-all-sources-container
    │   └── mat-checkbox.select-checkbox-all-sources
    │       └── input[type="checkbox"]         (aria-label="选择所有来源")
    └── div.single-source-container × N        (each source card)
        ├── button.source-stretched-button     (aria-label = source title, click → detail view)
        ├── div.icon-and-menu-container
        │   ├── img (favicon URL or mat-icon "video_youtube")
        │   ├── button.source-item-more-button (aria-label="更多")
        │   └── mat-menu (context menu)
        ├── div.source-title-column
        │   └── div.source-title > span        (source title text)
        └── div.select-checkbox-container
            └── mat-checkbox.select-checkbox
                └── input[type="checkbox"]
```

### Source Detail View (after clicking a source)
- Panel class changes: adds `source-panel-view`
- Shows `source-guide-container` with AI-generated summary
- Has topic chips (e.g., "代理型人工智能威胁", "提示词注入攻击")
- Buttons: `collapse_content` (back to list), `open_in_new` (open in new tab)

## 3. Source Context Menu

Only two options:
- **移除来源** (Remove source) — icon: `delete`
- **重命名来源** (Rename source) — icon: `edit`

No search, sort, tag, or bulk operations available natively.

## 4. API / Network Protocol

### batchexecute RPC Pattern

All API calls use POST to:
```
/_/LabsTailwindUi/data/batchexecute?rpcids={rpcId}&source-path={path}&bl={buildVersion}&f.sid={sessionId}&hl={locale}&_reqid={reqCounter}&rt=c
```

Request body format:
```
f.req=[[["{rpcId}","{jsonParams}",null,"generic"]]]&at={xsrfToken}&
```

### Known RPC IDs

| RPC ID | Context | Purpose (inferred) |
|--------|---------|-------------------|
| `ZwVcOc` | Home page | List notebooks |
| `wXbhsf` | Home page | Get featured notebooks |
| `ub2Bae` | Home page | Unknown |
| `ozz5Z` | Both | Analytics/telemetry |
| `rLM1Ne` | Notebook | Load notebook data |
| `hPTbtc` | Notebook | Load sources list |
| `JFMDGd` | Notebook | Unknown |
| `sqTeoe` | Notebook | Unknown |
| `e3bVqc` | Notebook | Unknown |
| `gArtLc` | Notebook | Unknown |
| `tr032e` | Notebook | Unknown |
| `VfAZjd` | Notebook | Unknown |
| `cFji9` | Notebook | Unknown (called twice) |
| `khqZz` | Notebook | Unknown |
| `hizoJc` | Notebook | **Get source details** (params: `[[sourceId],[2],[2]]`) |

### Source ID Format
- UUID format: `63aa2880-9b6d-4dc4-98a8-326ca283731b`
- Notebook ID also UUID: `4640de39-bdfd-4ebb-9046-330bba90c9b9`
- Notebook URL pattern: `/notebook/{notebookId}`

### Checkbox Behavior
- Source checkboxes are **frontend-only state** — toggling does NOT trigger API calls
- They control whether a source is included in the chat context

## 5. Source Type Detection

| Type | Indicator |
|------|-----------|
| Web page | `img[src*="favicon"]` with URL: `google.com/s2/favicons?domain={url}&sz=32` |
| YouTube video | `mat-icon` with text `video_youtube` |

The favicon URL contains the original source URL, which can be extracted.

## 6. Key CSS Selectors for Extension

```css
/* Main containers */
.source-panel                          /* Source panel section */
.source-panel-content                  /* Scrollable source list area */
.panel-container                       /* All three panels wrapper */

/* Source cards */
.single-source-container               /* Individual source card */
.source-stretched-button               /* Clickable source button (has aria-label = title) */
.source-title                          /* Title display element */
.source-title span                     /* Title text */
.select-checkbox                       /* Individual source checkbox */
.select-checkbox-all-sources           /* Select-all checkbox */

/* Source actions */
.source-item-more-button               /* "More" menu trigger */
.add-source-button                     /* "Add source" button */
.query-box-textarea                    /* Source discovery search box */

/* Icons */
.icon-and-menu-container               /* Icon + menu wrapper */

/* Panel states */
.source-panel-view                     /* Added when viewing source detail */
```

## 7. Recommended Technical Approach

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Interaction** | DOM manipulation | batchexecute protocol is private/unstable; DOM selectors are clear and stable |
| **Injection** | Content script on `*://notebooklm.google.com/*` | Use `MutationObserver` to detect `.source-panel` appearance |
| **UI strategy** | Inject toolbar before source list; add tag badges on source cards | Blend with native UI, no separate panel |
| **Data storage** | `chrome.storage.local` keyed by `notebookId` | Tags/status are extension-only data |
| **Source ID** | Extract from `aria-label` or favicon URL | Simpler than intercepting batchexecute |
| **Source title** | `.source-title span` text content | Reliable and simple |

## 8. Gaps (Native Features NOT Available)

- No search/filter within source list
- No sort options (alphabetical, date, type)
- No tagging or categorization
- No bulk operations (only select-all checkbox for chat context)
- No source status tracking (read/unread/important)
- No cross-notebook source management

These gaps define our extension's core value proposition.

---

*Research date: 2026-04-05*
*NotebookLM build: boq_labs-tailwind-frontend_20260402.11_p0*
