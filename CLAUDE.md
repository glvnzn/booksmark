# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Booksmark is a Chrome extension (Manifest V3) that uses OpenAI's GPT-4 to intelligently analyze and organize bookmarks into meaningful folders and categories. Built with React 19, TypeScript, Vite, and Tailwind CSS.

## Development Commands

### Essential Commands
- `npm install` - Install all dependencies
- `npm run dev` - Start Vite dev server with hot reload
- `npm run build` - Build extension to `dist/` (runs type check + bundle)
- `npm run lint` - Run ESLint on TypeScript files
- `npm run preview` - Preview production build locally

### Testing the Extension
1. Run `npm run build` to build to `dist/`
2. Load `dist/` folder in Chrome at `chrome://extensions/` (Enable Developer mode → Load unpacked)
3. For development: Use `npm run dev`, then reload extension in Chrome after changes

### Debugging
- **Popup debugging**: Right-click extension icon → Inspect popup
- **Service worker debugging**: `chrome://extensions/` → Details → Inspect views: service worker
- **Check service worker logs**: All background processing logs appear in service worker console

## Architecture

### Non-Blocking Background Processing Model

The extension uses a **message-based architecture** where the popup UI and background service worker communicate asynchronously:

```
Popup (React UI)
    ↓ chrome.runtime.sendMessage('ORGANIZE_BOOKMARKS')
Service Worker (Background)
    ↓ Immediately responds (non-blocking)
    ↓ Executes async organization
    ↓ Broadcasts PROGRESS_UPDATE messages
Popup (if open) receives updates
```

**Key insight**: The service worker responds immediately when receiving `ORGANIZE_BOOKMARKS`, then executes the actual organization asynchronously. This prevents popup blocking and allows users to close the popup while organization continues in the background.

### Message Types (Service Worker ↔ Popup)

- `ORGANIZE_BOOKMARKS` - Trigger background organization (popup → service worker)
- `GET_PROGRESS` - Query current progress (popup → service worker)
- `PROGRESS_UPDATE` - Broadcast progress updates (service worker → popup)
- `CANCEL_ORGANIZATION` - Cancel ongoing process (popup → service worker, currently resets state)

### Service Layer Pattern

Two main services abstract external APIs:

1. **ChromeBookmarksService** ([src/services/chrome-api.ts](src/services/chrome-api.ts))
   - Wraps Chrome's callback-based Bookmarks API with Promises
   - Methods: `getAllBookmarks()`, `createFolder()`, `moveBookmark()`, `getBookmarkBarId()`, etc.
   - All methods return Promises for async/await usage

2. **OpenAIService** ([src/services/openai-api.ts](src/services/openai-api.ts))
   - Handles OpenAI API integration with `dangerouslyAllowBrowser: true` (required for extensions)
   - `analyzeBookmarks()` - Sends bookmark data to GPT-4, receives organization plan
   - Uses `response_format: { type: 'json_object' }` to enforce valid JSON responses
   - **Token limit**: Processes max 150 bookmarks to avoid token constraints

### Organization Flow

1. **User clicks "Start Organizing"** in [BookmarkOrganizer.tsx](src/components/BookmarkOrganizer.tsx)
2. **Popup sends message** to service worker with API key
3. **Service worker** ([src/background/service-worker.ts](src/background/service-worker.ts)):
   - Fetches all bookmarks via ChromeBookmarksService
   - Limits to 150 bookmarks
   - Sends to OpenAI via OpenAIService
   - Receives `OrganizationPlan` (categories + folder structure)
   - Creates "🤖 AI Organized" parent folder in bookmark bar
   - Recursively creates folders and moves bookmarks
   - Updates progress after each step
   - Sends browser notifications (start, complete, error)
4. **Popup updates UI** in real-time via message listener + polling (2s interval)

### Progress Tracking

The service worker maintains a `currentProgress` object:

```typescript
{
  status: 'idle' | 'analyzing' | 'organizing' | 'complete' | 'error',
  progress: 0-100,
  message: string,
  error?: string
}
```

Updates are broadcast via `chrome.runtime.sendMessage()` and stored in service worker memory. When popup reopens, it polls for current progress via `GET_PROGRESS` message.

## Key Files and Responsibilities

- [src/App.tsx](src/App.tsx) - Root component, manages API key state, routes to ApiKeySetup or BookmarkOrganizer
- [src/components/ApiKeySetup.tsx](src/components/ApiKeySetup.tsx) - API key configuration UI, validates and stores in Chrome local storage
- [src/components/BookmarkOrganizer.tsx](src/components/BookmarkOrganizer.tsx) - Main UI, displays progress, sends organization messages, listens for updates
- [src/background/service-worker.ts](src/background/service-worker.ts) - Background orchestrator, handles all organization logic, broadcasts progress
- [src/services/chrome-api.ts](src/services/chrome-api.ts) - Chrome Bookmarks API wrapper (Promise-based)
- [src/services/openai-api.ts](src/services/openai-api.ts) - OpenAI integration, bookmark analysis
- [src/types/index.ts](src/types/index.ts) - Centralized TypeScript types (BookmarkTreeNode, OrganizationPlan, FolderNode, OrganizationProgress, etc.)
- [manifest.json](manifest.json) - Chrome extension manifest, defines permissions (bookmarks, storage, notifications), popup, service worker
- [vite.config.ts](vite.config.ts) - Vite config with React plugin and `@crxjs/vite-plugin` for extension support

## Build Configuration

