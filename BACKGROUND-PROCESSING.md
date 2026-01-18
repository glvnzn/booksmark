# Background Processing Feature

## Overview

Booksmark now runs organization tasks in the background, allowing you to close the popup and continue using Chrome while your bookmarks are being organized.

## How It Works

### 1. **Non-Blocking Execution**
- When you click "Start Organizing", the process starts immediately in the service worker
- The popup responds instantly and doesn't freeze or block
- You can close the popup at any time

### 2. **Real-time Progress Updates**
- The service worker broadcasts progress updates to the popup
- If the popup is open, you see live progress
- If you close and reopen the popup, it automatically resumes showing current progress

### 3. **Browser Notifications**
- You receive a notification when organization starts
- Another notification when it completes successfully
- Error notifications if something goes wrong
- All notifications work even if the popup is closed

### 4. **Progress Persistence**
- Progress is tracked in the service worker's memory
- Reopening the popup shows the current state
- Progress polling ensures UI stays in sync

## User Experience

### Starting Organization
1. Click "Start Organizing"
2. See initial progress message
3. Green banner appears: "Running in background!"
4. Browser notification: "Starting bookmark organization..."

### During Organization
- **Popup open**: See real-time progress bar and status messages
- **Popup closed**: Process continues uninterrupted
- **Reopen popup**: Automatically shows current progress
- Progress updates every 2 seconds when active

### Completion
- Browser notification with success/error message
- Progress shows "Complete" with 100%
- Check bookmark bar for "🤖 AI Organized" folder

## Technical Implementation

### Service Worker (`service-worker.ts`)

**Message Types:**
- `ORGANIZE_BOOKMARKS` - Start background organization
- `GET_PROGRESS` - Query current progress
- `CANCEL_ORGANIZATION` - Cancel ongoing process (future)
- `PROGRESS_UPDATE` - Broadcast progress to popup

**Progress Tracking:**
```typescript
{
  status: 'idle' | 'analyzing' | 'organizing' | 'complete' | 'error',
  progress: 0-100,
  message: string,
  error?: string
}
```

**Key Functions:**
- `startBackgroundOrganization()` - Orchestrates the background process
- `updateProgress()` - Updates state and broadcasts to listeners
- `showNotification()` - Sends browser notifications
- `handleOrganizeBookmarks()` - Core organization logic

### Popup Component (`BookmarkOrganizer.tsx`)

**Features:**
- Progress listener for real-time updates
- Polling mechanism for when popup reopens
- Visual indicators (spinner, progress bar, status banners)
- Cleanup on unmount

**UI States:**
- Idle: Ready to organize
- Analyzing: Fetching bookmarks, calling AI
- Organizing: Creating folders, moving bookmarks
- Complete: Success message
- Error: Error details displayed

## Notifications Permission

The extension now requests `notifications` permission to send browser notifications. This allows you to:
- Be notified when organization starts
- Know when it completes (even if popup is closed)
- Receive error alerts

## Benefits

✅ **Non-blocking** - Use Chrome normally while organizing
✅ **Flexible** - Close/reopen popup without interrupting
✅ **Transparent** - Always know what's happening
✅ **Reliable** - Continues even if popup crashes
✅ **User-friendly** - Clear visual and notification feedback

## Future Enhancements

- [ ] Pause/resume capability
- [ ] Cancel ongoing organization
- [ ] Batch processing for large collections (>150 bookmarks)
- [ ] Progress persistence across browser restarts
- [ ] Detailed activity log
- [ ] Retry failed operations

## Troubleshooting

### Popup not showing progress
- Close and reopen the popup - it will sync automatically
- Check service worker console for errors
- Verify notifications permission is granted

### No notifications appearing
- Check Chrome settings: `chrome://settings/content/notifications`
- Ensure the extension has notification permissions
- Check if "Do Not Disturb" is enabled (macOS/Windows)

### Organization seems stuck
- Check service worker console: `chrome://extensions/` → Details → Inspect service worker
- Look for API errors or network issues
- Verify OpenAI API key is valid and has credits

---

**Note**: Background processing requires the service worker to stay active. Chrome may pause inactive service workers after ~30 seconds of inactivity, but active tasks (like API calls) keep it alive.
