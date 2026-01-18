# 🤖 Booksmark - AI Bookmark Organizer

An intelligent Chrome extension that uses OpenAI to automatically organize your bookmarks into meaningful categories and folders.

## Features

- 🧠 **AI-Powered Organization**: Uses GPT-4 to analyze and categorize your bookmarks
- 📁 **Smart Folder Structure**: Creates a hierarchical folder system based on content and purpose
- 🔒 **Privacy First**: API key stored locally, data sent only to OpenAI
- ⚡ **Modern Tech Stack**: Built with React 18, TypeScript, Vite, and Tailwind CSS
- 🎯 **Manifest V3**: Uses the latest Chrome extension architecture

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **Extension Framework**: @crxjs/vite-plugin
- **AI**: OpenAI API (GPT-4 Turbo)
- **APIs**: Chrome Bookmarks API

## Prerequisites

- Node.js 18+ and npm
- Google Chrome browser
- OpenAI API key ([Get one here](https://platform.openai.com/api-keys))

## Installation

### 1. Clone and Install Dependencies

```bash
cd booksmark
npm install
```

### 2. Add Extension Icons

Create or add icon files to `public/icons/`:
- `icon16.png` (16x16)
- `icon32.png` (32x32)
- `icon48.png` (48x48)
- `icon128.png` (128x128)

You can generate icons using:
- [Favicon Generator](https://www.favicon-generator.org/)
- [Canva](https://www.canva.com/)
- Any image editor (Figma, Photoshop, etc.)

### 3. Build the Extension

```bash
npm run build
```

This creates a `dist` folder with the extension files.

### 4. Load in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `dist` folder from this project

### 5. Configure API Key

1. Click the extension icon in Chrome
2. Enter your OpenAI API key
3. Click "Save API Key"

## Usage

1. Click the Booksmark extension icon
2. View your total bookmark count
3. Click "Start Organizing"
4. Wait for AI to analyze and organize your bookmarks
5. Check your bookmark bar for the new "🤖 AI Organized" folder

## Development

### Run in Development Mode

```bash
npm run dev
```

Then load the `dist` folder in Chrome as described above. The extension will hot-reload on changes.

### Build for Production

```bash
npm run build
```

## Project Structure

```
booksmark/
├── src/
│   ├── components/          # React components
│   │   ├── ApiKeySetup.tsx  # API key configuration UI
│   │   └── BookmarkOrganizer.tsx # Main organizer UI
│   ├── services/            # Service layer
│   │   ├── chrome-api.ts    # Chrome Bookmarks API wrapper
│   │   └── openai-api.ts    # OpenAI API integration
│   ├── background/          # Extension background scripts
│   │   └── service-worker.ts # Background service worker
│   ├── types/               # TypeScript type definitions
│   │   └── index.ts
│   ├── App.tsx              # Main app component
│   └── main.tsx             # Entry point
├── public/
│   └── icons/               # Extension icons
├── manifest.json            # Chrome extension manifest
└── vite.config.ts           # Vite configuration
```

## How It Works

1. **Fetch Bookmarks**: Uses Chrome Bookmarks API to get all your bookmarks
2. **AI Analysis**: Sends bookmark titles and URLs to OpenAI GPT-4
3. **Generate Plan**: AI creates a categorization plan with folder structure
4. **Execute**: Creates folders and moves bookmarks according to the plan
5. **Result**: New "🤖 AI Organized" folder with intelligent categorization

## API Cost Considerations

- The extension uses GPT-4 Turbo (cost-effective)
- Typical cost for organizing 100-500 bookmarks: $0.10 - $0.50
- Bookmarks are batched to minimize token usage
- You control when organization runs (manual trigger)

## Security & Privacy

- ✅ API key stored in Chrome's local storage (encrypted)
- ✅ No data sent to third-party servers (except OpenAI)
- ✅ Open source - audit the code yourself
- ✅ No tracking or analytics
- ✅ Runs entirely client-side

## Troubleshooting

### Extension doesn't load
- Ensure you've run `npm run build`
- Check that you're loading the `dist` folder, not the root

### API key error
- Verify your OpenAI API key starts with `sk-`
- Check your OpenAI account has credits
- Ensure API key has proper permissions

### Bookmarks not organizing
- Check browser console for errors (`chrome://extensions/` → Details → Inspect views: service worker)
- Verify you have bookmarks to organize
- Check OpenAI API rate limits

## Future Enhancements

- [ ] Preview mode before applying changes
- [ ] Undo/rollback functionality
- [ ] Custom categorization rules
- [ ] Duplicate bookmark detection
- [ ] Scheduled auto-organization
- [ ] Multiple AI provider support (Anthropic Claude, local models)
- [ ] Export/import organization schemes

## Contributing

Contributions welcome! Please feel free to submit a Pull Request.

## License

MIT License - feel free to use this project however you'd like!

## Credits

Built with modern web technologies:
- [React](https://react.dev/)
- [Vite](https://vitejs.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [OpenAI](https://openai.com/)
- [@crxjs/vite-plugin](https://github.com/crxjs/chrome-extension-tools)

---

**Note**: This extension requires an OpenAI API key and will incur costs based on usage. Monitor your OpenAI dashboard for usage details.
