# Chrome Extension - Testing & Validation Guide

## Pre-Deployment Validation

### 1. Manifest Validation

```bash
# Verify manifest.json is valid JSON
cd chrome_extension
python -m json.tool manifest.json > /dev/null && echo "✓ Valid"
```

### 2. Backend Health Check

```bash
# Test Flask backend is accessible
curl http://127.0.0.1:5000/health

# Expected response:
# {"detector":"xgboost","model_path":"xgboost_model.pkl","status":"ok"}
```

### 3. Extension Installation Test

1. Open `chrome://extensions/`
2. Enable Developer Mode
3. Click "Load unpacked"
4. Select `chrome_extension` folder
5. Verify extension appears without errors
6. Extension ID should be shown

### 4. Popup UI Test

```
✓ Popup dimensions correct (420x520px)
✓ Colors render properly (no missing styles)
✓ Text readable (font sizes appropriate)
✓ Loading spinner animates
✓ Buttons clickable
```

## Functional Testing Checklist

### URL Detection

- [ ] Tab activation triggers scan
  - Open website, click another tab, click back
  - Should trigger automatic scan

- [ ] Page load triggers scan
  - Open new tab, navigate to website
  - Should automatically scan when page loads

- [ ] URL change detected
  - Navigate within same domain
  - Should detect new URLs

- [ ] Ignored URLs not scanned
  - Try `chrome://extensions`
  - Try `http://localhost:8000`
  - Should show "page type not scanned"

### Scanning & Results

- [ ] First scan works
  - Visit website
  - Check popup shows result within 3 seconds

- [ ] Results are accurate
  - Known legitimate site shows green
  - Test phishing URL if available

- [ ] Confidence percentage displays
  - Shows 0-100% range correctly
  - Progress bar matches percentage

- [ ] Risk level accurate
  - Low/Medium/High displayed correctly
  - Color coding matches risk

### Caching

- [ ] Same URL cached
  - Scan https://example.com
  - Navigate away and back
  - Should show cached result instantly
  - No API call should occur

- [ ] Cache expires properly
  - Edit CACHE_EXPIRY_TIME to 5 minutes
  - Test after 5 minutes passes
  - Should rescan URL

- [ ] Cache clear works
  - chrome://extensions/ → Clear data
  - Visit website again
  - Should rescan instead of using cache

### Notifications

- [ ] Notification shown for phishing
  - Scan phishing URL (if available)
  - Browser notification should appear
  - Should show warning icon

- [ ] Legitimate sites don't notify
  - Scan safe website
  - No notification should appear

### Error Handling

- [ ] Backend down error
  - Stop Flask server
  - Try to scan
  - Should show error message
  - "Failed to analyze URL"

- [ ] Network error recovery
  - Disable internet
  - Try to scan
  - Should show error
  - Re-enable internet, retry works

- [ ] Invalid URL handling
  - Try scanning invalid URL
  - Should either add protocol or error gracefully

### Rate Limiting

- [ ] Rapid scans throttled
  - Edit RATE_LIMIT_DELAY to 100ms
  - Scan URL 5 times rapidly
  - Each scan should wait minimum delay
  - Check console logs for timing

- [ ] Same URL not rescanned immediately
  - Scan URL
  - Immediately navigate away and back
  - Should use cache, not make new API call

## Performance Testing

### Scan Duration

```
Measure actual scan times:
- Lightweight pages: < 1 second
- Medium pages: 1-3 seconds
- Heavy pages: 3-5 seconds

All should complete within DEFAULT_TIMEOUT (6 seconds)
```

### Memory Usage

```
Monitor in Task Manager:
- Idle (no scanning): < 30MB
- During scan: < 50MB
- After multiple scans: Should not leak
```

### UI Responsiveness

```
Test during scanning:
✓ Popup stays responsive
✓ Buttons clickable during load
✓ Spinner animates smoothly
✓ No "Not Responding" in Chrome
```

## Console Log Testing

### Check Service Worker Logs

1. Open `chrome://extensions/`
2. Click "Inspect views" → "service_worker.js"
3. Console should show:

```
[Service Worker] Initialized
[Tab Activated] Scanning: https://example.com
[Backend Health] {"status": "ok", ...}
[Scan Complete] https://example.com: {...result...}
```

### Check Popup Logs

1. Right-click extension popup
2. Select "Inspect popup"
3. Console should show:

```
[Popup] Initialized
[Load Status] Getting status...
Request timeout 3 seconds
```

## Test Scenarios

### Scenario 1: First-Time User

```
1. Install extension
2. Open website
3. Click extension icon immediately (before scan)
   → Should show "Awaiting scan..."
4. Wait 2-3 seconds
   → Result should appear automatically
5. Click "Scan This Site"
   → Should show loading, then result
```

### Scenario 2: Returning User (Cached)

