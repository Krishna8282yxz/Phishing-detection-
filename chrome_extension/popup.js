/**
 * Shield — Phishing Detection Extension
 * Popup controller — premium redesign
 */

/* ── DOM REFS ─────────────────────────────────────── */
const $ = (id) => document.getElementById(id);

const loadingState = $("loadingState");
const errorState = $("errorState");
const resultState = $("resultState");
const ignoredState = $("ignoredState");
const statusCard = $("statusCard");
const statusTitle = $("statusTitle");
const statusUrl = $("statusUrl");
const riskLevel = $("riskLevel");
const riskPill = $("riskPill");
const confidence = $("confidence");
const scanTime = $("scanTime");
const verdictLabel = $("verdictLabel");
const heroIconWrap = $("heroIconWrap");
const heroGlow = $("heroGlow");
const heroIconLegit = $("heroIconLegit");
const heroIconPhish = $("heroIconPhish");
const heroConfidence = $("heroConfidence");
const gaugeFill = $("gaugeFill");
const gaugeScore = $("gaugeScore");
const signalsGrid = $("signalsGrid");
const reasonsSection = $("reasonsSection");
const reasonsList = $("reasonsList");
const urlBreakdown = $("urlBreakdown");
const urlText = $("urlText");
const scanAgainBtn = $("scanAgainBtn");
const recentScansList = $("recentScansList");
const recentScansCard = $("recentScansCard");
const clearHistoryBtn = $("clearHistoryBtn");

/* ── STATE ────────────────────────────────────────── */
let currentUrl = null;
let currentResult = null;
let loadMsgTimer = null;
let loadMsgIndex = 0;
const LOAD_MSGS = ["loadMsg0", "loadMsg1", "loadMsg2", "loadMsg3"];

/* ── INIT ─────────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", async () => {
  try {
    startLoadingMessages();
    await loadStatus();
  } catch (err) {
    console.error("[Init]", err);
    showError("Failed to initialize");
  }
});

/* ── LOADING MESSAGE CYCLE ───────────────────────── */
function startLoadingMessages() {
  loadMsgIndex = 0;
  LOAD_MSGS.forEach((id) => $(id).classList.remove("active"));
  $(LOAD_MSGS[0]).classList.add("active");
  clearInterval(loadMsgTimer);
  loadMsgTimer = setInterval(() => {
    $(LOAD_MSGS[loadMsgIndex]).classList.remove("active");
    loadMsgIndex = (loadMsgIndex + 1) % LOAD_MSGS.length;
    $(LOAD_MSGS[loadMsgIndex]).classList.add("active");
  }, 1600);
}

function stopLoadingMessages() {
  clearInterval(loadMsgTimer);
}

/* ── STATUS LOADER ───────────────────────────────── */
async function loadStatus() {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab || !tab.url) {
      showError("Unable to access current tab");
      return;
    }
    currentUrl = tab.url;

    chrome.runtime.sendMessage({ action: "getStatus" }, (response) => {
      if (chrome.runtime.lastError) {
        showError("Communication error");
        return;
      }
      handleResponse(response);
    });
  } catch (err) {
    showError(err.message);
  }
}

/* ── RESPONSE ROUTER ─────────────────────────────── */
function handleResponse(response) {
  if (!response) {
    showError("No response from background");
    return;
  }
  if (response.error) {
    showError(response.error, response.details);
    return;
  }
  if (response.status === "ignored") {
    showIgnored(response.reason);
    return;
  }
  if (response.status === "pending") {
    showLoading();
    setTimeout(loadStatus, 1500);
    return;
  }
  if (response.prediction_label) {
    currentResult = response;
    displayResult(response);
  } else {
    showLoading();
  }
}

/* ── STATE SWITCHER ──────────────────────────────── */
function showState(active) {
  [loadingState, errorState, resultState, ignoredState].forEach((el) => {
    el.classList.toggle("hidden", el !== active);
  });
}

