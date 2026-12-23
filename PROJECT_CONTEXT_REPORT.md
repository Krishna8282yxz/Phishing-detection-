# Phishing Detection Project Context Report

## 1. Project Summary

This project is a machine-learning-assisted phishing URL detection system. A user submits a URL through a Flask web dashboard, REST API, or Chrome extension. The backend extracts URL, webpage, DNS, and WHOIS signals, sends the resulting 30-feature vector to a saved model, optionally checks VirusTotal reputation, and returns a phishing/legitimate classification with confidence, risk level, reasons, feature values, and scan duration.

The project currently contains two generations of documentation/code:

- **Current runtime:** 30-feature extractor and a saved `XGBClassifier` artifact named `xgboost_model.pkl`.
- **Older training/documentation:** an 8-feature `RandomForestClassifier` workflow that saves `phishing_model.pkl`.

The current runtime is the authoritative implementation for how the application operates.

## 2. Main Objectives

- Detect suspicious or phishing URLs in real time.
- Combine machine-learning predictions with interpretable security heuristics.
- Enrich results with VirusTotal reputation data when an API key is configured.
- Provide a web dashboard for manual URL scans and scan history.
- Provide a Chrome extension for automatic scanning of visited pages.
- Return an API response that can be consumed by other clients.

## 3. Architecture

```text
Web dashboard or Chrome extension
              |
              v
       Flask POST /predict
              |
              v
    PhishingDetector.detect(url)
       |                    |
       v                    v
PhishingModelLoader   ReputationChecker
       |
       v
PhishingFeatureExtractor
       |
       +--> URL parsing
       +--> HTTP page fetch and redirect inspection
       +--> DNS lookup
       +--> WHOIS lookup
       +--> HTML parsing with BeautifulSoup
       |
       v
30 numeric features -> xgboost_model.pkl -> prediction probability
              |
              v
classification, risk, reasons, VirusTotal data, feature map
```

## 4. Important Files

| File                                                                    | Responsibility                                                                                             |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `app.py`                                                                | Flask application, URL sanitization, `/`, `/predict`, and `/health` routes.                                |
| `detector.py`                                                           | Main detection orchestration, one-hour result cache, risk classification, and explanation generation.      |
| `feature_extractor.py`                                                  | Builds the 30-feature vector using URL, HTML, DNS, WHOIS, and redirect signals.                            |
| `model_loader.py`                                                       | Loads `xgboost_model.pkl`, validates feature count, performs prediction, and returns feature mappings.     |
| `reputation_checker.py`                                                 | Queries VirusTotal URL reputation and caches results for six hours.                                        |
| `train_model.py`                                                        | Older Random Forest training pipeline; currently not aligned with the runtime artifact.                    |
| `xgboost_model.pkl`                                                     | Current saved runtime model. Verified type: `XGBClassifier`; expected input: 30 features; classes: `0, 1`. |
| `templates/index.html`                                                  | Web dashboard markup.                                                                                      |
| `static/script.js`                                                      | Dashboard requests, result rendering, charts, theme, recommendations, and local history.                   |
| `static/style.css`                                                      | Dashboard styling and responsive layout.                                                                   |
| `chrome_extension/manifest.json`                                        | Chrome Manifest V3 configuration and permissions.                                                          |
| `chrome_extension/background.js`                                        | Automatic scans, tab listeners, cache, badge, notifications, and backend health checks.                    |
| `chrome_extension/popup.html`                                           | Extension popup markup.                                                                                    |
| `chrome_extension/popup.js`                                             | Popup state management and result display.                                                                 |
| `chrome_extension/popup.css`                                            | Popup styling.                                                                                             |
| `requirements.txt`                                                      | Python dependencies.                                                                                       |
| `README.md`, `MODEL_GUIDE.md`, `EXECUTION_GUIDE.md`, `BUILD_SUMMARY.md` | Existing project documentation, mostly describing the older model version.                                 |

## 5. Current Feature Engineering

`PhishingFeatureExtractor.FEATURE_NAMES` defines these 30 features, in this exact order:

1. `UsingIP`
2. `LongURL`
3. `ShortURL`
4. `Symbol@`
5. `Redirecting//`
6. `PrefixSuffix-`
7. `SubDomains`
8. `HTTPS`
9. `DomainRegLen`
10. `Favicon`
11. `NonStdPort`
12. `HTTPSDomainURL`
13. `RequestURL`
14. `AnchorURL`
15. `LinksInScriptTags`
16. `ServerFormHandler`
17. `InfoEmail`
18. `AbnormalURL`
19. `WebsiteForwarding`
20. `StatusBarCust`
21. `DisableRightClick`
22. `UsingPopupWindow`
23. `IframeRedirection`
24. `AgeofDomain`
25. `DNSRecording`
26. `WebsiteTraffic`
27. `PageRank`
28. `GoogleIndex`
29. `LinksPointingToPage`
30. `StatsReport`

