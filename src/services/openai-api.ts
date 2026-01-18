import OpenAI from 'openai';
import type { BookmarkTreeNode, OrganizationPlan } from '../types';

/**
 * Service for interacting with OpenAI API to organize bookmarks
 */
export class OpenAIService {
  private client: OpenAI | null = null;

  /**
   * Initialize OpenAI client with API key
   */
  initialize(apiKey: string) {
    this.client = new OpenAI({
      apiKey,
      dangerouslyAllowBrowser: true, // Required for browser extensions
    });
  }

  /**
   * Check if the service is initialized
   */
  isInitialized(): boolean {
    return this.client !== null;
  }

  /**
   * Analyze bookmarks and generate organization plan
   */
  async analyzeBookmarks(
    bookmarks: BookmarkTreeNode[]
  ): Promise<OrganizationPlan> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized. Please set API key.');
    }

    // Limit bookmarks to avoid token limits (max 150 bookmarks for stability)
    const MAX_BOOKMARKS = 150;
    const limitedBookmarks = bookmarks.slice(0, MAX_BOOKMARKS);

    if (bookmarks.length > MAX_BOOKMARKS) {
      console.warn(`Processing first ${MAX_BOOKMARKS} of ${bookmarks.length} bookmarks`);
    }

    // Prepare bookmark data - keep only essential info to reduce tokens
    const bookmarkData = limitedBookmarks.map((b) => ({
      id: b.id,
      title: b.title,
      url: b.url,
    }));

    const prompt = `Analyze these ${bookmarkData.length} bookmarks and create a folder structure to organize them.

Bookmarks:
${JSON.stringify(bookmarkData, null, 2)}

Create a JSON response with:
1. Categories - group similar bookmarks (Work, Learning, Entertainment, Shopping, Social Media, Development, News, etc.)
2. Folder structure - hierarchical organization

Response format:
{
  "categories": [
    {"name": "CategoryName", "description": "Brief description", "bookmarks": ["id1", "id2"]}
  ],
  "folderStructure": [
    {"name": "FolderName", "bookmarkIds": ["id1"], "children": [{"name": "SubFolder", "bookmarkIds": ["id2"]}]}
  ]
}`;

    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content:
              'You are an expert at organizing bookmarks. Respond with valid JSON only. Be concise.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.5,
        max_tokens: 4000, // Increased to handle larger responses
        response_format: { type: 'json_object' },
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      console.log('Raw OpenAI response:', content);

      let plan: OrganizationPlan;
      try {
        plan = JSON.parse(content);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        console.error('Content that failed to parse:', content);
        throw new Error(`Invalid JSON response from AI: ${parseError instanceof Error ? parseError.message : 'Parse failed'}`);
      }

      // Validate the response structure
      if (!plan.categories || !plan.folderStructure) {
        throw new Error('AI response missing required fields (categories or folderStructure)');
      }

      return plan;
    } catch (error) {
      console.error('OpenAI API error:', error);
      if (error instanceof Error) {
        throw new Error(`Failed to analyze bookmarks: ${error.message}`);
      }
      throw new Error('Failed to analyze bookmarks: Unknown error');
    }
  }

  /**
   * Suggest a folder name for a group of bookmarks
   */
  async suggestFolderName(bookmarks: BookmarkTreeNode[]): Promise<string> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    const titles = bookmarks.map((b) => b.title).join(', ');

    const response = await this.client.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content:
            'You are a helpful assistant that suggests concise folder names. Respond with only the folder name, no explanation.',
        },
        {
          role: 'user',
          content: `Suggest a short, descriptive folder name (2-4 words max) for bookmarks with these titles: ${titles}`,
        },
      ],
      temperature: 0.5,
      max_tokens: 20,
    });

    return response.choices[0]?.message?.content?.trim() || 'Organized';
  }
}

export const openAIService = new OpenAIService();
