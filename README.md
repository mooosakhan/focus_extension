# Custom Topic Feed for YouTube - Chrome Extension

A Chrome extension that injects a custom topic-based video feed above the YouTube homepage using the YouTube Data API v3.

## Features

-   **Custom Topic Feed**: Search-based video feed with your chosen topics
- 🔄 **Infinite Scrolling**: Automatically loads more videos as you scroll
- ⚙️ **Configurable Settings**: Customize topics, sort order, and videos per load
- 📱 **Responsive Design**: Works on both desktop and mobile YouTube
- 🔒 **Secure API Key Storage**: API key is stored locally and not exposed to content scripts
- 📊 **Quota Management**: Built-in features to help manage YouTube API quota usage
- 💾 **Settings Import/Export**: Backup and restore your extension settings

## Installation

### Prerequisites

1. **YouTube Data API v3 Key**: You'll need a Google Cloud Project with YouTube Data API v3 enabled and an API key.

### Steps

1. **Download the Extension**
   - Clone or download this repository
   - Extract the files to a folder (e.g., `custom-topic-feed`)

2. **Configure API Key**
   - Get your YouTube Data API v3 key (see detailed instructions below)
   - Open `background.js` file in a text editor
   - Replace `'YOUR_API_KEY'` with your actual API key
   - Save the file

3. **Install in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right corner)
   - Click "Load unpacked"
   - Select the extension folder

4. **Set Your Topics**
   - Click the extension icon in Chrome toolbar
   - Enter your desired topics (e.g., "batman, movies, gaming")
   - Adjust settings as needed and click "Save Settings"

5. **Visit YouTube**
   - Go to `https://www.youtube.com/`
   - Your custom topic feed will appear above the regular homepage content

## Getting YouTube Data API v3 Key

### Detailed Steps

1. **Create Google Cloud Project**
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select an existing one
   - Note your project name/ID

2. **Enable YouTube Data API v3**
   - In the Cloud Console, go to "APIs & Services" > "Library"
   - Search for "YouTube Data API v3"
   - Click on it and press "Enable"

3. **Create API Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy the generated API key

4. **Restrict Your API Key (Highly Recommended)**
   - Click on your API key to edit it
   - Under "API restrictions":
     - Select "Restrict key"
     - Choose "YouTube Data API v3"
   - Under "Website restrictions":
     - Add `https://www.googleapis.com/*`
   - Save the restrictions

5. **Configure in Extension**
   - Open `background.js` in the extension folder
   - Find the line: `const apiKey = 'YOUR_API_KEY';`
   - Replace `'YOUR_API_KEY'` with your actual API key
   - Save the file and reload the extension

## Usage

### Basic Usage

1. **Set Topics**: Use the popup to enter topics (comma-separated, e.g., "technology, programming, tutorials")
2. **Browse Feed**: Visit YouTube homepage to see your custom feed above the regular content
3. **Infinite Scroll**: Scroll within the custom feed to load more videos
4. **Adjust Settings**: Change sort order, videos per load, or topics anytime via the popup

### Controls

- **🔄 Refresh**: Manually refresh the custom feed
- **⚙️ Settings**: Open the popup to change topics and settings
- **▲/▼ Collapse**: Hide/show the custom feed to save space
- **Video Cards**: Click any video to open in a new tab

### Settings Options

- **Topics**: Multiple search terms (comma-separated)
- **Videos per Load**: 12, 24, or 36 videos per API request
- **Sort Order**: Relevance, Upload date, View count, or Rating
- **Max Results**: How many videos to load at once

## API Quota Management

The YouTube Data API v3 has quotas that limit usage:

### Free Tier Limits
- **10,000 quota units per day**
- **Search requests**: ~100 units each
- **Video details requests**: ~1 unit each
- **Approximately 80-100 searches per day**

### Tips to Save Quota
- Use specific keywords instead of broad terms
- Set lower "Videos per load" (12 instead of 36)
- Avoid refreshing the feed frequently
- Use the collapse feature when not actively browsing
- Be strategic about your topic choices

