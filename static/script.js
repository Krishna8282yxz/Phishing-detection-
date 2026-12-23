// DOM Elements
const urlInput = document.getElementById("urlInput");
const checkBtn = document.getElementById("checkBtn");
const resultCard = document.getElementById("resultCard");
const resultIcon = document.getElementById("resultIcon");
const resultTitle = document.getElementById("resultTitle");
const resultMessage = document.getElementById("resultMessage");
const confidenceFill = document.getElementById("confidenceFill");
const confidenceText = document.getElementById("confidenceText");
const riskLevelText = document.getElementById("riskLevelText");
const scanDurationText = document.getElementById("scanDurationText");
const reasonsList = document.getElementById("reasonsList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const historyList = document.getElementById("historyList");

// Security Report Elements
const resultUrl = document.getElementById("resultUrl");
const securityScore = document.getElementById("securityScore");
const securityScoreCircle = document.getElementById("securityScoreCircle");
const scanTimestamp = document.getElementById("scanTimestamp");
const threatSummary = document.getElementById("threatSummary");
const recommendationsList = document.getElementById("recommendationsList");
const harmlessCount = document.getElementById("harmlessCount");
const suspiciousCount = document.getElementById("suspiciousCount");
const maliciousCount = document.getElementById("maliciousCount");

// Circular progress meter elements
const progressCircle = document.getElementById("progressCircle");
const confidenceLabel = document.getElementById("confidenceLabel");

// Stats elements
const statLegit = document.getElementById("statLegit");
const statPhishing = document.getElementById("statPhishing");
const statAvgTime = document.getElementById("statAvgTime");
const statTotal = document.getElementById("statTotal");
const statAccuracy = document.getElementById("statAccuracy");
const statToday = document.getElementById("statToday");
const statAvgConfidence = document.getElementById("statAvgConfidence");
const themeToggleBtn = document.getElementById("themeToggleBtn");
const THEME_KEY = "phishing_theme";

const STORAGE_KEY = "phishing_scan_history";
const MAX_HISTORY = 50;

const VALID_URL_REGEX =
  /^(https?:\/\/)?[\w\-]+(\.[\w\-]+)+([\w\-\.,@?^=%&:/~+#]*[\w\-@?^=%&/~+#])?$/i;

// Load history on page load
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  loadHistory();
  renderHistory();
  refreshDashboard();
});

function refreshDashboard() {
  updateStats();
  initCharts();
}

const detectionOverviewChartEl = document.getElementById(
  "detectionOverviewChart",
);
const weeklyScanChartEl = document.getElementById("weeklyScanChart");
const detectionTrendChartEl = document.getElementById("detectionTrendChart");
const riskCategoryList = document.getElementById("riskCategoryList");
let detectionOverviewChart;
let weeklyScanChart;
let detectionTrendChart;

themeToggleBtn?.addEventListener("click", () => {
  const current = document.body.getAttribute("data-theme") || "dark";
  applyTheme(current === "dark" ? "light" : "dark");
});

function applyTheme(theme) {
  document.body.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);

  if (themeToggleBtn) {
    const isDark = theme === "dark";
    themeToggleBtn.innerHTML = isDark
      ? '<i class="bi bi-sun-fill"></i><span>Light Mode</span>'
      : '<i class="bi bi-moon-stars-fill"></i><span>Dark Mode</span>';
    themeToggleBtn.setAttribute("aria-pressed", String(isDark));
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
  applyTheme(savedTheme === "light" ? "light" : "dark");
}

checkBtn.addEventListener("click", async () => {
  const url = urlInput.value.trim();
  if (!url) {
    showError("Please enter a URL");
    return;
  }
  if (!VALID_URL_REGEX.test(url)) {
    showError("Invalid URL format. Include http:// or https://");
    return;
  }

  checkBtn.disabled = true;

  try {
    const requestPromise = fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }).then((res) => res.json());

    const [result] = await Promise.all([requestPromise, playScanTimeline()]);

    hideScanTimeline();
    displayResult(result);
    saveToHistory(result);
    refreshDashboard();
  } catch (error) {
    hideScanTimeline();
    console.error("Error:", error);
    showError(
      error.message || "Failed to analyze URL. Check backend connectivity.",
    );
  } finally {
    checkBtn.disabled = false;
  }
});

urlInput.addEventListener("keypress", (event) => {
  if (event.key === "Enter") {
    checkBtn.click();
  }
});

clearHistoryBtn.addEventListener("click", () => {
  if (confirm("Clear all scan history?")) {
    localStorage.removeItem(STORAGE_KEY);
    loadHistory();
    refreshDashboard();
  }
});