- **TypeScript**: Compiles to ES2022, strict mode enabled
- **Vite**: Bundles using Rollup, `@crxjs/vite-plugin` handles manifest and extension packaging
- **CSS**: Tailwind CSS processed via PostCSS with autoprefixer
- **Output**: `dist/` folder (ready to load in Chrome)

## AI Integration Details

### OpenAI API Usage

- **Model**: `gpt-4-turbo-preview` (fallback: `gpt-3.5-turbo` for folder name suggestions)
- **Max tokens**: 4000 for organization plan responses
- **Temperature**: 0.5 for balanced creativity/consistency
- **Prompt structure**: See [src/services/openai-api.ts:52-69](src/services/openai-api.ts#L52-L69)
  - Asks for categories (Work, Learning, Entertainment, Shopping, etc.)
  - Requests hierarchical folder structure
  - Response must be valid JSON with `categories` and `folderStructure` arrays

### Batch Processing for Large Collections

The extension now supports **batch processing** to handle large bookmark collections that exceed token limits:

- **Batch size**: 150 bookmarks per batch ([src/services/openai-api.ts:38](src/services/openai-api.ts#L38))
- **Automatic batching**: If you have 494 bookmarks, the system processes them in 4 batches (150 + 150 + 150 + 44)
- **Folder merging**: Folders with the same name from different batches are automatically merged
- **Progress tracking**: Shows current batch number (e.g., "Analyzing batch 2/4...")
- **Implementation**: See [src/background/service-worker.ts:124-203](src/background/service-worker.ts#L124-L203)

**How it works**:
1. Fetches all bookmarks
2. Splits into batches of 150
3. Sends each batch to GPT-4 separately
4. Merges folder structures (combining bookmarks with same category names)
5. Creates unified folder structure in "🤖 AI Organized"

### JSON Response Validation

The service validates that AI responses contain required fields ([src/services/openai-api.ts:107-109](src/services/openai-api.ts#L107-L109)). Parse errors are caught and logged with the raw content for debugging.

## Chrome Extension Specifics

### Manifest V3 Features
- **Service worker**: Replaces background pages (V2), uses [src/background/service-worker.ts](src/background/service-worker.ts)
- **Permissions**: `bookmarks`, `storage`, `notifications`
- **Host permissions**: `https://api.openai.com/*` (required for OpenAI API calls)
- **Action**: Popup defined in `index.html`

### Browser APIs Used
- `chrome.bookmarks.*` - Read, create, move bookmarks and folders
- `chrome.storage.local` - Store API key persistently (encrypted by Chrome)
- `chrome.runtime.sendMessage()` - Message passing between popup and service worker
- `chrome.notifications.create()` - Show browser notifications (even when popup closed)

### Service Worker Lifecycle
Chrome may pause inactive service workers after ~30 seconds, but active tasks (like API calls) keep it alive. The current implementation relies on continuous async operations during organization to maintain worker activity.

## Common Development Patterns

### Making Changes to Organization Logic
1. Service worker changes require extension reload in Chrome
2. Test by opening service worker console (`chrome://extensions/` → Inspect service worker)
3. All `console.log()` statements in service-worker.ts appear in service worker console

### Modifying AI Prompts
Edit the prompt in [src/services/openai-api.ts:52-69](src/services/openai-api.ts#L52-L69). Changes to prompt structure may require adjusting response validation logic at [src/services/openai-api.ts:107-109](src/services/openai-api.ts#L107-L109).

### Adding New Progress Steps
1. Update `OrganizationProgress` type in [src/types/index.ts](src/types/index.ts) if adding new status values
2. Call `updateProgress()` in [src/background/service-worker.ts](src/background/service-worker.ts) with new status/message
3. UI in [src/components/BookmarkOrganizer.tsx](src/components/BookmarkOrganizer.tsx) automatically reflects changes

### Debugging JSON Parse Errors
If you see "SyntaxError: Unterminated string in JSON", this typically indicates:
1. OpenAI returned invalid JSON (check service worker console for raw response)
2. Response exceeds `max_tokens` and was truncated
3. Prompt needs adjustment to force better JSON formatting

The error mentioned in your initial message likely comes from the OpenAI response being malformed. Check [src/services/openai-api.ts:95-104](src/services/openai-api.ts#L95-L104) for the parsing logic and logging.

## Type System

All types defined in [src/types/index.ts](src/types/index.ts):
- `BookmarkTreeNode` - Chrome bookmark structure (extends `chrome.bookmarks.BookmarkTreeNode`)
- `BookmarkCategory` - AI-generated category with bookmark IDs
- `OrganizationPlan` - Complete plan with categories and folder structure
- `FolderNode` - Hierarchical folder representation with children
- `OrganizationProgress` - Progress tracking state
- `AppSettings` - Extension settings (API key)

## Testing

**Current status**: No formal testing framework configured (no Jest, Vitest, etc.)

**Manual testing approach**:
- Load extension in Chrome and test UI interactions
- Monitor service worker console for background processing logs
- Use browser DevTools for popup debugging
- ESLint catches syntax/type errors during development

## Known Limitations

1. **No undo/rollback**: Once bookmarks are moved, changes are permanent
2. **No cancellation**: `CANCEL_ORGANIZATION` message only resets state, doesn't stop ongoing API calls
3. **Service worker persistence**: Progress lost if browser restarts during organization
4. **No preview mode**: Users can't preview organization before applying
5. **Simple folder merging**: Batches merge folders by name only; subfolder structures may vary across batches

## Future Enhancement Considerations

See [BACKGROUND-PROCESSING.md:106-112](BACKGROUND-PROCESSING.md#L106-L112) and [README.md:157-165](README.md#L157-L165) for planned features (pause/resume, batch processing, undo, duplicate detection, etc.).