function showLoading() {
  stopLoadingMessages();
  startLoadingMessages();
  showState(loadingState);
}

function showError(msg, details = "") {
  stopLoadingMessages();
  showState(errorState);
  $("errorMessage").textContent = msg;
  $("errorDetails").textContent = details;
}

function showIgnored(reason) {
  stopLoadingMessages();
  showState(ignoredState);
  $("ignoredReason").textContent = reason;
}

/* ── MAIN DISPLAY ────────────────────────────────── */
function displayResult(result) {
  stopLoadingMessages();
  showState(resultState);

  const isPhishing = result.prediction_label === "Phishing";
  const confidencePct = Math.round((result.confidence || 0) * 100);
  const securityScore = isPhishing
    ? Math.round((1 - (result.confidence || 0)) * 100)
    : Math.round((result.confidence || 0) * 100);

  const riskStr = (result.risk_level || "").toLowerCase();
  const cardClass =
    riskStr.includes("high") || isPhishing
      ? "phishing"
      : riskStr.includes("medium")
        ? "suspicious"
        : "legitimate";

  /* hero card */
  statusCard.className = "hero-card " + cardClass;
  statusTitle.textContent = result.prediction_label;
  statusUrl.textContent = formatDomain(result.url || currentUrl || "");
  confidence.textContent = `${confidencePct}%`;
  riskLevel.textContent = result.risk_level || "Low Risk";

  heroIconLegit.classList.toggle("hidden", isPhishing);
  heroIconPhish.classList.toggle("hidden", !isPhishing);

  /* gauge */
  animateGauge(securityScore, cardClass);
  scanTime.textContent = `${(result.scan_duration || 0).toFixed(2)}s`;
  verdictLabel.textContent = isPhishing ? "Threat" : "Safe";

  /* signals */
  renderSignals(result);

  /* reasons / indicators */
  if (result.reasons && result.reasons.length > 0) {
    renderIndicators(result.reasons, isPhishing);
    reasonsSection.style.display = "block";
  } else {
    reasonsSection.style.display = "none";
  }

  /* url breakdown */
  renderUrlBreakdown(result.url || currentUrl || "");

  /* recent scans */
  saveToHistory({
    url: result.url || currentUrl,
    label: result.prediction_label,
    confidence: confidencePct,
    risk: result.risk_level,
    timestamp: Date.now(),
  });
  renderRecentScans();
}

/* ── GAUGE ANIMATION ─────────────────────────────── */
function animateGauge(score, cardClass) {
  const totalLength = 157;
  const offset = totalLength - (score / 100) * totalLength;

  const gradMap = {
    legitimate: "url(#gaugeGradSafe)",
    suspicious: "url(#gaugeGradMed)",
    phishing: "url(#gaugeGradDanger)",
  };

  gaugeFill.style.transition =
    "stroke-dashoffset 0.8s cubic-bezier(0.4,0,0.2,1)";
  gaugeFill.setAttribute("stroke", gradMap[cardClass] || gradMap.legitimate);
  gaugeFill.setAttribute("stroke-dashoffset", offset);
  gaugeScore.textContent = score;
}

