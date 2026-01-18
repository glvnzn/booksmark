# Quick Start Guide

## ✅ Project Setup Complete!

Your Chrome extension has been successfully built and is ready to test!

## Next Steps

### 1. Load the Extension in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in the top right corner)
3. Click **Load unpacked**
4. Navigate to and select the `dist` folder in this project
5. The extension should now appear in your extensions list

### 2. Get an OpenAI API Key

1. Visit [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Click **Create new secret key**
4. Copy the key (starts with `sk-`)
5. **Important**: Add billing information to your OpenAI account

### 3. Configure the Extension

1. Click the Booksmark extension icon in Chrome's toolbar
2. Enter your OpenAI API key
3. Click **Save API Key**

### 4. Test It Out!

1. Make sure you have some bookmarks in Chrome
2. Click the extension icon
3. Click **Start Organizing**
4. Watch as AI analyzes and organizes your bookmarks!
5. Check your bookmark bar for the new "🤖 AI Organized" folder

## Development Workflow

### Run in Development Mode

```bash
npm run dev
```

Then reload the extension in Chrome (`chrome://extensions/` → click the reload icon).

### Build for Production

```bash
npm run build
```

### Make Changes

1. Edit files in the `src/` directory
2. Run `npm run build` to rebuild
3. Reload the extension in Chrome

## Project Structure

```
booksmark/
├── dist/                    # Built extension (load this in Chrome)
├── src/
│   ├── components/          # React UI components
│   ├── services/            # API services (Chrome & OpenAI)
│   ├── background/          # Background service worker
│   ├── types/               # TypeScript types
│   └── App.tsx              # Main application
├── public/icons/            # Extension icons (add your own)
└── manifest.json            # Extension configuration
```

## Optional: Add Custom Icons

The extension currently works without icons, but you can add them:

1. Create PNG images in these sizes:
   - 16x16, 32x32, 48x48, 128x128
2. Save them in `public/icons/` as:
   - icon16.png, icon32.png, icon48.png, icon128.png
3. Uncomment the icon sections in `manifest.json`
4. Rebuild with `npm run build`

## Troubleshooting

### Extension Won't Load
- Make sure you ran `npm run build`
- Load the `dist` folder, not the root project folder
- Check Chrome's extension error messages

### API Key Not Working
- Verify the key starts with `sk-`
- Check your OpenAI account has billing enabled
- Ensure you have credits available

### Bookmarks Not Organizing
- Open the service worker console:
  - Go to `chrome://extensions/`
  - Click "Details" on your extension
  - Click "Inspect views: service worker"
- Check console for errors
- Verify you have bookmarks to organize

## What's Next?

You can now:
- ✅ Test the extension with your bookmarks
- ✅ Customize the UI (edit files in `src/components/`)
- ✅ Modify the AI prompts (edit `src/services/openai-api.ts`)
- ✅ Add new features
- ✅ Publish to Chrome Web Store (when ready)

## Need Help?

Check the main [README.md](README.md) for:
- Detailed documentation
- API cost information
- Security & privacy details
- Future enhancement ideas

---

**Happy organizing! 🚀**