// Copy URL button
const copyUrlBtn = document.getElementById("copyUrlBtn");
if (copyUrlBtn) {
  copyUrlBtn.addEventListener("click", () => {
    const urlInput = document.getElementById("resultUrl");
    urlInput.select();
    document.execCommand("copy");
    const originalText = copyUrlBtn.innerHTML;
    copyUrlBtn.innerHTML = '<i class="bi bi-check-circle"></i>';
    setTimeout(() => {
      copyUrlBtn.innerHTML = originalText;
    }, 2000);
  });
}

function displayResult(data) {
  const label =
    data.prediction_label ||
    (data.prediction === 0 ? "Phishing" : "Legitimate");
  const isPhishing = label === "Phishing";
  const confidence = data.confidence || 0;
  const confidencePercent = (confidence * 100).toFixed(1);

  // Determine theme class
  let themeClass = "safe";
  let securityScoreValue = 100;
  let verdict = "Safe";
  let message = "Website appears to be legitimate";
  let icon = "bi-shield-check";
  let confidenceLabelText = "Legitimate";

  if (isPhishing) {
    themeClass = "phishing";
    securityScoreValue = Math.round((1 - confidence) * 100);
    verdict = "Phishing Detected";
    message =
      "This URL appears to be a phishing attempt. Avoid sharing credentials or personal data.";
    icon = "bi-exclamation-triangle-fill";
    confidenceLabelText = "Phishing Detected";
  } else {
    const riskLevel = data.risk_level || "Low Risk";
    if (riskLevel.includes("High") || riskLevel.includes("Critical")) {
      themeClass = "suspicious";
      securityScoreValue = Math.round(confidence * 80);
      verdict = "Suspicious";
      message =
        "This website shows some suspicious characteristics. Review carefully before interacting.";
      icon = "bi-exclamation-circle";
      confidenceLabelText = "Suspicious Activity";
    } else {
      securityScoreValue = Math.round(confidence * 100);
      confidenceLabelText = "Legitimate";
    }
  }

  // Update theme
  resultCard.className = "security-report-dashboard";
  const statusMain = document.querySelector(".security-status-main");
  if (statusMain) {
    statusMain.className = `security-status-main ${themeClass}`;
  }

  // Update status
  resultIcon.innerHTML = `<i class="bi ${icon}"></i>`;
  resultTitle.textContent = verdict;
  resultMessage.textContent = message;

  // Update security score with animation
  animateValue(securityScore, 0, securityScoreValue, 800);

  // Animate circular progress meter
  animateProgressCircle(securityScoreValue);

  // Update confidence label
  if (confidenceLabel) {
    confidenceLabel.textContent = confidenceLabelText;
  }

  confidenceText.textContent = `${confidencePercent}% confidence`;
  riskLevelText.textContent = data.risk_level || "Low Risk";
  scanDurationText.textContent = `${(data.scan_duration || 0).toFixed(2)}s`;

  // Update URL
  resultUrl.value = data.url || "";

  // Update timestamp
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  scanTimestamp.textContent = timeStr;

  // Update confidence bar
  confidenceFill.style.width = `${confidencePercent}%`;

  // Update analysis reasons
  reasonsList.innerHTML = "";
  if (Array.isArray(data.reasons) && data.reasons.length) {
    data.reasons.forEach((reason) => {
      const li = document.createElement("li");
      li.className = "reason-item";
      li.textContent = reason;
      reasonsList.appendChild(li);
    });
  } else {
    reasonsList.innerHTML =
      "<li class='reason-item'>No specific flags were detected.</li>";
  }

  // Update threat summary
  updateThreatSummary(data, isPhishing);

  // Update recommendations
  updateRecommendations(data, isPhishing);

  // Update reputation
  if (data.virus_total) {
    harmlessCount.textContent = data.virus_total.harmless || 0;
    suspiciousCount.textContent = data.virus_total.suspicious || 0;
    maliciousCount.textContent = data.virus_total.malicious || 0;
  }

  // Analyze URL features and render explainable AI cards
  const features = analyzeURLFeatures(data.url, data);
  renderFeatureCards(features);

  const resultSection = document.getElementById("resultSection");
  if (resultSection) {
    resultSection.classList.remove("hidden");
    resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

// Animate circular progress meter
function animateProgressCircle(targetPercentage) {
  if (!progressCircle) return;

  // SVG circle circumference: 2 * π * r = 2 * π * 90
  const circumference = 565.48;
  const targetDashArray = circumference * (targetPercentage / 100);

  // Animate from 0 to target
  let currentDashArray = 0;
  const startTime = Date.now();
  const duration = 800;

  function animate() {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // Easing function: cubic-bezier(0.4, 0, 0.2, 1)
    const easeProgress = easeInOutCubic(progress);
    currentDashArray = targetDashArray * easeProgress;

    progressCircle.style.strokeDasharray = `${currentDashArray} ${circumference}`;

    if (progress < 1) {
      requestAnimationFrame(animate);
    }
  }

  animate();
}

// Cubic bezier easing function
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
}

// Analyze URL and generate feature cards for Explainable AI
function analyzeURLFeatures(url, data) {
  const features = [];

  // 1. HTTPS Check
  const hasHTTPS = url.toLowerCase().startsWith("https://");
  features.push({
    id: "https",
    name: "HTTPS Protocol",
    icon: "bi-shield-lock",
    status: hasHTTPS ? "Secure" : "Insecure",
    description: hasHTTPS
      ? "Uses encrypted HTTPS connection"
      : "Missing HTTPS - potential security risk",
    risk: hasHTTPS ? "safe" : "danger",
    riskLevel: hasHTTPS ? 20 : 95,
  });

  // 2. URL Length Check
  const urlLength = url.length;
  let lengthStatus, lengthDescription, lengthRisk, lengthRiskLevel;
  if (urlLength < 75) {
    lengthStatus = "Normal";
    lengthDescription = `URL length is ${urlLength} characters (reasonable)`;
    lengthRisk = "safe";
    lengthRiskLevel = 15;
  } else if (urlLength < 150) {
    lengthStatus = "Long";
    lengthDescription = `URL length is ${urlLength} characters (slightly suspicious)`;
    lengthRisk = "warning";
    lengthRiskLevel = 50;
  } else {
    lengthStatus = "Very Long";
    lengthDescription = `URL length is ${urlLength} characters (highly suspicious)`;
    lengthRisk = "danger";
    lengthRiskLevel = 85;
  }
  features.push({
    id: "url-length",
    name: "URL Length",
    icon: "bi-arrow-left-right",
    status: lengthStatus,
    description: lengthDescription,
    risk: lengthRisk,
    riskLevel: lengthRiskLevel,
  });

  // 3. Domain Age (Placeholder - backend will provide)
  const domainAge = data.domain_age || null;
  features.push({
    id: "domain-age",
    name: "Domain Age",
    icon: "bi-calendar-event",
    status: domainAge ? (domainAge > 365 ? "Established" : "New") : "Unknown",
    description: domainAge
      ? `Domain registered ${domainAge} days ago`
      : "Unable to determine domain registration date",
    risk: domainAge ? (domainAge > 365 ? "safe" : "warning") : "warning",
    riskLevel: domainAge ? (domainAge > 365 ? 20 : 70) : 50,
  });

  // 4. Number of Subdomains
  const domainParts = new URL(url).hostname.split(".");
  const subdomainCount = domainParts.length - 2;
  let subdomainStatus, subdomainDescription, subdomainRisk, subdomainRiskLevel;
  if (subdomainCount === 0) {
    subdomainStatus = "None";
    subdomainDescription = "No subdomains - normal structure";
    subdomainRisk = "safe";
    subdomainRiskLevel = 10;
  } else if (subdomainCount === 1) {
    subdomainStatus = "One";
    subdomainDescription = `Contains ${subdomainCount} subdomain`;
    subdomainRisk = "safe";
    subdomainRiskLevel = 20;
  } else if (subdomainCount <= 3) {
    subdomainStatus = "Multiple";
    subdomainDescription = `Contains ${subdomainCount} subdomains (moderately suspicious)`;
    subdomainRisk = "warning";
    subdomainRiskLevel = 55;
  } else {
    subdomainStatus = "Many";
    subdomainDescription = `Contains ${subdomainCount} subdomains (highly suspicious)`;
    subdomainRisk = "danger";
    subdomainRiskLevel = 80;
  }
  features.push({
    id: "subdomains",
    name: "Subdomains",
    icon: "bi-diagram-3",
    status: subdomainStatus,
    description: subdomainDescription,
    risk: subdomainRisk,
    riskLevel: subdomainRiskLevel,
  });

  // 5. IP Address in URL
  const ipRegex =
    /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/;
  const hasIP = ipRegex.test(url);
  features.push({
    id: "ip-address",
    name: "IP Address",
    icon: "bi-hash",
    status: hasIP ? "Detected" : "Not Used",
    description: hasIP
      ? "URL uses IP address instead of domain (red flag)"
      : "URL uses proper domain name",
    risk: hasIP ? "danger" : "safe",
    riskLevel: hasIP ? 90 : 5,
  });

  // 6. URL Shortener Check
  const shortenerDomains = [
    "bit.ly",
    "tinyurl.com",
    "goo.gl",
    "short.link",
    "ow.ly",
    "buff.ly",
  ];
  const hostname = new URL(url).hostname;
  const isShortened = shortenerDomains.some((domain) =>
    hostname.includes(domain),
  );
  features.push({
    id: "shortener",
    name: "URL Shortener",
    icon: "bi-link-45deg",
    status: isShortened ? "Shortened" : "Not Shortened",
    description: isShortened
      ? "Uses URL shortener service (hides true destination)"
      : "Direct URL - destination is visible",
    risk: isShortened ? "danger" : "safe",
    riskLevel: isShortened ? 85 : 10,
  });

  // 7. Redirects (Placeholder - backend will provide)
  const redirectCount = data.redirects || 0;
  let redirectStatus, redirectDescription, redirectRisk, redirectRiskLevel;
  if (redirectCount === 0) {
    redirectStatus = "None";
    redirectDescription = "No redirects detected";
    redirectRisk = "safe";
    redirectRiskLevel = 15;
  } else if (redirectCount === 1) {
    redirectStatus = "One";
    redirectDescription = `${redirectCount} redirect detected`;
    redirectRisk = "warning";
    redirectRiskLevel = 50;
  } else {
    redirectStatus = "Multiple";
    redirectDescription = `${redirectCount} redirects detected (suspicious)`;
    redirectRisk = "danger";
    redirectRiskLevel = 80;
  }
  features.push({
    id: "redirects",
    name: "Redirects",
    icon: "bi-arrow-repeat",
    status: redirectStatus,
    description: redirectDescription,
    risk: redirectRisk,
    riskLevel: redirectRiskLevel,
  });

  // 8. Special Characters Check
  const specialCharRegex = /[@!#$%&*+=\[\]{}:;'"<>?,/\\|`~]/g;
  const specialCharCount = (url.match(specialCharRegex) || []).length;
  let charStatus, charDescription, charRisk, charRiskLevel;
  if (specialCharCount <= 3) {
    charStatus = "Normal";
    charDescription = "Few special characters (normal)";
    charRisk = "safe";
    charRiskLevel = 20;
  } else if (specialCharCount <= 8) {
    charStatus = "Moderate";
    charDescription = `${specialCharCount} special characters (slightly suspicious)`;
    charRisk = "warning";
    charRiskLevel = 55;
  } else {
    charStatus = "High";
    charDescription = `${specialCharCount} special characters (suspicious)`;
    charRisk = "danger";
    charRiskLevel = 75;
  }
  features.push({
    id: "special-chars",
    name: "Special Characters",
    icon: "bi-asterisk",
    status: charStatus,
    description: charDescription,
    risk: charRisk,
    riskLevel: charRiskLevel,
  });

  return features;
}

// Render feature cards in the Explainable AI grid
function renderFeatureCards(features) {
  const grid = document.getElementById("explainableAIGrid");
  if (!grid) return;

  grid.innerHTML = features
    .map((feature) => {
      const iconMap = {
        "bi-shield-lock": "bi-shield-lock",
        "bi-arrow-left-right": "bi-arrow-left-right",
        "bi-calendar-event": "bi-calendar-event",
        "bi-diagram-3": "bi-diagram-3",
        "bi-hash": "bi-hash",
        "bi-link-45deg": "bi-link-45deg",
        "bi-arrow-repeat": "bi-arrow-repeat",
        "bi-asterisk": "bi-asterisk",
      };

      return `
      <div class="feature-card ${feature.risk}">
        <div class="feature-icon">
          <i class="bi ${iconMap[feature.icon] || feature.icon}"></i>
        </div>
        <div class="feature-status">${feature.status}</div>
        <div class="feature-name">${feature.name}</div>
        <div class="feature-description">${feature.description}</div>
        <div class="feature-badge">
          <i class="bi ${feature.risk === "safe" ? "bi-check-circle-fill" : feature.risk === "warning" ? "bi-exclamation-circle-fill" : "bi-x-circle-fill"}"></i>
          <span>${feature.risk === "safe" ? "Safe" : feature.risk === "warning" ? "Warning" : "Risk"}</span>
        </div>
        <div class="risk-indicator">
          <div class="risk-fill" style="width: ${feature.riskLevel}%"></div>
        </div>
      </div>
    `;
    })
    .join("");
}

function updateThreatSummary(data, isPhishing) {
  const threats = [];

  if (isPhishing) {
    threats.push({
      icon: "bi-exclamation-triangle",
      title: "Phishing Detected",
      description: "URL matches known phishing patterns and characteristics.",
    });
  }

  if (data.reasons && Array.isArray(data.reasons)) {
    data.reasons.forEach((reason) => {
      if (
        reason.toLowerCase().includes("suspicious") ||
        reason.toLowerCase().includes("warning")
      ) {
        threats.push({
          icon: "bi-exclamation-circle",
          title: "Security Flag",
          description: reason,
        });
      }
    });
  }

  if (data.virus_total) {
    if (data.virus_total.malicious > 0) {
      threats.push({
        icon: "bi-exclamation-triangle",
        title: "Malware Detected",
        description: `${data.virus_total.malicious} security vendor(s) detected malware`,
      });
    }
    if (data.virus_total.suspicious > 0) {
      threats.push({
        icon: "bi-exclamation-circle",
        title: "Suspicious Activity",
        description: `${data.virus_total.suspicious} security vendor(s) flagged suspicious behavior`,
      });
    }
  }

  if (threats.length === 0) {
    threatSummary.innerHTML =
      '<p class="placeholder">No major threats detected</p>';
  } else {
    threatSummary.innerHTML = threats
      .map(
        (threat) => `
        <div class="threat-item">
          <div class="threat-icon">
            <i class="bi ${threat.icon}"></i>
          </div>
          <div class="threat-content">
            <div class="threat-title">${threat.title}</div>
            <div class="threat-description">${threat.description}</div>
          </div>
        </div>
      `,
      )
      .join("");
  }
}

function updateRecommendations(data, isPhishing) {
  const recommendations = [];

  if (isPhishing) {
    recommendations.push({
      icon: "bi-shield-check",
      title: "Do Not Interact",
      description:
        "Avoid clicking links or entering any personal information on this site.",
    });
    recommendations.push({
      icon: "bi-exclamation-triangle",
      title: "Report It",
      description:
        "Report this URL to your email provider and relevant security authorities.",
    });
  } else {
    const riskLevel = data.risk_level || "Low Risk";
    if (riskLevel.includes("High") || riskLevel.includes("Critical")) {
      recommendations.push({
        icon: "bi-info-circle",
        title: "Review Before Proceeding",
        description:
          "Verify the URL and content before entering sensitive information.",
      });
    } else {
      recommendations.push({
        icon: "bi-check-circle",
        title: "Safe to Visit",
        description:
          "This website appears to be legitimate based on security analysis.",
      });
    }
  }

  recommendations.push({
    icon: "bi-shield-lock",
    title: "Use Security Tools",
    description:
      "Keep your browser and security software up to date for best protection.",
  });

  recommendationsList.innerHTML = recommendations
    .map(
      (rec) => `
      <div class="recommendation-item">
        <div class="recommendation-icon">
          <i class="bi ${rec.icon}"></i>
        </div>
        <div class="recommendation-content">
          <div class="recommendation-title">${rec.title}</div>
          <div class="recommendation-description">${rec.description}</div>
        </div>
      </div>
    `,
    )
    .join("");
}

function animateValue(element, start, end, duration) {
  const range = end - start;
  const increment = range / (duration / 16);
  let current = start;

  const updateValue = () => {
    current += increment;
    if (
      (increment > 0 && current >= end) ||
      (increment < 0 && current <= end)
    ) {
      current = end;
    }
    element.textContent = Math.round(current);
    if (current !== end) {
      requestAnimationFrame(updateValue);
    }
  };

  updateValue();
}

function saveToHistory(data) {
  const history = getHistory();

  const label =
    data.prediction_label ||
    (data.prediction === 0 ? "Phishing" : "Legitimate");

  const normalizedStatus = label.toLowerCase().includes("phish")
    ? "Phishing"
    : "Legitimate";

  const newEntry = {
    id: Date.now(),
    url: data.url || "",
    prediction: data.prediction,
    prediction_label: label,
    label: normalizedStatus,
    status: normalizedStatus,
    verdict: normalizedStatus,
    risk_level: data.risk_level || "Unknown",
    confidence: Number(data.confidence) || 0,
    scan_duration: Number(data.scan_duration) || 0,
    timestamp: new Date().toISOString(),
  };

  history.unshift(newEntry);
  if (history.length > MAX_HISTORY) history.pop();

  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  loadHistory();
  refreshDashboard();
}

function getHistory() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored);
  } catch (error) {
    return [];
  }
}

