import { useState, useEffect } from 'react';
import type { OrganizationProgress } from '../types';

interface BookmarkOrganizerProps {
  apiKey: string;
  onResetApiKey: () => void;
}

export default function BookmarkOrganizer({
  apiKey,
  onResetApiKey,
}: BookmarkOrganizerProps) {
  const [bookmarkCount, setBookmarkCount] = useState<number>(0);
  const [progress, setProgress] = useState<OrganizationProgress>({
    status: 'idle',
    progress: 0,
    message: '',
  });

  useEffect(() => {
    // Load bookmark count on mount
    loadBookmarkCount();

    // Check for ongoing organization
    checkProgress();

    // Listen for progress updates from background
    const progressListener = (message: { type: string; progress: OrganizationProgress }) => {
      if (message.type === 'PROGRESS_UPDATE') {
        setProgress(message.progress);
      }
    };

    chrome.runtime.onMessage.addListener(progressListener);

    // Poll for progress if popup was closed and reopened
    const pollInterval = setInterval(() => {
      if (progress.status === 'analyzing' || progress.status === 'organizing') {
        checkProgress();
      }
    }, 2000);

    return () => {
      chrome.runtime.onMessage.removeListener(progressListener);
      clearInterval(pollInterval);
    };
  }, [progress.status]);

  const loadBookmarkCount = async () => {
    try {
      const tree = await chrome.bookmarks.getTree();
      const count = countBookmarks(tree);
      setBookmarkCount(count);
    } catch (error) {
      console.error('Failed to load bookmarks:', error);
    }
  };

  const checkProgress = () => {
    // Query background for current progress
    chrome.runtime.sendMessage({ type: 'GET_PROGRESS' }, (response: OrganizationProgress) => {
      if (response && response.status !== 'idle') {
        setProgress(response);
      }
    });
  };

  const countBookmarks = (nodes: chrome.bookmarks.BookmarkTreeNode[]): number => {
    let count = 0;
    for (const node of nodes) {
      if (node.url) {
        count++;
      }
      if (node.children) {
        count += countBookmarks(node.children);
      }
    }
    return count;
  };

  const handleOrganize = () => {
    // Trigger background organization
    chrome.runtime.sendMessage(
      {
        type: 'ORGANIZE_BOOKMARKS',
        apiKey,
      },
      (response: { success: boolean; started?: boolean }) => {
        if (chrome.runtime.lastError) {
          setProgress({
            status: 'error',
            progress: 0,
            message: 'Failed to start organization',
            error: chrome.runtime.lastError.message,
          });
          return;
        }

        if (response?.started) {
          // Organization started in background
          setProgress({
            status: 'analyzing',
            progress: 5,
            message: 'Starting organization in background...',
          });
        }
      }
    );
  };

  const handleReset = () => {
    chrome.storage.local.remove(['openaiApiKey'], () => {
      onResetApiKey();
    });
  };

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-xl font-bold">Booksmark</h1>
          <button
            onClick={handleReset}
            className="text-xs text-blue-100 hover:text-white underline"
          >
            Change API Key
          </button>
        </div>
        <p className="text-sm text-blue-100">
          AI-powered bookmark organization
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 overflow-y-auto">
        {/* Stats Card */}
        <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Bookmarks</p>
              <p className="text-2xl font-bold text-gray-800">{bookmarkCount}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <svg
                className="w-6 h-6 text-blue-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Organization Status */}
        {progress.status !== 'idle' && (
          <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  {progress.message}
                </span>
                <span className="text-sm text-gray-500">
                  {progress.progress}%
                </span>
              </div>

              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${
                    progress.status === 'error'
                      ? 'bg-red-500'
                      : progress.status === 'complete'
                      ? 'bg-green-500'
                      : 'bg-blue-500'
                  }`}
                  style={{ width: `${progress.progress}%` }}
                />
              </div>

              {progress.error && (
                <p className="text-xs text-red-600">{progress.error}</p>
              )}
            </div>
          </div>
        )}

        {/* Action Card */}
        <div className="bg-white rounded-lg shadow-sm p-4">
          <h2 className="text-lg font-semibold text-gray-800 mb-2">
            Organize Bookmarks
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Use AI to intelligently categorize and organize your bookmarks into
            meaningful folders based on their content and purpose.
          </p>

          <button
            onClick={handleOrganize}
            disabled={progress.status === 'analyzing' || progress.status === 'organizing'}
            className={`w-full py-2 px-4 rounded-md font-medium transition-colors ${
              progress.status === 'analyzing' || progress.status === 'organizing'
                ? 'bg-gray-400 cursor-not-allowed text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {progress.status === 'analyzing' || progress.status === 'organizing'
              ? 'Organizing...'
              : 'Start Organizing'}
          </button>
        </div>

        {/* Warning for large collections */}
        {bookmarkCount > 150 && (
          <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-yellow-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs text-yellow-700">
                  <strong>Note:</strong> You have {bookmarkCount} bookmarks. Due to AI token limits,
                  only the first 150 will be organized. Consider organizing in batches or
                  reducing your bookmarks first.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Background Process Info */}
        {(progress.status === 'analyzing' || progress.status === 'organizing') && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-green-400 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-xs text-green-700">
                  <strong>Running in background!</strong> Organization is in progress.
                  You can close this popup and continue using Chrome.
                  You'll receive a notification when it's complete.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Info Card */}
        <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-blue-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-xs text-blue-700">
                Organization runs in the background. You can close this popup during the process
                and receive a notification when complete.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
