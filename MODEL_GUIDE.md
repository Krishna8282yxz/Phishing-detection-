# Phishing URL Detection Model with scikit-learn

A complete machine learning solution for detecting phishing URLs using scikit-learn's Random Forest classifier. This guide explains each step of building, training, and deploying the model.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Dataset & Features](#dataset--features)
4. [Step-by-Step Implementation](#step-by-step-implementation)
5. [Running the Model](#running-the-model)
6. [Results & Interpretation](#results--interpretation)
7. [Deployment](#deployment)

---

## Overview

This project demonstrates a complete machine learning workflow for phishing detection:

- **Algorithm**: Random Forest Classifier
- **Framework**: scikit-learn
- **Language**: Python
- **Features**: 8 URL-based features engineered from domain and path analysis
- **Use Cases**: Email security, browser extensions, web proxies, API protection

### Why Random Forest for Phishing Detection?

| Aspect                       | Benefit                                                               |
| ---------------------------- | --------------------------------------------------------------------- |
| **Ensemble Learning**        | Multiple decision trees reduce overfitting and improve generalization |
| **Feature Importance**       | Identifies which URL characteristics matter most                      |
| **Non-linear Relationships** | Captures complex patterns without explicit feature engineering        |
| **Robustness**               | Handles noisy data and outliers well                                  |
| **Interpretability**         | More explainable than neural networks                                 |
| **Speed**                    | Fast inference suitable for real-time detection                       |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    PHISHING DETECTION SYSTEM                 │
└─────────────────────────────────────────────────────────────┘

TRAINING PIPELINE:
  URL Dataset (phishing_dataset.csv)
         ↓
  Feature Extraction (8 features per URL)
         ↓
  Train/Test Split (80/20)
         ↓
  Random Forest Training
         ↓
  Model Evaluation & Metrics
         ↓
  Save Model (phishing_model.pkl)

INFERENCE PIPELINE:
  New URL
    ↓
  Feature Extraction (feature_extractor.py)
    ↓
  Loaded Model (model_loader.py)
    ↓
  Prediction: Phishing or Legitimate
    ↓
  Confidence Score & Explanation

DEPLOYMENT:
  Flask Web App (app.py)
    ↓
  REST API Endpoint (/predict)
    ↓
  Browser/Client Interface
```

---

## Dataset & Features

### The 8 Features

Each URL is converted to 8 numerical features:

| #   | Feature           | Type    | Meaning                                 | Phishing Signal                                       |
| --- | ----------------- | ------- | --------------------------------------- | ----------------------------------------------------- |
| 1   | **LongURL**       | Binary  | URL length > 54 chars                   | Phishing URLs tend to be longer to hide intent        |
| 2   | **UsingIP**       | Binary  | Contains IP address (e.g., 192.168.1.1) | Attackers hide behind IP to avoid domain registration |
| 3   | **ShortURL**      | Binary  | Uses shortener (bit.ly, tinyurl.com)    | Hides actual destination                              |
| 4   | **Symbol@**       | Binary  | Contains @ symbol                       | Browser interprets text before @ as username          |
| 5   | **Redirecting//** | Binary  | Has // in path (abnormal redirect)      | Indicates obfuscation attempt                         |
| 6   | **PrefixSuffix-** | Binary  | Hyphen in domain name                   | Homograph attack (looks like legitimate domain)       |
| 7   | **SubDomains**    | Numeric | Number of subdomains                    | Many subdomains suggest layered deception             |
| 8   | **HTTPS**         | Binary  | Uses HTTPS protocol                     | Legitimate sites prefer HTTPS                         |

### Example Feature Extraction

```python
from feature_extractor import PhishingFeatureExtractor

extractor = PhishingFeatureExtractor()

# Legitimate URL
url1 = "https://www.google.com"
features1 = extractor.extract_features(url1)
# [0, 0, 0, 0, 0, 0, 0, 1] = Low risk

# Phishing URL
url2 = "http://192.168.1.1/secure/login"
features2 = extractor.extract_features(url2)
# [0, 1, 0, 0, 0, 0, 0, 0] = High risk (IP address!)

# Suspicious URL
url3 = "http://verify-amazon-account-secure.co"
features3 = extractor.extract_features(url3)
# [1, 0, 0, 0, 0, 1, 1, 0] = Medium risk (long, hyphen, subdomain)
```

### Why These Features?

These 8 features were selected based on:

- **Phishing research**: Industry reports and academic studies
- **Common attack patterns**: Top phishing techniques
- **Extractability**: Can be computed from URL alone (no network requests)
- **Interpretability**: Each feature has clear meaning

---

## Step-by-Step Implementation

### Step 1: Data Loading & Preprocessing

**File**: `train_model.py`, method `load_phishing_dataset()`

```python
# Load your dataset
df = pd.read_csv('phishing_dataset.csv')
# Expected columns: 'url', 'label' (1=phishing, 0=legitimate)

print(f"Dataset size: {len(df)} URLs")
print(f"Class distribution:\n{df['label'].value_counts()}")
```

**What it does**:

- Loads phishing URLs and labels from CSV
- Checks class distribution
- Generates synthetic dataset if none exists
- Validates data quality

**Key Insight**: Unbalanced datasets (e.g., 90% legitimate, 10% phishing) can bias models.
Use stratified split to maintain distribution.

---

### Step 2: Feature Engineering

**File**: `train_model.py`, method `extract_features_from_urls()`

```python
# Extract features from each URL
for url in df['url']:
    features = extractor.extract_features(url)
    # Returns: [LongURL, UsingIP, ShortURL, Symbol@, Redirecting//,
    #           PrefixSuffix-, SubDomains, HTTPS]
```

**What it does**:

- Parses each URL using regex and urllib
- Computes 8 numerical features
- Creates feature matrix X (shape: n_samples × 8)
- Creates label vector y (shape: n_samples)

**Output Example**:

```
URL: http://192.168.1.1/secure-login-verify
Features: [0, 1, 0, 0, 1, 1, 0, 0] = [LongURL, UsingIP, ...]
Label: 1 (phishing)
```

---

### Step 3: Train-Test Split

**File**: `train_model.py`, method `split_train_test()`

```python
# Stratified split (maintains class distribution)
X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=0.2,           # 20% testing data
    stratify=y,              # Keep same class ratio in both sets
    random_state=42          # Reproducibility
)
```

**What it does**:

- **Training set (80%)**: Data used to train the model
- **Testing set (20%)**: Data held back to evaluate model

**Why stratified split?**

- Ensures both sets have same class proportion
- Prevents one set from having mostly one class
- Gives reliable performance estimates

**Best Practice**: Never train and test on same data!

---

### Step 4: Model Selection & Training

**File**: `train_model.py`, method `train_model()`

### Why Random Forest?

Random Forest = Ensemble of Decision Trees

```
Decision Tree: Single tree, can overfit
        ↓
Random Forest: Multiple trees, each trained on random subset
        ↓
Final Prediction: Majority vote among all trees
        ↓
Result: Better generalization, more robust
```

### Key Hyperparameters

```python
model = RandomForestClassifier(
    n_estimators=100,        # 100 trees (more = better but slower)
    max_depth=15,            # Max tree depth (prevents overfitting)
    min_samples_split=5,     # Min samples to split node
    min_samples_leaf=2,      # Min samples in leaf node
    random_state=42,         # For reproducibility
    class_weight='balanced'  # Handle class imbalance
)

# Train on full training set
model.fit(X_train, y_train)
```

**What each parameter does**:
| Parameter | Effect | Too Small | Too Large |
|-----------|--------|-----------|-----------|
| `n_estimators` | Number of trees | Underfitting | Slow |
| `max_depth` | Tree depth limit | Underfitting | Overfitting |
| `min_samples_split` | Min to split node | Overfitting | Underfitting |

---

### Step 5A: Cross-Validation

**File**: `train_model.py`, method `cross_validate_model()`

```python
# 5-Fold Cross-Validation
cv_scores = cross_val_score(
    model, X_train, y_train,
    cv=5,
    scoring='accuracy'
)

print(f"CV Scores: {cv_scores}")  # e.g., [0.94, 0.96, 0.95, 0.94, 0.97]
print(f"Mean ± Std: {cv_scores.mean():.4f} ± {cv_scores.std():.4f}")
```

**How it works**:

```
Dataset Split into 5 Folds:
[Fold1][Fold2][Fold3][Fold4][Fold5]

Iteration 1: Train on [2-5], Test on [1] → Accuracy₁
Iteration 2: Train on [1,3-5], Test on [2] → Accuracy₂
...
Iteration 5: Train on [1-4], Test on [5] → Accuracy₅

Final CV Score = Average of all 5 accuracies
```

**Benefits**:

- Uses all data for both training and testing
- More reliable estimate than single train-test split
- Detects overfitting

---

### Step 5B: Hyperparameter Tuning (Optional)

**File**: `train_model.py`, method `hyperparameter_tuning()`

```python
param_grid = {
    'n_estimators': [50, 100, 150],
    'max_depth': [10, 15, 20],
    'min_samples_split': [3, 5, 7]
}

grid_search = GridSearchCV(
    RandomForestClassifier(),
    param_grid,
    cv=5,
    n_jobs=-1
)

grid_search.fit(X_train, y_train)
print(f"Best params: {grid_search.best_params_}")
print(f"Best CV score: {grid_search.best_score_:.4f}")

# Use best model
model = grid_search.best_estimator_
```

**Process**: Tests all parameter combinations, returns best one.
**Cost**: Computationally expensive but finds optimal parameters.

---

### Step 6: Model Evaluation

**File**: `train_model.py`, method `evaluate_model()`

#### Confusion Matrix

```
                Predicted Phishing    Predicted Legitimate
Actual Phishing        TP                    FN
Actual Legitimate      FP                    TN

TP (True Positive):  Correctly identified phishing ✓
TN (True Negative):  Correctly identified legitimate ✓
FP (False Positive): Flagged legitimate as phishing ✗ (annoying)
FN (False Negative): Missed phishing ✗✗ (dangerous!)
```

#### Key Metrics

```python
Accuracy = (TP + TN) / Total
         = "Overall correctness"
         = GOOD FOR: Balanced datasets

Precision = TP / (TP + FP)
          = "Of predicted phishing, how many correct?"
          = GOOD FOR: Minimizing false alarms

Recall = TP / (TP + FN)
       = "Of actual phishing, how many we catch?"
       = GOOD FOR: Eliminating false negatives (missing phishing)
       = MOST IMPORTANT for phishing detection!

F1-Score = 2 × (Precision × Recall) / (Precision + Recall)
         = Harmonic mean of precision & recall
         = GOOD FOR: Imbalanced datasets

ROC-AUC = Area under Receiver Operating Characteristic curve
        = 0.5 (random) to 1.0 (perfect)
        = GOOD FOR: Comparing different models
```

#### Example Results

```
Accuracy:  0.95   (95% of all URLs classified correctly)
Precision: 0.92   (92% of detected phishing are actually phishing)
Recall:    0.89   (89% of phishing URLs are caught)
F1-Score:  0.90   (Good balance between precision and recall)
ROC-AUC:   0.97   (Near-perfect discrimination)

Confusion Matrix:
  True Negatives:  95    (Correctly identified legitimate)
  False Positives: 8     (Legitimate flagged as phishing)
  False Negatives: 12    (Phishing missed)
  True Positives:  185   (Correctly identified phishing)
```

---

### Step 7: Model Persistence

**File**: `train_model.py`, method `save_model()`

```python
# Save trained model using joblib
joblib.dump(model, 'phishing_model.pkl')

# Why joblib over pickle?
# - Better for NumPy arrays
# - Efficient compression
# - Cross-platform compatibility
```

**What's saved**:

- All model parameters (trees, thresholds, weights)
- Feature importance scores
- Ready for deployment

---

## Running the Model

### 1. Install Dependencies

```bash
pip install -r requirements.txt
```

### 2. Train the Model

```bash
python train_model.py
```

**Output**:

- Displays all 7 training steps with metrics
- Saves `phishing_model.pkl` (~5 MB)
- Saves `model_metadata.pkl`

**Typical training time**: 2-10 seconds

### 3. Test the Model (Inference)

```bash
python model_loader.py
```

**Output**: Predictions on test URLs with confidence scores

### 4. Run Web Interface

```bash
python app.py
```

Open browser: `http://localhost:5000`

---

## Results & Interpretation

### Feature Importance Analysis

After training, the model reveals which features matter most:

```python
from train_model import PhishingModelTrainer

trainer = PhishingModelTrainer()
trainer.train_complete_pipeline()

# Feature importance example output:
# 1. UsingIP              : 0.32  (32% importance)
# 2. Symbol@              : 0.18  (18% importance)
# 3. SubDomains           : 0.15  (15% importance)
# 4. LongURL              : 0.12  (12% importance)
# 5. PrefixSuffix-        : 0.11  (11% importance)
# 6. Redirecting//        : 0.08  (8% importance)
# 7. ShortURL             : 0.03  (3% importance)
# 8. HTTPS                : 0.01  (1% importance)
```

**Interpretation**:

- **UsingIP** is most important (attackers use IPs to hide identity)
- **HTTPS** is least important (many phishing sites use HTTPS now)
- Focus on top features when investigating URLs

### Prediction Example

```python
from model_loader import PhishingModelLoader

loader = PhishingModelLoader()

# Example 1: Legitimate URL
url = "https://www.google.com"
pred, confidence = loader.predict(url)
# Output: (0, 0.98) = 98% confident it's legitimate

# Example 2: Phishing URL
url = "http://192.168.1.1/secure-verify-account"
pred, confidence = loader.predict(url)
# Output: (1, 0.95) = 95% confident it's phishing

# Example 3: Ambiguous URL
url = "https://domain-with-hyphen.com"
pred, confidence = loader.predict(url)
# Output: (0, 0.55) = Only 55% confident (ambiguous)
```

---

## Deployment

### Option 1: Flask Web API (Included)

```bash
python app.py
```

**Endpoint**: POST `/predict`

```bash
curl -X POST http://localhost:5000/predict \
  -H "Content-Type: application/json" \
  -d '{"url": "http://192.168.1.1/admin"}'
```

### Option 2: Python Package

```python
from detector import PhishingDetector

detector = PhishingDetector()  # Loads model automatically
is_phishing, confidence, reasons = detector.detect(url)
```

### Option 3: Command Line

```bash
python -c "
from model_loader import PhishingModelLoader
loader = PhishingModelLoader()
pred, conf = loader.predict('http://example.com')
print(f'Phishing: {pred}, Confidence: {conf:.2%}')
"
```

---

## Improving the Model

### 1. Better Dataset

Current: Synthetic dataset (500 URLs)
Better:

- UCI Machine Learning Repository: 11,055 URLs
- Kaggle Phishing Dataset: 88,647 URLs
- Real enterprise data (if available)

### 2. Additional Features

Add:

- Domain age, reputation, SSL certificate info
- Page similarity to legitimate sites (requires network access)
- Homoglyph analysis (visually similar characters)

### 3. Advanced Models

Try:

- Gradient Boosting (XGBoost, LightGBM)
- Neural Networks (TensorFlow/PyTorch)
- Ensemble combinations

### 4. Retraining Schedule

- Retrain monthly with new phishing samples
- Monitor model drift (performance degradation)
- A/B test new model versions

---

## Troubleshooting

### Model not found error

```
Error: Model file 'phishing_model.pkl' not found
Solution: Run "python train_model.py" to train the model first
```

### Low accuracy

- Check dataset balance (roughly 50/50 phishing vs legitimate)
- Increase n_estimators (e.g., 200 trees)
- Reduce max_depth to prevent overfitting

### Model too large

- Reduce n_estimators
- Use SimpleFilter if speed matters more than accuracy

---

## Summary

This project demonstrates a complete ML workflow:

✓ **Data Preparation**: Feature engineering from raw URLs  
✓ **Model Training**: Random Forest with scikit-learn  
✓ **Evaluation**: Multiple metrics (accuracy, precision, recall)  
✓ **Deployment**: Flask API for real-world use  
✓ **Interpretability**: Understanding why model makes decisions

**Key Takeaway**: Building effective ML systems requires more than just the algorithm—it's about careful data preparation, proper evaluation, and thoughtful deployment.

---

## References

- [scikit-learn Random Forest](https://scikit-learn.org/stable/modules/ensemble.html#forests)
- [Phishing Dataset - UCI ML](https://archive.ics.uci.edu/dataset/327/phishing+websites)
- [OWASP - Phishing](https://owasp.org/www-community/attacks/phishing)
- [Understanding ROC Curves](https://scikit-learn.org/stable/modules/model_evaluation.html#roc-metrics)
