/\*\*

- EXTENSION API REFERENCE
-
- This file documents the Chrome Extension Architecture
- and key components for development and maintenance.
  \*/

// ============================================================================
// MANIFEST.JSON - Extension Configuration
// ============================================================================

/\*
Manifest V3 configuration that specifies:

- Permissions: activeTab, tabs, notifications, storage, webRequest
- Permissions to host: http://127.0.0.1:5000
- Service worker: background.js
- Popup: popup.html
- Icons: 16x16, 48x48, 128x128

Key permissions explained:

- activeTab: Current tab URL
- tabs: Tab events and metadata
- notifications: Browser notifications
- storage: Local cache storage
- webRequest: Future packet inspection (reserved)
  \*/

// ============================================================================
// BACKGROUND.JS - Service Worker (Core Logic)
// ============================================================================

/\*
FLOW DIAGRAM:
┌─────────────────┐
│ User opens │
│ website │
└────────┬────────┘
│
┌────▼────┐
│ tabUpdated
│ (on page load)
└────┬────┘
│
┌────▼──────────────┐
│ shouldScanUrl()? │─────No─────→ Ignore
│ (check URL type) │
└────┬──────────────┘
│ Yes
┌────▼──────────────┐
│ getCacheEntry()? │
│ (24h TTL check) │
└─┬──────┬──────────┘
│ Hit │ Miss
│ │
│ ┌──▼────────────┐
│ │ enforceRate │
│ │ Limit (500ms) │
│ └──┬────────────┘
│ │
│ ┌──▼────────────┐
│ │ POST /predict │
│ │ (API Call) │
│ └──┬────────────┘
│ │
│ ┌──▼────────────┐
│ │ setCacheEntry │
│ └──┬────────────┘
│ │
┌──────▼────────┐
│ updateBadge() │
│ showNotify() │
│ storeResult() │
└───────────────┘

CONSTANTS:

- API_BASE_URL: 'http://127.0.0.1:5000'
- CACHE_EXPIRY_TIME: 24 hours (milliseconds)
- RATE_LIMIT_DELAY: 500ms between requests
- BATCH_CACHE_KEY: 'phishing_scan_cache'
- LAST_SCAN_KEY: 'last_scan_timestamp'

EVENT LISTENERS:

1. chrome.tabs.onActivated
   - Fires when user switches to tab
   - Scans current tab URL

2. chrome.tabs.onUpdated
   - Fires when page finishes loading
   - Checks changeInfo.status === 'complete'
   - Scans new URL

3. chrome.runtime.onMessage
   - Receives messages from popup.js
   - Action: 'getStatus'
   - Returns cached result or 'pending'

4. chrome.runtime.onInstalled
   - Fires when extension is installed
   - Initializes cache storage

FUNCTIONS:

- shouldScanUrl(url): boolean
  Returns true if URL should be scanned

- getCacheEntry(url): object | null
  Returns cached result or null if expired

- setCacheEntry(url, result): void
  Stores result with timestamp

- enforceRateLimit(): Promise
  Delays if needed to enforce minimum gap

- scanUrl(url): Promise<result>
  Main scan function with caching

- updateIconBadge(isPhishing, tabId): Promise
  Updates extension icon display

- showPhishingNotification(url, result): Promise
  Shows browser notification

STORAGE SCHEMA:
{
"phishing_scan_cache": {
"https://example.com": {
result: {...},
timestamp: 1234567890
}
},
"currentScanResult": {
url: "https://example.com",
result: {...},
tabId: 1,
timestamp: 1234567890
}
}
\*/

// ============================================================================
// POPUP.JS - User Interface Logic
// ============================================================================

/\*
STATE MANAGEMENT:

- loadingState: Shown while scanning
- errorState: Shown when error occurs
- resultState: Shown when result available
- ignoredState: Shown for non-scannable URLs

FLOW:

1. DOMContentLoaded
   ↓
2. loadStatus()
   ↓
3. Send message to background script
   ↓
4. Receive response in callback
   ↓
5. handleResponse(response)
   - If error → showError()
   - If ignored → showIgnored()
   - If pending → showLoading() + retry after 1.5s
   - If result → displayResult()

FUNCTIONS:

- loadStatus(): Promise
  Gets current tab status from background

- handleResponse(response): void
  Routes response to appropriate handler

- displayResult(result): void
  Updates UI with scan result

- formatUrl(url): string
  Extracts hostname for display

- displayReasons(reasons): void
  Shows top 5 detection reasons

- showLoading(): void
  Shows loading spinner

- showError(msg, details): void
  Shows error message

- showIgnored(reason): void
  Shows ignored page message

EVENT LISTENERS:

- scanAgainBtn.click
  Triggers manual rescan of current URL

AUTO REFRESH:

- Every 3 seconds checks if loading
- If loading, calls loadStatus() again
- Prevents infinite loading state

API CALL (Manual Rescan):
POST http://127.0.0.1:5000/predict
Content-Type: application/json
{
"url": "https://example.com"
}

Response (JSON):
{
"prediction": 0 or 1,
"prediction_label": "Legitimate" or "Phishing",
"confidence": 0.95,
"risk_level": "Low Risk",
"score": 0.05,
"url": "https://example.com",
"reasons": ["reason1", ...],
"scan_duration": 0.234,
"feature_count": 30,
"virus_total": null
}
\*/