```
1. Visit website A (completes scan)
2. Close tab
3. Open website A again
   → Result should appear instantly
   → No API call should happen
   → Check console for "[Cache Hit]" message
```

### Scenario 3: Multiple Tabs

```
1. Open 3 different websites in tabs
2. Switch between them
   → Each should scan automatically
   → Results should update in popup
   → Should see different results per tab
```

### Scenario 4: Error Recovery

```
1. Stop Flask server (simulate backend down)
2. Open website
3. See error message in popup
4. Start Flask server again
5. Click "Scan This Site"
   → Should work again
```

### Scenario 5: Rate Limiting

```
1. Edit RATE_LIMIT_DELAY = 100 (temporary)
2. Scan same URL 3 times rapidly via "Scan This Site"
3. Check console:
   - 1st call: immediate
   - 2nd call: waits ~100ms
   - 3rd call: waits ~100ms
   - Shows rate limit enforcement
```

## Browser Compatibility

| Feature         | Chrome | Edge | Brave |
| --------------- | ------ | ---- | ----- |
| Manifest V3     | ✓      | ✓    | ✓     |
| Service Workers | ✓      | ✓    | ✓     |
| Storage API     | ✓      | ✓    | ✓     |
| Notifications   | ✓      | ✓    | ✓     |
| Tab API         | ✓      | ✓    | ✓     |

_Extension tested on Chrome 120+ recommended_

## Security Validation

- [ ] No external scripts loaded
  - Check manifest.json - no external CDNs
  - Check popup.html - all scripts local

- [ ] No credentials in code
  - Search for password/token/key
  - Should find none

- [ ] HTTPS recommended for backend
  - Update API_BASE_URL when HTTPS available
  - Add certificate validation

- [ ] Input validation present
  - sanitize_url() called on backend
  - URL validation in popup.js

- [ ] CSP compliant
  - Manifest V3 enforces content security policy
  - No eval(), inline scripts, etc.

## Production Readiness Checklist

```
BEFORE DEPLOYING TO USERS:

Code Quality:
- [ ] console.log() messages use consistent prefix [Component]
- [ ] No debugger; statements
- [ ] No commented-out code blocks
- [ ] Comments explain non-obvious logic
- [ ] Error messages are user-friendly

Testing:
- [ ] 10+ different websites scanned
- [ ] Caching verified working
- [ ] Error handling tested
- [ ] Performance acceptable
- [ ] No console errors

Documentation:
- [ ] README.md complete
- [ ] SETUP_GUIDE.md written
- [ ] ARCHITECTURE.md detailed
- [ ] Code comments added
- [ ] Troubleshooting guide provided

Deployment:
- [ ] manifest.json final version
- [ ] Icons optimized and tested
- [ ] Backend running stable
- [ ] No hardcoded localhost in production
- [ ] Configuration documented

Security:
- [ ] All permissions justified
- [ ] No external dependencies
- [ ] Input sanitization verified
- [ ] HTTPS ready (if moving to network)
- [ ] Security review complete
```

## Quick Test Commands

```bash
# Check all files present
ls -la chrome_extension/

# Validate manifest
python -m json.tool chrome_extension/manifest.json

# Test backend
curl http://127.0.0.1:5000/health

# Monitor Flask logs in real-time
tail -f Flask.log  # If you set up logging

# Generate fresh icons
python chrome_extension/generate_icons.py

# Check for syntax errors
python -m py_compile chrome_extension/*.js 2>&1 || echo "JS check skipped"
```

## Troubleshooting Test Failures

### Test: "Extension won't load"

```
✓ Check manifest.json is valid JSON
✓ Check all required files present
✓ Check file paths are correct
✓ Try reloading: F5 on extensions page
✓ Check console for error messages
```

### Test: "Popup is blank"

```
✓ Right-click popup → Inspect
✓ Check Console for errors
✓ Verify popup.css loaded (check Network tab)
✓ Check popup.html structure
✓ Try hard refresh: Ctrl+Shift+R
```

### Test: "Results never appear"

```
✓ Check Flask running: curl http://127.0.0.1:5000/health
✓ Check console for API errors
✓ Verify URL starts with http:// or https://
✓ Check extension storage: popup inspect → Application → Storage
✓ Try manual rescan: "Scan This Site" button
```

### Test: "Same result for different URLs"

```
✓ Check cache is enabled (CACHE_EXPIRY_TIME > 0)
✓ Try different domains (not subpaths)
✓ Clear extension data: chrome://extensions/ → Clear data
✓ Check console for "[Cache Hit]" messages
```

## Performance Benchmarks

Expected metrics:

```
API Response Time: 200-500ms
UI Render Time: < 50ms
Cache Lookup: < 5ms
Badge Update: < 20ms
Notification Display: < 100ms
Memory at Rest: < 30MB
Memory While Scanning: < 50MB
```

Use Chrome DevTools Performance tab to measure actual timings.