/* ── SIGNALS ─────────────────────────────────────── */
function renderSignals(result) {
  signalsGrid.innerHTML = "";

  const vtData = result.virus_total || {};
  const features = result.features || {};
  const isPhishing = result.prediction_label === "Phishing";

  const vtCount = vtData.malicious != null ? vtData.malicious : null;
  const domainAge =
    features.AgeofDomain != null && features.AgeofDomain > 0
      ? `${features.AgeofDomain.toFixed(1)} yrs`
      : null;
  const hasHttps =
    features.HTTPS === 1 || (result.url || "").startsWith("https");
  const redirects = null;
  const subdomains = features.SubDomains != null ? features.SubDomains : null;
  const suspTokens = null;

  const signals = [
    {
      icon: "🔒",
      label: "Protocol",
      value: hasHttps ? "HTTPS" : "HTTP",
      status: hasHttps ? "safe" : "danger",
      statusLabel: hasHttps ? "Secure" : "Insecure",
    },
    {
      icon: "📅",
      label: "Domain Age",
      value: domainAge || "Unknown",
      status: domainAge
        ? parseFloat(domainAge) < 1
          ? "danger"
          : parseFloat(domainAge) < 2
            ? "warn"
            : "safe"
        : "neutral",
      statusLabel: domainAge
        ? parseFloat(domainAge) < 1
          ? "New"
          : "OK"
        : "N/A",
    },
    {
      icon: "🛡️",
      label: "VirusTotal",
      value: vtCount != null ? `${vtCount} detections` : "Not checked",
      status:
        vtCount == null
          ? "neutral"
          : vtCount === 0
            ? "safe"
            : vtCount < 3
              ? "warn"
              : "danger",
      statusLabel:
        vtCount == null ? "N/A" : vtCount === 0 ? "Clean" : "Flagged",
    },
    {
      icon: "↪",
      label: "Redirects",
      value: redirects != null ? `${redirects} found` : "Unknown",
      status:
        redirects == null
          ? "neutral"
          : redirects === 0
            ? "safe"
            : redirects < 3
              ? "warn"
              : "danger",
      statusLabel:
        redirects == null ? "N/A" : redirects === 0 ? "None" : "Present",
    },
    {
      icon: "⚡",
      label: "Susp. Tokens",
      value: suspTokens || "Unknown",
      status:
        suspTokens === "None"
          ? "safe"
          : suspTokens === "Detected"
            ? "danger"
            : "neutral",
      statusLabel:
        suspTokens === "None"
          ? "Clear"
          : suspTokens === "Detected"
            ? "Found"
            : "N/A",
    },
    {
      icon: "🌐",
      label: "Subdomains",
      value: subdomains != null ? `${subdomains} found` : "Unknown",
      status:
        subdomains == null
          ? "neutral"
          : subdomains <= 1
            ? "safe"
            : subdomains < 4
              ? "warn"
              : "danger",
      statusLabel:
        subdomains == null ? "N/A" : subdomains <= 1 ? "Low" : "High",
    },
  ];

  signals.forEach(({ icon, label, value, status, statusLabel }) => {
    const card = document.createElement("div");
    card.className = "signal-card";
    card.innerHTML = `
      <div class="signal-top">
        <div class="signal-icon ${status}">${icon}</div>
        <span class="signal-status ${status}">${statusLabel}</span>
      </div>
      <div class="signal-label">${label}</div>
      <div class="signal-value">${value}</div>
    `;
    signalsGrid.appendChild(card);
  });
}

/* ── INDICATORS ──────────────────────────────────── */
function renderIndicators(reasons, isPhishing) {
  reasonsList.innerHTML = "";
  const top = reasons.slice(0, 6);
  top.forEach((reason, i) => {
    const level = isPhishing
      ? i < 2
        ? "danger"
        : i < 4
          ? "warn"
          : ""
      : "safe";
    const chip = document.createElement("div");
    chip.className = `indicator-chip ${level}`;
    chip.innerHTML = `<div class="indicator-dot"></div><span class="indicator-text">${reason}</span>`;
    reasonsList.appendChild(chip);
  });
  if (reasons.length > 6) {
    const more = document.createElement("div");
    more.className = "indicator-chip";
    more.innerHTML = `<div class="indicator-dot"></div><span class="indicator-text" style="color:var(--text-muted)">…and ${reasons.length - 6} more signals</span>`;
    reasonsList.appendChild(more);
  }
}

