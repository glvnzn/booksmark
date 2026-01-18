import { chromeBookmarksService } from '../services/chrome-api';
import { openAIService } from '../services/openai-api';
import type { OrganizationPlan, FolderNode, OrganizationProgress } from '../types';

// Track current organization progress
let currentProgress: OrganizationProgress = {
  status: 'idle',
  progress: 0,
  message: '',
};

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((message: { type: string; apiKey?: string }, _sender, sendResponse) => {
  if (message.type === 'ORGANIZE_BOOKMARKS') {
    // Start background organization (don't wait for it)
    startBackgroundOrganization(message.apiKey!);
    // Immediately respond so popup doesn't block
    sendResponse({ success: true, started: true });
    return true;
  }

  if (message.type === 'GET_PROGRESS') {
    // Return current progress
    sendResponse(currentProgress);
    return true;
  }

  if (message.type === 'CANCEL_ORGANIZATION') {
    // Reset progress (cancellation)
    currentProgress = {
      status: 'idle',
      progress: 0,
      message: 'Cancelled by user',
    };
    sendResponse({ success: true });
    return true;
  }
});

/**
 * Update progress and notify any listeners
 */
function updateProgress(update: Partial<OrganizationProgress>) {
  currentProgress = { ...currentProgress, ...update };
  console.log('Progress update:', currentProgress);

  // Broadcast to all extension contexts
  chrome.runtime.sendMessage({
    type: 'PROGRESS_UPDATE',
    progress: currentProgress,
  }).catch(() => {
    // Ignore errors if no listeners (e.g., popup closed)
  });
}

/**
 * Show notification to user
 */
function showNotification(title: string, message: string, type: 'success' | 'error' | 'info' = 'info') {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icon.png') || '',
    title,
    message,
    priority: type === 'error' ? 2 : 1,
  }).catch(() => {
    // Fallback if notifications not available
    console.log(`Notification: ${title} - ${message}`);
  });
}

/**
 * Start background organization (non-blocking)
 */
async function startBackgroundOrganization(apiKey: string) {
  try {
    updateProgress({
      status: 'analyzing',
      progress: 5,
      message: 'Starting organization...',
    });

    showNotification(
      'Booksmark',
      'Starting bookmark organization. You can close this popup.',
      'info'
    );

    await handleOrganizeBookmarks(apiKey);

    updateProgress({
      status: 'complete',
      progress: 100,
      message: 'Organization complete!',
    });

    showNotification(
      'Organization Complete!',
      'Your bookmarks have been organized. Check the "🤖 AI Organized" folder.',
      'success'
    );
  } catch (error) {
    console.error('Background organization error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    updateProgress({
      status: 'error',
      progress: 0,
      message: 'Organization failed',
      error: errorMessage,
    });

    showNotification(
      'Organization Failed',
      errorMessage,
      'error'
    );
  }
}

/**
 * Main function to organize bookmarks using AI
 */
async function handleOrganizeBookmarks(apiKey: string) {
  // Initialize OpenAI service
  openAIService.initialize(apiKey);

  // Step 1: Fetch all bookmarks
  updateProgress({
    status: 'analyzing',
    progress: 10,
    message: 'Fetching bookmarks...',
  });

  console.log('Fetching bookmarks...');
  const bookmarks = await chromeBookmarksService.getAllBookmarks();

  if (bookmarks.length === 0) {
    throw new Error('No bookmarks found to organize');
  }

  console.log(`Found ${bookmarks.length} bookmarks`);

  // Step 2: Send to OpenAI for analysis
  updateProgress({
    status: 'analyzing',
    progress: 20,
    message: `Analyzing ${bookmarks.length} bookmarks with AI...`,
  });

  console.log('Analyzing bookmarks with AI...');
  const plan: OrganizationPlan = await openAIService.analyzeBookmarks(bookmarks);

  console.log('Organization plan received:', plan);

  // Step 3: Get the bookmark bar ID
  updateProgress({
    status: 'organizing',
    progress: 60,
    message: 'Creating folder structure...',
  });

  const bookmarkBarId = await chromeBookmarksService.getBookmarkBarId();

  // Step 4: Create "AI Organized" parent folder
  const aiOrgFolder = await chromeBookmarksService.createFolder(
    bookmarkBarId,
    '🤖 AI Organized'
  );

  console.log('Created AI Organized folder:', aiOrgFolder);

  // Step 5: Create folder structure
  updateProgress({
    status: 'organizing',
    progress: 70,
    message: 'Organizing bookmarks into folders...',
  });

  await createFolderStructure(
    plan.folderStructure,
    aiOrgFolder.id,
    bookmarks
  );

  console.log('Organization complete!');

  return {
    bookmarksOrganized: bookmarks.length,
    foldersCreated: countFolders(plan.folderStructure),
    categories: plan.categories.length,
  };
}

/**
 * Recursively create folder structure and move bookmarks
 */
async function createFolderStructure(
  folders: FolderNode[],
  parentId: string,
  allBookmarks: chrome.bookmarks.BookmarkTreeNode[]
): Promise<void> {
  for (const folder of folders) {
    // Create the folder
    const newFolder = await chromeBookmarksService.createFolder(
      parentId,
      folder.name
    );

    console.log(`Created folder: ${folder.name}`);

    // Move bookmarks to this folder
    if (folder.bookmarkIds && folder.bookmarkIds.length > 0) {
      for (const bookmarkId of folder.bookmarkIds) {
        try {
          await chromeBookmarksService.moveBookmark(bookmarkId, newFolder.id);
          console.log(`Moved bookmark ${bookmarkId} to ${folder.name}`);
        } catch (error) {
          console.warn(`Failed to move bookmark ${bookmarkId}:`, error);
        }
      }
    }

    // Recursively create subfolders
    if (folder.children && folder.children.length > 0) {
      await createFolderStructure(folder.children, newFolder.id, allBookmarks);
    }
  }
}

/**
 * Count total number of folders in the structure
 */
function countFolders(folders: FolderNode[]): number {
  let count = folders.length;
  for (const folder of folders) {
    if (folder.children) {
      count += countFolders(folder.children);
    }
  }
  return count;
}

// Log when service worker starts
console.log('Booksmark service worker initialized');
