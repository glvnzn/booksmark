// Re-export Chrome types for convenience
export type BookmarkTreeNode = chrome.bookmarks.BookmarkTreeNode;

// OpenAI categorization types
export interface BookmarkCategory {
  name: string;
  description: string;
  bookmarks: string[]; // bookmark IDs
}

export interface OrganizationPlan {
  categories: BookmarkCategory[];
  folderStructure: FolderNode[];
}

export interface FolderNode {
  name: string;
  children?: FolderNode[];
  bookmarkIds?: string[];
}

// App state types
export interface AppSettings {
  openaiApiKey: string;
  organizationMode: 'auto' | 'manual';
  maxTokens?: number;
}

export interface OrganizationProgress {
  status: 'idle' | 'analyzing' | 'organizing' | 'complete' | 'error';
  progress: number;
  message: string;
  error?: string;
}
