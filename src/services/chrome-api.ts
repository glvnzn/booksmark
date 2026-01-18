import type { BookmarkTreeNode } from '../types';

/**
 * Service for interacting with Chrome Bookmarks API
 */
export class ChromeBookmarksService {
  /**
   * Get the entire bookmark tree
   */
  async getBookmarkTree(): Promise<BookmarkTreeNode[]> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.getTree((results) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(results as BookmarkTreeNode[]);
        }
      });
    });
  }

  /**
   * Get all bookmarks (flatten the tree)
   */
  async getAllBookmarks(): Promise<BookmarkTreeNode[]> {
    const tree = await this.getBookmarkTree();
    const bookmarks: BookmarkTreeNode[] = [];

    const traverse = (nodes: BookmarkTreeNode[]) => {
      for (const node of nodes) {
        if (node.url) {
          bookmarks.push(node);
        }
        if (node.children) {
          traverse(node.children);
        }
      }
    };

    traverse(tree);
    return bookmarks;
  }

  /**
   * Create a new bookmark folder
   */
  async createFolder(
    parentId: string,
    title: string
  ): Promise<BookmarkTreeNode> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.create(
        {
          parentId,
          title,
        },
        (result) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(result as BookmarkTreeNode);
          }
        }
      );
    });
  }

  /**
   * Move a bookmark to a different folder
   */
  async moveBookmark(
    bookmarkId: string,
    destinationParentId: string
  ): Promise<BookmarkTreeNode> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.move(
        bookmarkId,
        { parentId: destinationParentId },
        (result) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(result as BookmarkTreeNode);
          }
        }
      );
    });
  }

  /**
   * Update bookmark title
   */
  async updateBookmark(
    bookmarkId: string,
    changes: { title?: string; url?: string }
  ): Promise<BookmarkTreeNode> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.update(bookmarkId, changes, (result) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(result as BookmarkTreeNode);
        }
      });
    });
  }

  /**
   * Get bookmark bar ID (common parent for organization)
   */
  async getBookmarkBarId(): Promise<string> {
    const tree = await this.getBookmarkTree();
    // Bookmark bar is typically at tree[0].children[0]
    if (tree[0]?.children?.[0]) {
      return tree[0].children[0].id;
    }
    throw new Error('Bookmark bar not found');
  }

  /**
   * Search bookmarks by title or URL
   */
  async searchBookmarks(query: string): Promise<BookmarkTreeNode[]> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.search(query, (results) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(results as BookmarkTreeNode[]);
        }
      });
    });
  }

  /**
   * Remove a bookmark or folder
   */
  async removeBookmark(bookmarkId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.remove(bookmarkId, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Remove a folder and all its contents recursively
   */
  async removeTree(bookmarkId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.removeTree(bookmarkId, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Find folder by name in a parent folder
   */
  async findFolderByName(parentId: string, folderName: string): Promise<BookmarkTreeNode | null> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.getChildren(parentId, (children) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          const folder = children.find(
            (child) => !child.url && child.title === folderName
          );
          resolve(folder ? (folder as BookmarkTreeNode) : null);
        }
      });
    });
  }

  /**
   * Get or create a folder (check if exists first)
   */
  async getOrCreateFolder(parentId: string, title: string): Promise<BookmarkTreeNode> {
    const existing = await this.findFolderByName(parentId, title);
    if (existing) {
      return existing;
    }
    return this.createFolder(parentId, title);
  }

  /**
   * Check if a folder is empty (no bookmarks, only empty subfolders allowed)
   */
  async isFolderEmpty(folderId: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.getChildren(folderId, async (children) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
          return;
        }

        // Check if any children are bookmarks (have URLs)
        const hasBookmarks = children.some(child => child.url);
        if (hasBookmarks) {
          resolve(false);
          return;
        }

        // Check if any subfolder children are non-empty
        for (const child of children) {
          if (!child.url) {
            // It's a folder, check if it's empty recursively
            const isEmpty = await this.isFolderEmpty(child.id);
            if (!isEmpty) {
              resolve(false);
              return;
            }
          }
        }

        resolve(true);
      });
    });
  }

  /**
   * Remove all empty folders recursively in the bookmark tree
   */
  async removeEmptyFolders(parentId?: string): Promise<number> {
    let removedCount = 0;

    const processFolder = async (folderId: string) => {
      const children = await new Promise<chrome.bookmarks.BookmarkTreeNode[]>((resolve, reject) => {
        chrome.bookmarks.getChildren(folderId, (results) => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve(results);
          }
        });
      });

      // Process subfolders first (depth-first)
      for (const child of children) {
        if (!child.url) {
          // It's a folder
          await processFolder(child.id);
        }
      }

      // Now check if this folder is empty and remove it
      const isEmpty = await this.isFolderEmpty(folderId);
      if (isEmpty && folderId !== parentId) {
        try {
          await this.removeTree(folderId);
          removedCount++;
          console.log(`Removed empty folder: ${folderId}`);
        } catch (error) {
          console.warn(`Failed to remove empty folder ${folderId}:`, error);
        }
      }
    };

    if (parentId) {
      await processFolder(parentId);
    } else {
      // Process entire bookmark tree
      const tree = await this.getBookmarkTree();
      for (const root of tree) {
        if (root.children) {
          for (const child of root.children) {
            if (!child.url) {
              await processFolder(child.id);
            }
          }
        }
      }
    }

    return removedCount;
  }
}

export const chromeBookmarksService = new ChromeBookmarksService();
