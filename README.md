# NotebookLM+

A Chrome extension that enhances [NotebookLM](https://notebooklm.google.com) with powerful source management tools — search, tags, sort, and batch operations.

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-green)
![License: MIT](https://img.shields.io/badge/License-MIT-blue)

## Features

### Search & Filter
- Full-text search across source titles and tag names
- `tag:name` syntax for quick tag filtering
- Tag filter dropdown with multi-select (AND logic)
- Active filter chips with one-click removal
- Real-time match count display

### Tag System
- Create, edit, and delete custom tags with color coding
- Multi-tag support per source
- Inline tag input with autocomplete
- Tag manager overlay for bulk tag management
- 16 modern color presets

### Sort
- Sort by name, type, or time added
- Click to cycle: ascending / descending / default
- Visual direction indicators

### Batch Operations
- Batch add/remove tags on selected sources
- Batch clear all tags
- Batch delete sources (with two-click safety confirmation)
- Real-time selected source count on batch button

### UI/UX
- Dark mode support (auto via `prefers-color-scheme`)
- Bilingual interface (English / Chinese, switchable via popup)
- Native Material Design style matching NotebookLM's UI
- Smooth card filter animations
- Loading feedback for bulk operations
- Smart dropdown positioning (viewport boundary detection)

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked** and select the `src/` directory
5. Navigate to [notebooklm.google.com](https://notebooklm.google.com) and open a notebook

## Usage

Once installed, the extension injects a search toolbar above the source list:

```
[Search sources...                          ] [x]
[Filter] [Sort] [Batch]                     count
```

- **Search** — type to filter sources by title or tag name
- **Filter** — click to filter by specific tags
- **Sort** — click to sort by name / type / time (click again to reverse, again to reset)
- **Batch** — select sources via checkboxes, then click Batch to add/remove tags or delete

### Adding Tags
Click the `+` button on any source card to add tags. Type a tag name — existing tags appear in autocomplete, or create a new one.

### Managing Tags
Click **Filter** > **Manage tags...** to open the tag manager. Here you can rename tags, change colors, or delete tags.

### Language
Click the extension icon in the Chrome toolbar to switch between English and Chinese.

## Architecture

```
src/
├── manifest.json              # Chrome Extension Manifest V3
├── background/
│   └── service-worker.js      # Background service worker
├── content/
│   ├── observer.js            # MutationObserver for SPA detection
│   ├── index.js               # Entry point & orchestration
│   ├── search.js              # Search, filter, sort, batch operations
│   ├── search.css
│   ├── tags.js                # Tag rendering on source cards
│   ├── tags.css
│   ├── tag-manager.js         # Tag management overlay
│   └── tag-manager.css
├── popup/
│   ├── popup.html             # Extension popup (language settings)
│   └── popup.js
├── storage/
│   └── store.js               # chrome.storage.local CRUD layer
├── utils/
│   ├── dom.js                 # DOM selectors & source data extraction
│   └── i18n.js                # Bilingual string table (EN/ZH)
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### Key Technical Decisions

- **Pure DOM manipulation** — no API calls to NotebookLM's backend, works entirely through the frontend DOM
- **No build toolchain** — plain JavaScript, no bundler or transpiler needed
- **Global namespace** — all modules share `window.__NBLM` (no ES modules in content scripts)
- **chrome.storage.local** — data keyed by notebook ID, tags separate from source assignments
- **MutationObserver** — handles SPA navigation and source list changes with throttling
- **CSS custom properties** — all colors use `var(--nblm-*)` for dark mode support

## Performance

- **Batch storage I/O** — bulk tag operations use single read + single write instead of N round-trips
- **Search debounce** — 150ms debounce on search input with 2-second data cache
- **Incremental tag rendering** — fingerprint-based skip for unchanged cards
- **Observer throttling** — MutationObserver callbacks throttled to 200ms intervals

## Contributing

Contributions are welcome! Please open an issue or pull request.

## License

[MIT](LICENSE)