// ============================================================================
// POPUP.CSS - Styling Reference
// ============================================================================

/\*
COLOR SCHEME:

- Primary: #667eea (Purple - 600)
- Secondary: #764ba2 (Deep Purple)
- Success: #22c55e (Green)
- Danger: #ef4444 (Red)
- Warning: #f59e0b (Amber)
- Background: #0f172a (Dark Navy)
- Text: #e2e8f0 (Light Slate)

DESIGN SYSTEM:

- Border Radius: 8px (small), 12px (large)
- Spacing: 4px increment system
- Font: System font stack (no external fonts)
- Shadow: Subtle with low opacity

RESPONSIVE:

- Width: 420px (fixed)
- Height: 520px minimum (auto-expand if needed)
- Mobile fallback: Not optimized (popup only on desktop)

ANIMATIONS:

- Spinner: 1s linear infinite
- Transitions: 0.3s cubic-bezier
- Confidence bar: 0.6s cubic animation

STATE COLORS:

- Phishing: Red (#ef4444)
- Legitimate: Green (#22c55e)
- Medium Risk: Amber (#f59e0b)
  \*/

// ============================================================================
// DEPLOYMENT CHECKLIST
// ============================================================================

/\*
BEFORE PRODUCTION:

□ Backend
□ Flask app running on http://127.0.0.1:5000
□ /predict endpoint returns expected format
□ /health endpoint available
□ Rate limiting configured
□ Error handling robust

□ Extension
□ manifest.json valid
□ Icons 16x16, 48x48, 128x128 PNG
□ All permissions justified
□ No external CDN dependencies
□ Offline functionality degraded gracefully

□ Testing
□ Test 10+ different websites
□ Verify cache works (revisit same URL)
□ Check notification alerts
□ Test error conditions
□ Monitor resource usage

□ Security
□ Only localhost connection allowed
□ No credentials in code
□ HTTPS encouraged (add to backend)
□ Input validation present
□ XSS prevention in popup.js

□ Performance
□ Scan completes within 5 seconds
□ UI responsive during scan
□ Memory usage < 50MB
□ Cache prevents duplicate API calls

□ Documentation
□ README.md complete
□ SETUP_GUIDE.md provided
□ Comments in code
□ Error messages helpful

DEPLOYMENT OPTIONS:

1. Manual Installation
   - Load unpacked via Developer Mode
   - Best for: Testing, personal use

2. Chrome Web Store
   - Create developer account
   - Submit .crx file
   - Best for: Public release

3. Enterprise Policy
   - Use admin policy
   - Force install on domain
   - Best for: Corporate deployment

4. Package as CRX
   - Sign with private key
   - Distribute via company portal
   - Best for: B2B, secure distribution
     \*/

// ============================================================================
// DEBUGGING TIPS
// ============================================================================

/\*
VIEW SERVICE WORKER LOGS:

1. chrome://extensions/
2. Click "Inspect views" → "service_worker.js"
3. All console.log() appears here

VIEW POPUP LOGS:

1. Right-click extension popup
2. Click "Inspect popup"
3. Console shows popup logs

COMMON ISSUES:

Issue: "No module named 'xgboost'"

- Solution: pip install -r requirements.txt

Issue: "Scan stuck at loading"

- Check: Flask is running
- Check: curl http://127.0.0.1:5000/health works

Issue: "Extension icon not showing"

- Check: generate_icons.py ran successfully
- Check: icon files exist in /images/
- Check: manifest.json has correct paths

Issue: "Notifications not appearing"

- Check: "notifications" permission granted
- Check: System notifications enabled
- Check: requireInteraction: true in code

Issue: "Rate limiting too aggressive"

- Edit: RATE_LIMIT_DELAY in background.js
- Default: 500ms, reduce to 100ms for testing

Issue: "Cache not clearing"

- Manual clear: chrome://extensions/ → Clear data
- Or set CACHE_EXPIRY_TIME to 1ms for testing

PERFORMANCE PROFILING:

1. Open popup
2. Right-click → Inspect
3. Go to Performance tab
4. Click Record
5. Click "Scan This Site"
6. Stop recording
7. Analyze timeline
   \*/

// ============================================================================
// EXTENSION COMMUNICATION PROTOCOL
// ============================================================================

/\*
MESSAGE FORMAT (popup.js → background.js):
chrome.runtime.sendMessage(
{ action: 'getStatus' },
(response) => {
// Handle response
}
)

RESPONSE FORMAT (background.js → popup.js):
{
url: "https://example.com",
prediction_label: "Legitimate",
confidence: 0.95,
risk_level: "Low Risk",
scan_duration: 0.234,
reasons: [...]
}

OR (if ignored):
{
url: "chrome://extensions",
status: 'ignored',
reason: 'URL type not scanned'
}

OR (if pending):
{
url: "https://example.com",
status: 'pending',
reason: 'Awaiting scan'
}

OR (if error):
{
error: 'No active tab'
}

TAB EVENT FLOW:

1. User opens website
2. chrome.tabs.onUpdated fires
3. Check shouldScanUrl()
4. If yes, call scanUrl()
5. Store result in chrome.storage.local
6. Update badge via chrome.action.setBadgeText()
7. Show notification if phishing
8. Popup retrieves via message on user click
   \*/
