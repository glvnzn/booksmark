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
 * Main function to organize bookmarks using AI with batch processing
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
  const allBookmarks = await chromeBookmarksService.getAllBookmarks();

  if (allBookmarks.length === 0) {
    throw new Error('No bookmarks found to organize');
  }

  console.log(`Found ${allBookmarks.length} bookmarks`);

  const BATCH_SIZE = 150;
  const totalBatches = Math.ceil(allBookmarks.length / BATCH_SIZE);
  const mergedFolders = new Map<string, FolderNode>(); // Track folders across batches

  console.log(`Processing ${totalBatches} batches of up to ${BATCH_SIZE} bookmarks each`);

  // Process each batch
  for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
    const start = batchIndex * BATCH_SIZE;
    const end = Math.min(start + BATCH_SIZE, allBookmarks.length);
    const batchBookmarks = allBookmarks.slice(start, end);

    // Step 2: Send batch to OpenAI for analysis
    const analyzeProgress = 20 + (batchIndex / totalBatches) * 30;
    updateProgress({
      status: 'analyzing',
      progress: analyzeProgress,
      message: `Analyzing batch ${batchIndex + 1}/${totalBatches} (${batchBookmarks.length} bookmarks)...`,
    });

    console.log(`Analyzing batch ${batchIndex + 1}/${totalBatches} (${start}-${end})...`);
    const plan: OrganizationPlan = await openAIService.analyzeBookmarks(batchBookmarks);

    console.log(`Batch ${batchIndex + 1} plan received:`, plan);

    // Filter out and flatten any "AI Organized" wrapper folders that GPT might have created
    let filteredFolders = plan.folderStructure.filter(
      folder => !folder.name.toLowerCase().includes('ai organized')
    );

    // Check if there's only one folder at root level - if so, it might be a wrapper, extract its children
    if (filteredFolders.length === 1 && filteredFolders[0].children && filteredFolders[0].children.length > 0) {
      const singleFolder = filteredFolders[0];
      // If this folder has no bookmarks but has children, it's likely a wrapper
      if (!singleFolder.bookmarkIds || singleFolder.bookmarkIds.length === 0) {
        console.log(`Detected wrapper folder "${singleFolder.name}", extracting children...`);
        filteredFolders = singleFolder.children || [];
      }
    }

    if (filteredFolders.length === 0) {
      console.warn(`Batch ${batchIndex + 1} did not generate valid folders, skipping...`);
      continue;
    }

    // Merge folders from this batch with existing folders
    for (const folder of filteredFolders) {
      if (mergedFolders.has(folder.name)) {
        // Folder exists, merge bookmark IDs
        const existing = mergedFolders.get(folder.name)!;
        existing.bookmarkIds = [...(existing.bookmarkIds || []), ...(folder.bookmarkIds || [])];
        // Merge children (simple approach: add all children)
        if (folder.children && folder.children.length > 0) {
          existing.children = [...(existing.children || []), ...folder.children];
        }
      } else {
        // New folder, add it
        mergedFolders.set(folder.name, folder);
      }
    }
  }

  // Convert merged folders map back to array
  const finalFolderStructure = Array.from(mergedFolders.values());

  if (finalFolderStructure.length === 0) {
    throw new Error('AI did not generate any valid folder structure across all batches');
  }

  console.log(`Merged folder structure from ${totalBatches} batches:`, finalFolderStructure);

  // Step 3: Get the bookmark bar ID
  updateProgress({
    status: 'organizing',
    progress: 60,
    message: 'Creating folder structure...',
  });

  const bookmarkBarId = await chromeBookmarksService.getBookmarkBarId();

  // Step 4: Get or create "AI Organized" parent folder (prevent duplicates)
  let aiOrgFolder = await chromeBookmarksService.findFolderByName(
    bookmarkBarId,
    '🤖 AI Organized'
  );

  if (aiOrgFolder) {
    // Folder exists - clear its contents to reorganize fresh
    console.log('Found existing AI Organized folder, clearing contents...');
    updateProgress({
      status: 'organizing',
      progress: 65,
      message: 'Clearing existing organization...',
    });

    // Remove all children from the existing folder
    const children = await new Promise<chrome.bookmarks.BookmarkTreeNode[]>((resolve) => {
      chrome.bookmarks.getChildren(aiOrgFolder!.id, resolve);
    });

    for (const child of children) {
      try {
        await chromeBookmarksService.removeTree(child.id);
      } catch (error) {
        console.warn('Failed to remove child:', error);
      }
    }
  } else {
    // Create new folder
    aiOrgFolder = await chromeBookmarksService.createFolder(
      bookmarkBarId,
      '🤖 AI Organized'
    );
    console.log('Created new AI Organized folder:', aiOrgFolder);
  }

  // Step 5: Create folder structure
  updateProgress({
    status: 'organizing',
    progress: 70,
    message: 'Organizing bookmarks into folders...',
  });

  await createFolderStructure(
    finalFolderStructure,
    aiOrgFolder.id,
    allBookmarks
  );

  // Step 6: Clean up empty/orphaned folders
  updateProgress({
    status: 'organizing',
    progress: 90,
    message: 'Cleaning up empty folders...',
  });

  console.log('Cleaning up empty folders...');
  const removedCount = await chromeBookmarksService.removeEmptyFolders();
  console.log(`Removed ${removedCount} empty folders`);

  console.log('Organization complete!');

  return {
    bookmarksOrganized: allBookmarks.length,
    foldersCreated: countFolders(finalFolderStructure),
    categories: mergedFolders.size,
    emptyFoldersRemoved: removedCount,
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
