/**
 * Phishing Detection Shield - Background Service Worker
 * Handles automatic URL scanning, caching, and tab monitoring
 */

const API_BASE_URL = "https://phishing-detection-l75s.onrender.com/";
const CACHE_EXPIRY_TIME = 24 * 60 * 60 * 1000; // 24 hours
const RATE_LIMIT_DELAY = 500; // 500ms between requests
const BATCH_CACHE_KEY = "phishing_scan_cache";
const SCAN_HISTORY_KEY = "scan_history";
const LAST_SCAN_KEY = "last_scan_timestamp";

// In-memory rate limiting
let lastScanTime = 0;
let currentlyScanningUrl = null;
let activeTabScans = {}; // Track scans per tab to prevent duplicates

/**
 * Check if a URL should be scanned
 */
function shouldScanUrl(url) {
  // Ignore protocol-specific and local URLs
  if (!url) return false;
  if (url.startsWith("chrome://")) return false;
  if (url.startsWith("chrome-extension://")) return false;
  if (url.startsWith("about:")) return false;
  if (url.startsWith("edge://")) return false;
  if (url.startsWith("moz-extension://")) return false;
  if (url.includes("localhost") || url.includes("127.0.0.1")) return false;
  if (url.includes("file://")) return false;

  return true;
}

/**
 * Get cache entry with expiry check
 */
async function getCacheEntry(url) {
  const cache = await chrome.storage.local.get(BATCH_CACHE_KEY);
  const urlCache = cache[BATCH_CACHE_KEY] || {};

  const entry = urlCache[url];
  if (!entry) return null;

  // Check if entry has expired
  const now = Date.now();
  if (now - entry.timestamp > CACHE_EXPIRY_TIME) {
    delete urlCache[url];
    await chrome.storage.local.set({ [BATCH_CACHE_KEY]: urlCache });
    return null;
  }

  return entry;
}

/**
 * Store scan result in cache and history
 */
async function setCacheEntry(url, result) {
  const cache = await chrome.storage.local.get(BATCH_CACHE_KEY);
  const urlCache = cache[BATCH_CACHE_KEY] || {};

  urlCache[url] = {
    result,
    timestamp: Date.now(),
  };

  await chrome.storage.local.set({ [BATCH_CACHE_KEY]: urlCache });

  // Also store in history
  await addToScanHistory(url, result);
}

/**
 * Add scan to history
 */
async function addToScanHistory(url, result) {
  const storage = await chrome.storage.local.get(SCAN_HISTORY_KEY);
  let history = storage[SCAN_HISTORY_KEY] || [];

  // Remove duplicates (keep only latest scan for each URL)
  history = history.filter((item) => item.url !== url);

  // Add new scan at the beginning
  history.unshift({
    url,
    prediction: result.prediction_label,
    confidence: result.confidence,
    timestamp: Date.now(),
    risk_level: result.risk_level,
  });

  // Keep only last 100 scans
  history = history.slice(0, 100);

  await chrome.storage.local.set({ [SCAN_HISTORY_KEY]: history });
}

/**
 * Enforce rate limiting
 */
async function enforceRateLimit() {
  const now = Date.now();
  const timeSinceLastScan = now - lastScanTime;

  if (timeSinceLastScan < RATE_LIMIT_DELAY) {
    await new Promise((resolve) =>
      setTimeout(resolve, RATE_LIMIT_DELAY - timeSinceLastScan),
    );
  }

  lastScanTime = Date.now();
}

/**
 * Scan URL against backend API
 */
