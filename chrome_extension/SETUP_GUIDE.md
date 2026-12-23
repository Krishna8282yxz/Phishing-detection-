# Chrome Extension Setup Guide

## Complete Setup Instructions for Phishing Detection Shield

### Step 1: Verify Flask Backend is Running

Before loading the extension, ensure the Flask backend is operational:

```bash
cd c:\Users\KRISHNA\OneDrive\Desktop\PHISHING_DETECTION
python app.py
```

**Expected output:**

```
 * Running on http://0.0.0.0:5000
 * Debug mode: on
```

**Test the API:**

```bash
curl -X POST http://127.0.0.1:5000/predict \
  -H "Content-Type: application/json" \
  -d "{\"url\": \"https://example.com\"}"
```

### Step 2: Load Extension into Chrome

1. **Open Chrome Extensions Page:**
   - Type in address bar: `chrome://extensions/`
   - Or go to: Menu → More Tools → Extensions

2. **Enable Developer Mode:**
   - Toggle **Developer mode** in top-right corner
   - Toggles on when it turns blue

3. **Load Unpacked Extension:**
   - Click **Load unpacked** button
   - Navigate to: `C:\Users\KRISHNA\OneDrive\Desktop\PHISHING_DETECTION\chrome_extension`
   - Select the `chrome_extension` folder
   - Click **Select Folder**

4. **Verify Installation:**
   - Extension appears in your Chrome toolbar
   - Should show "Phishing Detection Shield"
   - Click icon to open popup

### Step 3: Test the Extension

1. **Visit a Website:**
   - Open any website in a new tab
   - Example: `https://example.com`

2. **Check the Popup:**
   - Click the shield icon in Chrome toolbar
   - Wait 2-3 seconds for scan to complete
   - Should see result: "Legitimate" or "Phishing"

3. **Monitor Console Logs:**
   - Right-click extension popup → **Inspect**
   - Go to **Console** tab
   - Watch for scan messages:
     ```
     [Tab Activated] Scanning: https://example.com
     [Scan Complete] https://example.com: {...result...}
     ```

### Step 4: Test Phishing Detection

Test with a known phishing simulation URL (if available):

1. Visit test URL
2. Check popup for warning
3. Verify red icon badge appears
4. Check for browser notification

### Troubleshooting

#### Backend Connection Issues

**Problem:** "Failed to analyze URL" error

**Solution:**

1. Verify Flask is running: `curl http://127.0.0.1:5000/health`
2. Check firewall allows localhost connections
3. Ensure port 5000 is not blocked

#### Extension Not Scanning

**Problem:** Popup shows "Awaiting scan" indefinitely

**Solution:**

1. Right-click popup → Inspect
2. Check Console for errors
3. Check if website URL starts with `http://` or `https://`
4. Try manually clicking "Scan This Site" button

#### Cache Issues

**Problem:** Results not updating for rescanned URLs

**Solution:**

1. Click "Scan This Site" button to force rescan
2. Cache auto-refreshes after 24 hours
3. To clear cache manually:
   - Go to `chrome://extensions/`
   - Click extension details
   - Click "Clear data"

#### Icons Not Showing

**Problem:** Extension shows broken icon

**Solution:**

1. Regenerate icons: `python generate_icons.py`
2. Reload extension: Press F5 on extensions page
3. Or unload and reload:
   - Uncheck extension toggle
   - Wait 2 seconds
   - Check toggle again

### Chrome DevTools Debugging

#### Access Service Worker Logs

1. Go to `chrome://extensions/`
2. Find "Phishing Detection Shield"
3. Click "Inspect views" → "service_worker.js"
4. Console shows all background activity

#### Access Popup Logs

1. Right-click extension popup
2. Select **Inspect popup**
3. **Console** tab shows popup logs

#### Monitor Storage

1. In popup inspector, go to **Application** tab
2. Expand **Storage** → **Local Storage**
3. View cached scan results
4. See scan timestamps

### Extension Features Reference

| Feature                | How to Use                                            |
| ---------------------- | ----------------------------------------------------- |
| **Automatic Scanning** | Just visit any website, extension scans automatically |
| **Manual Rescan**      | Click "Scan This Site" button in popup                |
| **View Results**       | Click extension icon to see full results              |
| **Read Details**       | Popup shows confidence, risk level, detection reasons |
| **Phishing Alert**     | Red badge (⚠️) on icon + browser notification         |
| **Safe Site**          | Green checkmark (✓) on icon                           |

### Performance Tips

1. **Reduce Cache Expiry** (for testing):
   - Edit `background.js`
   - Change `CACHE_EXPIRY_TIME = 24 * 60 * 60 * 1000` to smaller value
   - Example: `5 * 60 * 1000` for 5 minutes

2. **Adjust Rate Limit** (for faster testing):
   - Edit `background.js`
   - Change `RATE_LIMIT_DELAY = 500` to lower value
   - Example: `100` for 100ms delay

3. **Monitor API Calls**:
   - Check Flask console for `POST /predict` logs
   - Monitor response times
   - Adjust timeout in `background.js` if needed

### Security Reminders

✅ **Safe:**

- Only connects to `http://127.0.0.1:5000`
- All data cached locally
- No external connections
- Uses Manifest V3 (latest security standard)

⚠️ **Important:**

- Only works while Flask backend is running
- Keep backend URL secure in production
- Review all permissions granted

### Advanced Configuration

#### Change API Endpoint

Edit `background.js`:

```javascript
const API_BASE_URL = "http://127.0.0.1:5000"; // Change this
```

#### Modify UI Colors

Edit `popup.css`:

```css
/* Change header gradient */
.header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}
```

#### Adjust Notifications

Edit `background.js` in `showPhishingNotification()`:

```javascript
const title = "🚨 Phishing Alert"; // Change title
const message = `...`; // Change message
```

### Next Steps

1. **Test on various websites** to understand detection patterns
2. **Review detection reasons** to learn about phishing indicators
3. **Monitor cache** to understand scanning efficiency
4. **Customize colors/messages** to match your organization
5. **Deploy to team** by packaging as CRX or using enterprise policy

### Need Help?

Check the browser console for detailed logs:

- **Service Worker Console:** `chrome://extensions/` → Inspect views
- **Popup Console:** Right-click popup → Inspect
- **Flask Console:** Terminal where `python app.py` is running

All errors are logged with `[Error]` prefix for easy searching.