/* ── URL BREAKDOWN ───────────────────────────────── */
function renderUrlBreakdown(rawUrl) {
  urlText.textContent = rawUrl;
  urlText.title = rawUrl;
  urlBreakdown.innerHTML = "";

  try {
    const parsed = new URL(rawUrl);
    const protocol = parsed.protocol.replace(":", "");
    const hostname = parsed.hostname;
    const path = parsed.pathname;
    const params = parsed.search;

    const parts = [
      { label: "Protocol", value: protocol, cls: "protocol" },
      { label: "Domain", value: hostname, cls: "domain" },
    ];
    if (path && path !== "/")
      parts.push({ label: "Path", value: path, cls: "path" });
    if (params) parts.push({ label: "Params", value: params, cls: "path" });

    parts.forEach(({ label, value, cls }) => {
      const el = document.createElement("div");
      el.className = `url-part ${cls}`;
      el.innerHTML = `<span class="url-part-label">${label}</span><span class="url-part-value" title="${value}">${value}</span>`;
      urlBreakdown.appendChild(el);
    });
  } catch (_) {
    urlBreakdown.innerHTML = "";
  }
}

/* ── RECENT SCANS ────────────────────────────────── */
const HISTORY_KEY = "shieldScanHistory";
const MAX_HISTORY = 8;

function saveToHistory(entry) {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const history = raw ? JSON.parse(raw) : [];
    const filtered = history.filter((h) => h.url !== entry.url);
    filtered.unshift(entry);
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(filtered.slice(0, MAX_HISTORY)),
    );
  } catch (_) {}
}

function getHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_) {
    return [];
  }
}

function renderRecentScans() {
  const history = getHistory();
  if (history.length === 0) {
    recentScansCard.style.display = "none";
    return;
  }
  recentScansCard.style.display = "";
  recentScansList.innerHTML = "";

  history.forEach((item) => {
    const isPhish = item.label === "Phishing";
    const riskStr = (item.risk || "").toLowerCase();
    const dotCls = isPhish
      ? "danger"
      : riskStr.includes("medium")
        ? "warn"
        : "safe";
    const pillCls = dotCls;
    const pillLabel = isPhish ? "Phishing" : "Legit";

    const el = document.createElement("div");
    el.className = "recent-scan-item";
    el.innerHTML = `
      <div class="recent-status-dot ${dotCls}"></div>
      <span class="recent-domain">${formatDomain(item.url)}</span>
      <div class="recent-meta">
        <span class="recent-conf">${item.confidence}%</span>
        <span class="recent-pill ${pillCls}">${pillLabel}</span>
      </div>
    `;
    recentScansList.appendChild(el);
  });
}

clearHistoryBtn.addEventListener("click", () => {
  localStorage.removeItem(HISTORY_KEY);
  renderRecentScans();
});

/* ── RESCAN ──────────────────────────────────────── */
scanAgainBtn.addEventListener("click", async () => {
  if (!currentUrl) {
    showError("No URL to scan");
    return;
  }
  showLoading();
  try {
    const res = await fetch("http://127.0.0.1:5000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: currentUrl }),
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const result = await res.json();

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (tab) {
      await chrome.storage.local.set({
        currentScanResult: {
          url: currentUrl,
          result,
          tabId: tab.id,
          timestamp: Date.now(),
        },
      });
    }
    currentResult = result;
    displayResult(result);
  } catch (err) {
    console.error("[Rescan]", err);
    showError("Rescan failed", err.message);
  }
});

/* ── RETRY BTN ───────────────────────────────────── */
$("retryBtn").addEventListener("click", () => {
  showLoading();
  loadStatus();
});

/* ── AUTO REFRESH ────────────────────────────────── */
setInterval(() => {
  if (!loadingState.classList.contains("hidden")) {
    loadStatus();
  }
}, 3000);

/* ── HELPERS ─────────────────────────────────────── */
function formatDomain(url) {
  try {
    return new URL(url).hostname;
  } catch (_) {
    return url.length > 32 ? url.slice(0, 32) + "…" : url;
  }
}

console.log("[Shield Popup] Ready");