### Monitoring Usage
- Check your quota usage in Google Cloud Console
- Go to "APIs & Services" > "Dashboard"
- Select "YouTube Data API v3" to see usage graphs

## Troubleshooting

### Common Issues

1. **"API key not configured" error**
   - Solution: Replace 'YOUR_API_KEY' in background.js with your actual API key and reload the extension

2. **"API quota exceeded" error**
   - Solution: Wait until the next day or upgrade your Google Cloud plan

3. **"API key invalid" error**
   - Solution: Check that your API key is correct and has proper restrictions

4. **No videos loading**
   - Check that you're on the YouTube homepage (`https://www.youtube.com/`)
   - Verify your topics are not too specific (try broader terms)
   - Check browser console for errors

5. **Extension not appearing**
   - Refresh the YouTube page
   - Check that the extension is enabled in `chrome://extensions/`
   - Try different topics or check API key status

### Debug Mode

To see detailed logs:
1. Open browser Developer Tools (F12)
2. Go to Console tab
3. Look for messages starting with "Custom Topic Feed"

## Privacy & Security

- **API Key**: Stored locally in Chrome's secure storage, not synced across devices
- **Settings**: Topic preferences and display settings are synced across Chrome instances
- **Data**: No personal data is collected or transmitted beyond what's required for YouTube API calls
- **Network**: Only communicates with YouTube Data API v3 (`https://www.googleapis.com/youtube/v3/`)

## Known Limitations

- **Not a Replacement**: This extension adds a custom feed above the regular YouTube feed, it doesn't replace YouTube's recommendation algorithm
- **API Dependent**: Requires a valid YouTube Data API v3 key to function
- **Quota Limited**: Free tier has daily limits that may restrict heavy usage
- **Search-Based**: Results are based on search queries, not personalized recommendations
- **Desktop Focused**: Optimized for desktop YouTube (mobile YouTube has limited extension support)

## Files Structure

```
custom-topic-feed/
├── manifest.json          # Extension manifest (Manifest V3)
├── background.js          # Service worker for API requests
├── content.js             # Content script for UI injection
├── popup.html            # Extension popup HTML
├── popup.js              # Popup functionality
├── popup.css             # Popup styles
├── options.html          # Options page HTML
├── options.js            # Options page functionality
├── options.css           # Options page styles
├── icons/                # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md             # This file
```

## Development

### Local Development

1. Clone the repository
2. Make your changes
3. Go to `chrome://extensions/`
4. Click "Reload" on the extension card
5. Test your changes on YouTube

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Test Checklist

- [ ] Configure API key in background.js file
- [ ] Install extension (Load unpacked)
- [ ] Set topics via popup (e.g., "batman")
- [ ] Visit `https://www.youtube.com/`
- [ ] Verify custom feed appears above homepage content
- [ ] Test infinite scrolling within custom feed
- [ ] Click video thumbnails (should open in new tab)
- [ ] Test refresh button functionality
- [ ] Test collapse/expand functionality
- [ ] Test with different topics and settings
- [ ] Verify error handling (invalid API key, quota exceeded)
- [ ] Check browser console for errors
- [ ] Test settings import/export

## Version History

### v1.0.0
- Initial release
- Custom topic feed injection
- YouTube Data API v3 integration
- Infinite scrolling
- Configurable settings
- API key management
- Settings import/export

## License

This project is licensed under the MIT License. See the LICENSE file for details.

## Disclaimer

This extension is not affiliated with, endorsed by, or sponsored by Google or YouTube. YouTube is a trademark of Google LLC.

The extension uses the YouTube Data API v3 in accordance with Google's Terms of Service and API Terms of Service. Users are responsible for complying with these terms and managing their own API usage and quotas.

## Support

For issues, questions, or feature requests, please open an issue in the project repository.

---

**Note**: Remember to keep your API key secure and never share it publicly. The extension stores your API key locally and securely, but you should still follow best practices for API key management.