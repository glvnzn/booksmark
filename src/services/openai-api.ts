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

    const prompt = `Analyze these ${bookmarkData.length} bookmarks and organize them into meaningful categories.

Bookmarks:
${JSON.stringify(bookmarkData, null, 2)}

CRITICAL RULES - READ CAREFULLY:
1. Do NOT create any folder named "AI Organized", "Organized", "Bookmarks" or any wrapper folder
2. The folderStructure array MUST contain MULTIPLE top-level category folders at the ROOT LEVEL
3. WRONG: [{"name": "Organized", "children": [{"name": "Work"}, {"name": "Learning"}]}]
4. CORRECT: [{"name": "Work", ...}, {"name": "Learning", ...}, {"name": "Entertainment", ...}]
5. Top-level folders should be: Work, Learning, Entertainment, Shopping, Development, Social Media, News, Tools, Gaming, Finance, Health, etc.
6. Each category CAN have children subfolders for better organization
7. Keep folder names concise (1-3 words max)

STRICT JSON FORMAT - The folderStructure array must have MULTIPLE folders at root level:
{
  "categories": [
    {"name": "Work", "description": "Work-related resources", "bookmarks": ["id1", "id2"]},
    {"name": "Learning", "description": "Educational content", "bookmarks": ["id3"]},
    {"name": "Entertainment", "description": "Entertainment sites", "bookmarks": ["id4"]}
  ],
  "folderStructure": [
    {"name": "Work", "bookmarkIds": ["id1", "id2"], "children": []},
    {"name": "Learning", "bookmarkIds": ["id3"], "children": [{"name": "Programming", "bookmarkIds": ["id3"], "children": []}]},
    {"name": "Entertainment", "bookmarkIds": ["id4"], "children": []},
    {"name": "Shopping", "bookmarkIds": ["id5"], "children": []}
  ]
}

IMPORTANT: The folderStructure array should have AT LEAST 3-5 different top-level folders. Do NOT wrap them in a single parent folder.`;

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