async function scanUrl(url) {
  try {
    // Check rate limiting
    await enforceRateLimit();

    // Check cache first
    const cachedResult = await getCacheEntry(url);
    if (cachedResult) {
      console.log(`[Cache Hit] ${url}:`, cachedResult.result);
      return cachedResult.result;
    }

    // Avoid concurrent scans of the same URL
    if (currentlyScanningUrl === url) {
      console.log(`[Scanning] Already scanning: ${url}`);
      return null;
    }

    currentlyScanningUrl = url;

    const response = await fetch(`${API_BASE_URL}/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url }),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const result = await response.json();
    currentlyScanningUrl = null;

    // Cache the result
    await setCacheEntry(url, result);

    console.log(`[Scan Complete] ${url}:`, result);

    // Update badge if phishing detected
    await updateIconBadge(result);
    if (result.prediction_label === "Phishing") {
      await showPhishingNotification(url, result);
    }

    return result;
  } catch (error) {
    currentlyScanningUrl = null;
    console.error("[Scan Error]", error);
    return null;
  }
}

/**
 * Update extension icon badge based on risk level
 */
async function updateIconBadge(result, tabId = null) {
  let badgeText = "✓";
  let badgeColor = "#16a34a"; // Green for safe

  if (result && result.prediction_label === "Phishing") {
    badgeText = "!";
    badgeColor = "#dc2626"; // Red for phishing
  } else if (result && result.risk_level === "Medium Risk") {
    badgeText = "⚠";
    badgeColor = "#f59e0b"; // Yellow for medium risk
  }

  try {
    const update = {
      text: badgeText,
      tabId,
    };
    const colorUpdate = {
      color: badgeColor,
      tabId,
    };

    await chrome.action.setBadgeBackgroundColor(colorUpdate);
    await chrome.action.setBadgeText(update);
  } catch (error) {
    console.error("[Badge Update Error]", error);
  }
}

/**
 * Show phishing warning notification
 */
async function showPhishingNotification(url, result) {
  try {
    const title = "🚨 Phishing Alert";
    const message = `This website appears to be phishing (${Math.round(result.confidence * 100)}% confident)`;

    chrome.notifications.create("phishing-warning", {
      type: "basic",
      iconUrl: "images/icon-128.png",
      title,
      message,
      priority: 2,
      requireInteraction: true,
    });
  } catch (error) {
    console.error("[Notification Error]", error);
  }
}

/**
 * Handle tab activation
 */
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    const url = tab.url;

    if (shouldScanUrl(url)) {
      console.log(`[Tab Activated] Scanning: ${url}`);
      const result = await scanUrl(url);

      if (result) {
        // Store current scan result for popup
        await chrome.storage.local.set({
          currentScanResult: {
            url,
            result,
            tabId: activeInfo.tabId,
            timestamp: Date.now(),
          },
        });

        await updateIconBadge(result, activeInfo.tabId);
      }
    }
  } catch (error) {
    console.error("[Tab Activation Error]", error);
  }
});

/**
 * Handle URL changes within a tab
 */
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  try {
    // Only process when URL has finished loading
    if (changeInfo.status === "complete" && tab.url) {
      const url = tab.url;

      if (shouldScanUrl(url)) {
        console.log(`[Tab Updated] Scanning: ${url}`);
        const result = await scanUrl(url);

        if (result) {
          // Store current scan result for popup
          await chrome.storage.local.set({
            currentScanResult: {
              url,
              result,
              tabId,
              timestamp: Date.now(),
            },
          });

          // Update badge for this tab
          await updateIconBadge(result, tabId);
        }
      }
    }
  } catch (error) {
    console.error("[Tab Update Error]", error);
  }
});

/**
 * Handle messages from popup
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getStatus") {
    // Get current tab info
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (tabs.length === 0) {
        sendResponse({ error: "No active tab" });
        return;
      }

      const tab = tabs[0];
      const url = tab.url;

      if (!shouldScanUrl(url)) {
        sendResponse({
          url,
          status: "ignored",
          reason: "URL type not scanned",
        });
        return;
      }

      // Get cached or current result
      const storage = await chrome.storage.local.get("currentScanResult");
      const currentScan = storage.currentScanResult;

      if (currentScan && currentScan.url === url) {
        sendResponse({ url, ...currentScan.result });
      } else {
        sendResponse({ url, status: "pending", reason: "Awaiting scan" });
      }
    });

    return true; // Keep channel open for async response
  }
});

/**
 * Initialize on install
 */
chrome.runtime.onInstalled.addListener(() => {
  console.log("[Extension Installed] Phishing Detection Shield ready");
  chrome.storage.local.set({ [BATCH_CACHE_KEY]: {} });
});

/**
 * Health check - verify backend is available
 */
async function checkBackendHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, { method: "GET" });
    if (response.ok) {
      const data = await response.json();
      console.log("[Backend Health]", data);
      return true;
    }
  } catch (error) {
    console.warn("[Backend Unavailable]", error.message);
  }
  return false;
}

// Periodic health check
setInterval(checkBackendHealth, 60000); // Every minute

console.log("[Service Worker] Initialized");