### Extraction behavior

- Adds `http://` when a scheme is missing.
- Detects IP-address hosts, long URLs, URL shorteners, `@`, repeated redirects, hyphenated domains, subdomains, HTTPS, non-standard ports, suspicious tokens, and embedded HTTPS text.
- Fetches the page with redirects enabled, a six-second timeout, retries, and a browser-like User-Agent.
- Parses HTML to inspect favicons, external resources, anchors, forms, scripts, iframes, popups, right-click disabling, status-bar manipulation, and meta refresh.
- Performs DNS resolution and WHOIS lookup concurrently with page fetching.
- Caches page, DNS, WHOIS, and domain information for 24 hours.
- `WebsiteTraffic`, `PageRank`, and `StatsReport` currently return `0.0` placeholders.

## 6. Model and Classification

The saved runtime artifact was inspected and is an `XGBClassifier` with:

- 30 expected input features.
- Classes `[0, 1]`.
- Probability output through `predict_proba()`.

`model_loader.py` returns the model prediction, maximum class probability, and a dictionary mapping the 30 feature names to values.

`detector.py` currently interprets:

- Model prediction `0` as phishing.
- Model prediction `1` as legitimate.
- A VirusTotal malicious count of 3 or more as phishing, regardless of the model prediction.

The returned API score is `0` for phishing and `1` for legitimate. Confidence is the maximum model class probability; it is not a calibrated probability of safety.

## 7. Flask API

### `GET /`

Renders the web dashboard from `templates/index.html`.

### `POST /predict`

Request body:

```json
{
  "url": "https://example.com"
}
```

Successful response shape:

```json
{
  "prediction": 1,
  "prediction_label": "Legitimate",
  "confidence": 0.98,
  "risk_level": "Low Risk",
  "score": 1,
  "url": "https://example.com",
  "reasons": ["..."],
  "scan_duration": 1.2345,
  "feature_count": 30,
  "features": {
    "UsingIP": 0.0,
    "HTTPS": 1.0
  },
  "virus_total": {
    "status": "missing_api_key",
    "malicious": 0,
    "suspicious": 0,
    "harmless": 0
  }
}
```

Invalid or missing URLs return HTTP 400. Unexpected failures return HTTP 500 with an error message and exception details.

### `GET /health`

Returns backend status, detector name, and configured model path:

```json
{
  "status": "ok",
  "detector": "xgboost",
  "model_path": "xgboost_model.pkl"
}
```

## 8. Web Dashboard

The web UI supports:

- URL validation and manual scanning.
- Phishing/legitimate verdict display.
- Confidence and risk-level indicators.
- Scan duration.
- Security score visualization.
- Detection reasons and recommendations.
- VirusTotal harmless, suspicious, and malicious counts.
- URL feature cards and URL breakdown.
- Recent scan history stored in browser `localStorage`, limited to 50 entries.
- Search/filter/sort and charts.
- Dark/light theme switching.
- Copying the scanned URL.

The dashboard uses Bootstrap, Bootstrap Icons, Chart.js, and Google Fonts from CDNs.

Important implementation detail: the frontend's visual explainable-AI cards use additional client-side heuristics. Some displayed values, such as domain age or redirects, are not direct API fields; the frontend may show them as unknown or use placeholders even though related values exist inside the returned feature map.

## 9. Chrome Extension

The extension is a Manifest V3 Chrome extension named **Phishing Detection Shield**.

### Behavior

- Scans completed page loads through `chrome.tabs.onUpdated`.
- Scans when the active tab changes through `chrome.tabs.onActivated`.
- Ignores Chrome internal pages, extension pages, local files, localhost, and loopback URLs.
- Sends requests to `http://127.0.0.1:5000/predict`.
- Stores results in `chrome.storage.local`.
- Caches each URL for 24 hours.
- Keeps the last 100 history entries.
- Enforces a 500 ms in-memory request delay.
- Shows a green check, warning badge, or red phishing badge.
- Displays a browser notification when the result is phishing.
- Checks backend health every 60 seconds.
- Popup states include loading, ignored, error, pending, and result.
- Popup supports manual rescanning and recent scan history.

## 10. Installation and Execution

### Backend

```powershell
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5000`.

### API checks

```powershell
curl http://127.0.0.1:5000/health
```

```powershell
curl -X POST http://127.0.0.1:5000/predict `
  -H "Content-Type: application/json" `
  -d '{"url":"https://example.com"}'
```

### Chrome extension

1. Start the Flask backend.
2. Open `chrome://extensions/`.
3. Enable Developer mode.
4. Select **Load unpacked**.
5. Choose the `chrome_extension` directory.
6. Visit an HTTP/HTTPS website and open the extension popup.

## 11. Dependencies

Declared in `requirements.txt`:

- Flask 2.3.3
- joblib 1.3.2
- python-dateutil 2.8.2
- scikit-learn 1.4.2
- pandas 2.2.2
- NumPy 1.26.4
- requests
- beautifulsoup4
- tldextract
- python-whois
- XGBoost

The code also imports `flask_cors` and `dotenv`, so `Flask-CORS` and `python-dotenv` should be included in the environment even though they are missing from `requirements.txt`. `Pillow` is optional for icon generation.

## 12. Training Status and Documentation Mismatch

`train_model.py` currently:

- Uses `RandomForestClassifier`, not XGBoost.
- Uses the current 30-feature extractor despite comments/documentation describing 8 features.
- Generates 15 phishing and 15 legitimate examples repeated 30 times, producing 900 rows, not 500.
- Labels phishing as `1` and legitimate as `0`, while runtime detection interprets `0` as phishing and `1` as legitimate.
- Saves `phishing_model.pkl`, while runtime loads `xgboost_model.pkl`.
- Initializes a `StandardScaler` but does not fit, use, or save it.
- Has optional grid search, evaluation, cross-validation, and feature-importance reporting.

Therefore, the old reported metrics such as 94% accuracy, 92% precision, 88% recall, and 0.97 ROC-AUC should be treated as historical/documentation claims, not verified metrics for the current `xgboost_model.pkl` artifact. The current workspace does not include a matching training script for that XGBoost artifact or a real labeled dataset.

## 13. Testing Status

There is no automated Python test suite or test directory. Testing is primarily manual and documented in `chrome_extension/TESTING_GUIDE.md`.

Manual test areas include:

- `/health` and `/predict` responses.
- Valid and invalid URL handling.
- Extension installation and popup rendering.
- Automatic scans on page load and tab activation.
- Cache expiry and cache hits.
- Rate limiting.
- Badge and notification behavior.
- Backend outage handling.
- Multiple-tab behavior.
- Manifest JSON validation.

## 14. Current Limitations and Security Risks

- Flask runs with `debug=True` and listens on `0.0.0.0:5000`; this is for development only.
- `CORS(app)` permits all origins.
- `/predict` fetches arbitrary user-controlled URLs, creating an SSRF risk. Private IPs, internal hostnames, and dangerous redirect destinations are not blocked.
- No authentication, server-side rate limiting, or request-size limits are implemented.
- API errors expose exception details to clients.
- Submitted URLs may be sent to VirusTotal when a key is configured.
- In-memory caches have no maximum size.
- WHOIS, DNS, remote page fetches, and HTML parsing can be slow or unavailable.
- Several model features are placeholders, and confidence is not calibrated security certainty.
- A small repeated synthetic dataset would not provide reliable real-world performance estimates.
- The saved runtime model's training provenance and verified evaluation metrics are not present in the workspace.
- Domain comparisons use substring matching in some feature checks, which can produce false same-domain matches.
- The extension has broad `http://*/*` and `https://*/*` host permissions even though its backend target is local.
- `.env` and `VT_API_KEY` must never be committed or distributed.

## 15. Recommended Next Improvements

1. Align `train_model.py`, labels, feature order, model filename, and runtime interpretation.
2. Add a real labeled dataset and reproducible evaluation script for the current XGBoost model.
3. Add automated unit and integration tests for URL parsing, feature extraction, API responses, and label mapping.
4. Add SSRF protections: block private/reserved addresses, validate redirects, limit response size, and restrict protocols.
5. Disable debug mode and bind only to localhost for local use or deploy behind a production WSGI server.
6. Add `Flask-CORS` and `python-dotenv` to `requirements.txt`.
7. Remove exception details from production API responses.
8. Add bounded, thread-safe caches and server-side request throttling.
9. Make the frontend use the backend's returned feature map consistently instead of separate placeholder heuristics.
10. Narrow extension host permissions where possible and document the permission rationale.

## 16. Short ChatGPT Handoff Prompt

Use this project context when asking ChatGPT for help:

> I am developing a phishing URL detection system in Python. The backend is Flask (`app.py`) and exposes `/predict` and `/health`. The runtime pipeline is `PhishingDetector` -> `PhishingModelLoader` -> `PhishingFeatureExtractor`, with optional VirusTotal enrichment through `ReputationChecker`. The current saved model is `xgboost_model.pkl`, verified as an `XGBClassifier` expecting 30 features. The extractor uses URL, HTML, DNS, WHOIS, redirect, form, script, iframe, and domain signals. The project also has a JavaScript web dashboard under `templates/` and `static/`, plus a Manifest V3 Chrome extension under `chrome_extension/` that automatically scans tabs and calls the local Flask API. The older documentation and `train_model.py` describe an 8-feature Random Forest model and are inconsistent with the current runtime. There are no automated tests. When suggesting changes, preserve the current 30-feature runtime contract, explicitly account for the model-label mapping (`0 = phishing`, `1 = legitimate` in runtime), and consider SSRF, debug mode, unrestricted CORS, missing dependencies, and model reproducibility.
