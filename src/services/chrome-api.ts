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
}

export const chromeBookmarksService = new ChromeBookmarksService();
