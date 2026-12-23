# Phishing Detection Shield - Chrome Extension

A production-ready Chrome extension (Manifest V3) for real-time phishing detection using AI-powered backend analysis.

## Quick Start

1. **Ensure the Flask backend is running:**

   ```bash
   cd ../
   python app.py
   ```

   Backend should be available at `http://127.0.0.1:5000`

2. **Load the extension in Chrome:**
   - Open `chrome://extensions/`
   - Enable **Developer mode** (toggle in top-right)
   - Click **Load unpacked**
   - Select this `chrome_extension` folder

3. **Test the extension:**
   - Visit any website
   - The extension will automatically scan the URL
   - Check the popup to see results

## Features

### Automatic Scanning

- ✅ Scans current tab URL automatically when page loads
- ✅ Detects URL changes and tab switches
- ✅ Ignores system URLs (chrome://, about://, etc.)
- ✅ Prevents duplicate scans using intelligent caching

### User Interface

- **Popup Display:**
  - Prediction label (Legitimate/Phishing)
  - Confidence percentage with visual bar
  - Risk level indicator (Low/Medium/High)
  - Scan duration
  - Top detection reasons
  - Current URL display

- **Visual Design:**
  - Dark cybersecurity theme
  - Green for legitimate sites
  - Red for phishing threats
  - Loading animation during scan
  - Smooth transitions and feedback

### Smart Features

- **Caching:** 24-hour cache to prevent redundant API calls
- **Rate Limiting:** 500ms minimum delay between scans
- **Badge Updates:** Extension icon shows ⚠️ for phishing, ✓ for safe
- **Notifications:** Browser notifications for phishing alerts
- **Error Handling:** Graceful fallbacks when backend unavailable

### Ignored URL Types

- `chrome://` - Chrome system pages
- `chrome-extension://` - Other extensions
- `about:` - About pages
- `file://` - Local files
- `localhost` / `127.0.0.1` - Local development
- `edge://`, `moz-extension://` - Other browsers

## File Structure

```
chrome_extension/
├── manifest.json          # Extension configuration (Manifest V3)
├── background.js          # Service worker for URL detection & API calls
├── popup.html             # Extension popup UI
├── popup.js               # Popup logic and interactions
├── popup.css              # Modern cybersecurity styling
├── images/                # Icons (16x16, 48x48, 128x128 PNG)
│   ├── icon-16.png
│   ├── icon-48.png
│   └── icon-128.png
└── README.md              # This file
```

## Architecture

### Service Worker (background.js)

- **URL Detection:** Monitors tab changes and page loads
- **API Integration:** Posts URLs to `http://127.0.0.1:5000/predict`
- **Caching System:** Stores scan results with 24-hour expiry
- **Rate Limiting:** Prevents API spam with 500ms throttle
- **Notifications:** Shows browser alerts for threats
- **Health Check:** Periodic backend availability verification

### Popup (popup.js + popup.html)

- **Status Display:** Shows current scan result
- **Interactive Elements:** Manual rescan button
- **Error Handling:** Displays backend errors gracefully
- **Auto-refresh:** Polls for pending results every 3 seconds

### Storage

- Uses `chrome.storage.local` for:
  - URL scan cache (24-hour TTL)
  - Current scan result for popup
  - Extension state management

## API Integration

The extension communicates with the Flask backend:

**Endpoint:** `POST http://127.0.0.1:5000/predict`

**Request:**

```json
{
  "url": "https://example.com"
}
```

**Response:**

```json
{
  "prediction": 0,
  "prediction_label": "Legitimate",
  "confidence": 0.95,
  "risk_level": "Low Risk",
  "score": 0.05,
  "url": "https://example.com",
  "reasons": ["reason1", "reason2"],
  "scan_duration": 0.234,
  "feature_count": 30,
  "virus_total": null
}
```

## Development Notes

### Adding Icons

Replace placeholder PNG files in `images/` folder with actual icons:

- `icon-16.png` - Extension menu icon
- `icon-48.png` - Extension management page
- `icon-128.png` - Chrome Web Store

### Modifying Styling

Edit `popup.css` to change:

- Color scheme
- Layout dimensions
- Animation speeds
- Font sizes

### Extending Functionality

- Modify `background.js` to add new detection strategies
- Update `popup.js` to display additional metrics
- Extend `popup.html` for more UI elements

## Rate Limiting & Caching

The extension implements smart rate limiting:

1. **Cache Check:** First checks if URL was scanned recently
2. **Rate Limit:** Enforces 500ms minimum between API calls
3. **Duplicate Prevention:** Prevents concurrent scans of same URL
4. **Cache Expiry:** Scans expire after 24 hours

This design prevents:

- API overload from rapid page changes
- Repeated analysis of the same URLs
- Backend resource exhaustion

## Error Handling

The extension gracefully handles:

- **Backend Unavailable:** Shows error message, suggests retry
- **Network Issues:** Displays retry button
- **Invalid URLs:** Ignores unscannable URL types
- **Rate Limiting:** Enforces delays between requests

## Production Deployment

### For Chrome Web Store

1. Create optimized icons (16x16, 48x48, 128x128 PNG)
2. Update `manifest.json` with store metadata
3. Add privacy policy URL
4. Create promotional graphics
5. Submit to Chrome Web Store

### For Enterprise

1. Use host_permissions to restrict API endpoints
2. Add corporate proxy support if needed
3. Implement organization policies
4. Add custom branding/colors

## Permissions Explained

- `activeTab` - Access current tab URL
- `tabs` - Monitor tab changes
- `notifications` - Show phishing alerts
- `storage` - Cache scan results locally
- `webRequest` - Monitor page loads (future enhancement)
- `host_permissions` - Connect to Flask backend

## Troubleshooting

### Extension won't scan

- Verify Flask backend is running on `http://127.0.0.1:5000`
- Check `/health` endpoint: `curl http://127.0.0.1:5000/health`
- Review browser console (right-click popup → Inspect)

### Notifications not showing

- Check Chrome notification settings
- Verify `notifications` permission is granted
- Check system notification settings

### Caching issues

- Open `chrome://extensions/` → Extension details
- Click "Clear data"
- Reload extension

## Security Considerations

- ⚠️ Extension only communicates with `http://127.0.0.1:5000`
- ✅ Uses Manifest V3 (modern security standard)
- ✅ No personal data sent to external services
- ✅ All cache stored locally on device
- ✅ No tracking or telemetry

## Version History

- **v1.0.0** - Initial release
  - Automatic URL detection
  - Real-time phishing scanning
  - Intelligent caching
  - Production-ready architecture

## License

Built for private/internal use. Modify as needed for your organization.
