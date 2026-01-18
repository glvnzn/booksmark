# Extension Icons

This folder should contain your extension icons in PNG format:
- icon16.png (16x16)
- icon32.png (32x32)
- icon48.png (48x48)
- icon128.png (128x128)

## How to Create Icons

You can create icons using:
1. **Online Tools**:
   - [Favicon Generator](https://www.favicon-generator.org/)
   - [Canva](https://www.canva.com/) - Use "Custom dimensions"

2. **Design Tools**:
   - Figma
   - Adobe Photoshop
   - GIMP (free)

3. **Quick Placeholder**:
   For testing, you can use any simple PNG image in the required sizes.

## Temporary Workaround

The manifest.json currently references these icons. If you want to build without icons temporarily, you can:
1. Comment out the "icons" and "action.default_icon" sections in manifest.json
2. Build the extension
3. Add icons later

## Icon Design Tips

- Use simple, recognizable symbols
- Ensure good contrast for visibility
- Test on both light and dark backgrounds
- A bookmark or folder icon would be appropriate for this extension