function loadHistory() {
  const history = getHistory();

  if (!historyList) return;

  if (!history.length) {
    historyList.innerHTML = `
      <div class="empty-history">
        <div class="empty-history-icon"><i class="bi bi-inbox"></i></div>
        <p class="empty-history-text">No scans yet. Start by entering a URL above.</p>
      </div>
    `;
    return;
  }

  historyList.innerHTML = history
    .map((entry) => {
      const isPhishing = String(entry.label || "").toLowerCase() === "phishing";
      const badgeClass = isPhishing ? "phishing" : "legitimate";
      const date = new Date(entry.timestamp || Date.now());
      const fullTime = date.toLocaleString([], {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      const displayUrl =
        (entry.url || "").length > 60
          ? `${entry.url.slice(0, 57)}...`
          : entry.url || "Unknown URL";

      return `
        <div class="history-item ${badgeClass}" data-id="${entry.id}">
          <div class="history-url" title="${escapeHtml(entry.url || "")}">
            ${escapeHtml(displayUrl)}
          </div>
          <div class="history-meta">
            <span class="history-badge ${badgeClass}">
              ${escapeHtml(entry.label || (isPhishing ? "Phishing" : "Legitimate"))}
            </span>
            <span class="history-time" title="${escapeHtml(fullTime)}">
              ${escapeHtml(fullTime)}
            </span>
            <button class="history-delete-btn" data-action="delete" data-id="${entry.id}" aria-label="Delete scan">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

if (historyList) {
  historyList.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-action='delete']");
    if (!btn) return;

    const id = Number(btn.dataset.id);
    const history = getHistory().filter((item) => item.id !== id);

    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    loadHistory();
    refreshDashboard();
  });
}

const historySearch = document.getElementById("historySearch");
const historySort = document.getElementById("historySort");
const historyFilterButtons = Array.from(
  document.querySelectorAll(".history-filter"),
);

let historyState = {
  query: "",
  filter: "all",
  sort: "newest",
};

function getFilteredHistory() {
  const history = getHistory();

  let items = history.filter((entry) => {
    const url = String(entry.url || "").toLowerCase();
    const label = String(
      entry.label || entry.status || entry.verdict || "",
    ).toLowerCase();

    const matchesQuery =
      !historyState.query || url.includes(historyState.query.toLowerCase());

    const status = label.includes("phish") ? "phishing" : "safe";
    const matchesFilter =
      historyState.filter === "all" || historyState.filter === status;

    return matchesQuery && matchesFilter;
  });

  items.sort((a, b) => {
    const dateA = new Date(a.timestamp || Date.now()).getTime();
    const dateB = new Date(b.timestamp || Date.now()).getTime();
    return historyState.sort === "oldest" ? dateA - dateB : dateB - dateA;
  });

  return items;
}

function renderHistory() {
  const history = getFilteredHistory();

  if (!historyList) return;

  if (!history.length) {
    historyList.innerHTML = `
      <div class="history-empty">
        <div class="empty-history-icon"><i class="bi bi-inbox"></i></div>
        <p class="empty-history-text">No matching scans found.</p>
      </div>
    `;
    return;
  }

  historyList.innerHTML = history
    .map((entry) => {
      const isPhishing = String(entry.label || "").toLowerCase() === "phishing";
      const badgeClass = isPhishing ? "phishing" : "legitimate";
      const date = new Date(entry.timestamp || Date.now());
      const fullTime = date.toLocaleString([], {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      const displayUrl =
        (entry.url || "").length > 60
          ? `${entry.url.slice(0, 57)}...`
          : entry.url || "Unknown URL";

      return `
        <article class="history-card" data-id="${entry.id}">
          <div class="history-left">
            <div class="history-url" title="${escapeHtml(entry.url || "")}">
              ${escapeHtml(displayUrl)}
            </div>
            <div class="history-meta-row">
              <span class="history-badge ${badgeClass}">
                ${escapeHtml(entry.label || (isPhishing ? "Phishing" : "Legitimate"))}
              </span>
              <span class="history-timestamp" title="${escapeHtml(fullTime)}">
                <i class="bi bi-clock"></i>
                ${escapeHtml(fullTime)}
              </span>
            </div>
          </div>
          <div class="history-actions">
            <button class="history-delete-btn" data-action="delete" data-id="${entry.id}" aria-label="Delete scan">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

historySearch?.addEventListener("input", (e) => {
  historyState.query = e.target.value.trim();
  renderHistory();
});

historySort?.addEventListener("change", (e) => {
  historyState.sort = e.target.value;
  renderHistory();
});

historyFilterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    historyFilterButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    historyState.filter = btn.dataset.filter || "all";
    renderHistory();
  });
});

document.addEventListener("DOMContentLoaded", () => {
  loadHistory();
  updateStats();
  renderHistory();
});

function animateCount(element, target, suffix = "") {
  if (!element) return;

  const duration = 900;
  const startTime = performance.now();

  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = easeInOutCubic(progress);
    const value = Math.round(target * eased);
    element.textContent = `${value}${suffix}`;

    if (progress < 1) requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

function getStoredHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function getHistoryForAnalytics() {
  try {
    return getHistory
      ? getHistory()
      : JSON.parse(localStorage.getItem("scanHistory") || "[]");
  } catch {
    return [];
  }
}

function buildAnalyticsData() {
  const history = getHistoryForAnalytics();

  if (!history.length) {
    return {
      safe: 68,
      phishing: 22,
      suspicious: 10,
      weeklyLabels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      weeklyScans: [8, 12, 10, 15, 11, 18, 14],
      trendSafe: [6, 9, 7, 10, 8, 12, 9],
      trendPhishing: [2, 3, 3, 5, 3, 6, 5],
      risks: [
        { name: "Long URL", value: 18 },
        { name: "IP Address", value: 13 },
        { name: "URL Shortener", value: 11 },
        { name: "Too Many Subdomains", value: 9 },
        { name: "Missing HTTPS", value: 7 },
      ],
    };
  }

  const safe = history.filter(
    (e) =>
      String(e.label || e.status || "")
        .toLowerCase()
        .includes("legit") ||
      String(e.label || e.status || "")
        .toLowerCase()
        .includes("safe"),
  ).length;
  const phishing = history.filter((e) =>
    String(e.label || e.status || "")
      .toLowerCase()
      .includes("phish"),
  ).length;
  const suspicious = Math.max(0, history.length - safe - phishing);

  const risks = [
    { name: "Long URL", value: Math.max(1, Math.round(history.length * 0.22)) },
    {
      name: "IP Address",
      value: Math.max(1, Math.round(history.length * 0.15)),
    },
    {
      name: "URL Shortener",
      value: Math.max(1, Math.round(history.length * 0.13)),
    },
    {
      name: "Too Many Subdomains",
      value: Math.max(1, Math.round(history.length * 0.11)),
    },
    {
      name: "Missing HTTPS",
      value: Math.max(1, Math.round(history.length * 0.09)),
    },
  ];

  const weeklyLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weeklyScans = [5, 8, 10, 12, 9, 14, 11].map(
    (n, i) => n + (history.length % (i + 3)),
  );
  const trendSafe = weeklyScans.map((n) => Math.max(1, Math.round(n * 0.72)));
  const trendPhishing = weeklyScans.map((n) =>
    Math.max(1, n - Math.max(1, Math.round(n * 0.72))),
  );

  return {
    safe,
    phishing,
    suspicious,
    weeklyLabels,
    weeklyScans,
    trendSafe,
    trendPhishing,
    risks,
  };
}

function renderRiskCategories(risks) {
  if (!riskCategoryList) return;
  riskCategoryList.innerHTML = risks
    .map(
      (item) => `
      <div class="risk-item">
        <span class="risk-name">${item.name}</span>
        <span class="risk-value">${item.value}</span>
      </div>
    `,
    )
    .join("");
}

function initCharts() {
  if (typeof Chart === "undefined") return;

  const data = buildAnalyticsData();

  renderRiskCategories(data.risks);

  if (detectionOverviewChartEl) {
    detectionOverviewChart?.destroy();
    detectionOverviewChart = new Chart(detectionOverviewChartEl, {
      type: "doughnut",
      data: {
        labels: ["Safe Websites", "Phishing Websites", "Suspicious URLs"],
        datasets: [
          {
            data: [data.safe, data.phishing, data.suspicious],
            backgroundColor: ["#22c55e", "#ef4444", "#f59e0b"],
            borderColor: ["#052e16", "#450a0a", "#78350f"],
            borderWidth: 2,
            hoverOffset: 10,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#e2e8f0", usePointStyle: true, padding: 18 },
          },
        },
      },
    });
  }

  if (weeklyScanChartEl) {
    weeklyScanChart?.destroy();
    weeklyScanChart = new Chart(weeklyScanChartEl, {
      type: "line",
      data: {
        labels: data.weeklyLabels,
        datasets: [
          {
            label: "Scans",
            data: data.weeklyScans,
            borderColor: "#3b82f6",
            backgroundColor: "rgba(59,130,246,0.18)",
            tension: 0.35,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            ticks: { color: "#cbd5e1" },
            grid: { color: "rgba(255,255,255,0.06)" },
          },
          y: {
            ticks: { color: "#cbd5e1" },
            grid: { color: "rgba(255,255,255,0.06)" },
          },
        },
      },
    });
  }

  if (detectionTrendChartEl) {
    detectionTrendChart?.destroy();
    detectionTrendChart = new Chart(detectionTrendChartEl, {
      type: "bar",
      data: {
        labels: data.weeklyLabels,
        datasets: [
          { label: "Safe", data: data.trendSafe, backgroundColor: "#22c55e" },
          {
            label: "Phishing",
            data: data.trendPhishing,
            backgroundColor: "#ef4444",
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#e2e8f0", usePointStyle: true },
          },
        },
        scales: {
          x: {
            ticks: { color: "#cbd5e1" },
            grid: { color: "rgba(255,255,255,0.06)" },
          },
          y: {
            ticks: { color: "#cbd5e1" },
            grid: { color: "rgba(255,255,255,0.06)" },
          },
        },
      },
    });
  }
}

function updateStats() {
  const history = getHistoryForAnalytics();

  const totalScans = history.length;
  const safeCount = history.filter(
    (item) =>
      String(item.label || item.status || item.verdict || "")
        .toLowerCase()
        .includes("legit") ||
      String(item.label || item.status || item.verdict || "")
        .toLowerCase()
        .includes("safe"),
  ).length;

  const phishingCount = history.filter((item) =>
    String(item.label || item.status || item.verdict || "")
      .toLowerCase()
      .includes("phish"),
  ).length;

  const today = new Date();
  const todayScans = history.filter((item) => {
    const d = new Date(
      item.timestamp || item.date || item.createdAt || Date.now(),
    );
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  }).length;

  const confidenceValues = history
    .map((item) => Number(item.confidence))
    .filter((n) => !Number.isNaN(n));

  const avgConfidence = confidenceValues.length
    ? Math.round(
        (confidenceValues.reduce((a, b) => a + b, 0) /
          confidenceValues.length) *
          100,
      )
    : null;

  if (statTotal) animateCount(statTotal, totalScans);
  if (statLegit) animateCount(statLegit, safeCount);
  if (statPhishing) animateCount(statPhishing, phishingCount);
  if (statToday) animateCount(statToday, todayScans);

  if (statAccuracy) statAccuracy.textContent = "97.06%";
  if (statAvgConfidence) {
    statAvgConfidence.textContent =
      avgConfidence === null ? "N/A" : `${avgConfidence}%`;
  }

  initCharts();
}

function showError(message) {
  resultIcon.innerHTML = '<i class="bi bi-exclamation-circle-fill"></i>';
  resultTitle.textContent = "Error";
  resultMessage.textContent = message;
  riskLevelText.textContent = "Unknown";
  confidenceText.textContent = "";
  scanDurationText.textContent = "";
  confidenceFill.style.width = "0%";
  reasonsList.innerHTML =
    "<li class='reason-item'>Unable to analyze the URL.</li>";
  threatSummary.innerHTML =
    '<p class="placeholder">Error analyzing threats</p>';
  recommendationsList.innerHTML =
    '<p class="placeholder">Unable to generate recommendations</p>';

  // Reset progress circle
  if (progressCircle) {
    progressCircle.style.strokeDasharray = "0 565.48";
  }

  const statusMain = document.querySelector(".security-status-main");
  if (statusMain) {
    statusMain.className = "security-status-main phishing";
  }

  const resultSection = document.getElementById("resultSection");
  if (resultSection) {
    resultSection.classList.remove("hidden");
  }
}

function escapeHtml(value) {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function playScanTimeline() {
  const scanOverlay = document.getElementById("scanOverlay");
  const timelineSteps = Array.from(document.querySelectorAll(".scan-step"));

  if (!scanOverlay) return;

  scanOverlay.classList.remove("hidden");
  timelineSteps.forEach((step) => step.classList.remove("active", "done"));
  await sleep(250);

  for (let i = 0; i < timelineSteps.length; i++) {
    timelineSteps[i].classList.add("active");
    await sleep(650);
    timelineSteps[i].classList.remove("active");
    timelineSteps[i].classList.add("done");
  }
}

function hideScanTimeline() {
  const scanOverlay = document.getElementById("scanOverlay");
  if (scanOverlay) scanOverlay.classList.add("hidden");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

checkBtn.addEventListener("click", async () => {
  const url = urlInput.value.trim();

  if (!url) {
    showError("Please enter a URL");
    return;
  }

  if (!VALID_URL_REGEX.test(url)) {
    showError("Invalid URL format. Include http:// or https://");
    return;
  }

  checkBtn.disabled = true;

  try {
    const requestPromise = fetch("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }).then((res) => res.json());

    const [result] = await Promise.all([requestPromise, playScanTimeline()]);

    hideScanTimeline();
    displayResult(result);
    saveToHistory(result);
    refreshDashboard();
  } catch (error) {
    hideScanTimeline();
    console.error("Error:", error);
    showError(error.message || "Failed to analyze URL.");
  } finally {
    checkBtn.disabled = false;
  }
});
