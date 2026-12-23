"""
Phishing URL Detection Model Training Script

This script demonstrates building a phishing URL detection model using scikit-learn.
It covers all the essential steps in machine learning model development.
"""

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split, cross_val_score, GridSearchCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    classification_report, confusion_matrix, accuracy_score,
    precision_score, recall_score, f1_score, roc_auc_score, roc_curve
)
import joblib
import warnings
from feature_extractor import PhishingFeatureExtractor

warnings.filterwarnings('ignore')


class PhishingModelTrainer:
    """
    Trains a phishing URL detection model using scikit-learn.
    
    Key Steps:
    1. Data Loading & Preprocessing
    2. Feature Engineering
    3. Train-Test Split
    4. Model Selection & Training
    5. Hyperparameter Tuning
    6. Model Evaluation
    7. Model Persistence
    """
    
    def __init__(self):
        self.extractor = PhishingFeatureExtractor()
        self.model = None
        self.scaler = StandardScaler()
        self.X_train = None
        self.X_test = None
        self.y_train = None
        self.y_test = None
        self.feature_names = self.extractor.get_feature_names()
    
    def load_phishing_dataset(self):
        """
        STEP 1: DATA LOADING & PREPROCESSING
        =====================================
        Load phishing dataset with URL samples and labels.
        
        Expected CSV format:
        - url: The URL string
        - label: 1 for phishing, 0 for legitimate
        
        For demo, we generate synthetic dataset or use public datasets like:
        - UCI Machine Learning Repository
        - Kaggle Phishing websites dataset
        """
        print("=" * 60)
        print("STEP 1: LOADING PHISHING DATASET")
        print("=" * 60)
        
        try:
            # Try to load existing dataset
            df = pd.read_csv('phishing_dataset.csv')
            print(f"✓ Loaded phishing_dataset.csv with {len(df)} URLs")
            print(f"✓ Features: {df.columns.tolist()}")
        except FileNotFoundError:
            print("! phishing_dataset.csv not found, generating synthetic dataset...")
            df = self._generate_synthetic_dataset()
        
        print(f"✓ Dataset size: {len(df)} samples")
        print(f"✓ Class distribution:\n{df['label'].value_counts()}\n")
        
        return df
    
    def _generate_synthetic_dataset(self):
        """
        Generate synthetic phishing and legitimate URLs for demonstration.
        
        In production, use real datasets from:
        - https://www.kaggle.com/datasets/eswarchandt/phishing-websites-data
        - https://archive.ics.uci.edu/dataset/327/phishing+websites
        """
        print("Generating 500 synthetic phishing and legitimate URLs...")
        
        phishing_urls = [
            'http://192.168.1.1/',
            'http://123.456.789.0/login.html',
            'https://bit.ly/secure-verify-account',
            'http://payp@l-security.com/signin',
            'http://evil-bank.com//redirect.php',
            'https://verify-amazon-security.co/account',
            'http://10.0.0.5/admin',
            'https://secure-login-update-now.com',
            'http://www-amazon.com/verify',
            'https://confirm-paypal-verify.tk',
            'http://204.124.174.194/authenticate',
            'https://short.link/banklogin',
            'http://bank@secure.com/signin',
            'https://sign-in-authenticate-banking.xyz',
            'http://suspicious-url-that-is-very-long-and-contains-many-hyphens-and-redirects.com//path',
        ] * 30  # Repeat to create dataset
        
        legitimate_urls = [
            'https://www.google.com',
            'https://www.amazon.com/products',
            'https://github.com/user/repo',
            'https://stackoverflow.com/questions',
            'https://www.wikipedia.org/wiki/Python',
            'https://www.youtube.com/watch',
            'https://www.linkedin.com/in/profile',
            'https://www.facebook.com/page',
            'https://www.twitter.com/user',
            'https://www.medium.com/@author',
            'https://docs.python.org/3/',
            'https://www.github.com/tensorflow/tensorflow',
            'https://mail.google.com',
            'https://drive.google.com',
            'https://www.coursera.org/courses',
        ] * 30
        
        urls = phishing_urls + legitimate_urls
        labels = [1] * len(phishing_urls) + [0] * len(legitimate_urls)
        
        df = pd.DataFrame({'url': urls, 'label': labels})
        df = df.sample(frac=1, random_state=42).reset_index(drop=True)
        
        print(f"✓ Generated {len(df)} synthetic URLs")
        return df
    
    def extract_features_from_urls(self, df):
        """
        STEP 2: FEATURE ENGINEERING
        ===========================
        Extract numerical features from URL strings.
        
        The 8 features extracted:
        1. LongURL: Is URL length > 54? (Phishing URLs tend to be longer)
        2. UsingIP: Does URL contain IP address? (Phishing trick to hide domain)
        3. ShortURL: Does URL use a shortener service? (Hides real destination)
        4. Symbol@: Contains @ symbol? (Browser interprets this as user separation)
        5. Redirecting//: Has // in path? (Indicates abnormal redirection)
        6. PrefixSuffix-: Has hyphen in domain? (Makes domain look legitimate)
        7. SubDomains: Number of subdomains (>2 is suspicious)
        8. HTTPS: Uses HTTPS protocol? (Legitimate sites prefer HTTPS)
        
        Output: Feature matrix X with shape (n_samples, 8)
        """
        print("=" * 60)
        print("STEP 2: FEATURE EXTRACTION")
        print("=" * 60)
        print(f"Extracting {len(self.feature_names)} features from each URL: {self.feature_names}\n")
        
        # Extract features for each URL
        features_list = []
        for url in df['url']:
            features = self.extractor.extract_features(url)
            features_list.append(features)
        
        # Create feature DataFrame
        X = pd.DataFrame(features_list, columns=self.feature_names)
        y = df['label'].values
        
        print("✓ Feature extraction complete")
        print(f"✓ Feature matrix shape: {X.shape}")
        print(f"✓ Sample features (first 5 URLs):\n{X.head()}\n")
        print(f"✓ Feature statistics:\n{X.describe()}\n")
        
        return X, y
    
    def split_train_test(self, X, y, test_size=0.2, random_state=42):
        """
        STEP 3: TRAIN-TEST SPLIT
        ========================
        Split data into training and testing sets.
        
        - Training set (80%): Used to train the model
        - Testing set (20%): Used to evaluate model performance on unseen data
        
        Using stratified split to maintain class distribution in both sets.
        """
        print("=" * 60)
        print("STEP 3: TRAIN-TEST SPLIT")
        print("=" * 60)
        
        self.X_train, self.X_test, self.y_train, self.y_test = train_test_split(
            X, y,
            test_size=test_size,
            random_state=random_state,
            stratify=y  # Maintain class distribution
        )
        
        print(f"✓ Training set size: {len(self.X_train)} ({100*(1-test_size):.0f}%)")
        print(f"✓ Testing set size: {len(self.X_test)} ({100*test_size:.0f}%)")
        print(f"✓ Training set class distribution: {np.bincount(self.y_train)}")
        print(f"✓ Testing set class distribution: {np.bincount(self.y_test)}\n")
    
    def train_model(self):
        """
        STEP 4: MODEL SELECTION & TRAINING
        ==================================
        Train Random Forest classifier on training data.
        
        Why Random Forest?
        - Handles both numerical and categorical data
        - Robust to outliers and missing values
        - Provides feature importance scores
        - Less prone to overfitting than decision trees
        - Good for classification problems
        
        Algorithm Overview:
        - Creates multiple decision trees on random subsets of data
        - Each tree makes independent predictions
        - Final prediction is majority vote among all trees
        - This ensemble approach reduces variance and improves generalization
        """
        print("=" * 60)
        print("STEP 4: MODEL TRAINING")
        print("=" * 60)
        print("Training Random Forest Classifier...")
        print("This model uses an ensemble of decision trees to make predictions.\n")
        
        # Initialize model
        self.model = RandomForestClassifier(
            n_estimators=100,      # Number of trees in the forest
            max_depth=15,          # Max depth of each tree
            min_samples_split=5,   # Min samples required to split a node
            min_samples_leaf=2,    # Min samples required at leaf node
            random_state=42,
            n_jobs=-1,             # Use all processors
            class_weight='balanced' # Handle class imbalance
        )
        
        # Train the model
        self.model.fit(self.X_train, self.y_train)
        
        print("✓ Model training complete")
        print(f"✓ Number of trees: {self.model.n_estimators}")
        print(f"✓ Training accuracy: {self.model.score(self.X_train, self.y_train):.4f}\n")
    
    def cross_validate_model(self):
        """
        STEP 5A: CROSS-VALIDATION
        =========================
        Use k-fold cross-validation to estimate model performance.
        
        How it works:
        1. Split training data into k folds (e.g., 5 folds)
        2. Train model on k-1 folds, test on remaining fold
        3. Repeat k times, each time using different fold for testing
        4. Calculate average performance across all folds
        
        Benefits:
        - Better estimate of model generalization
        - Uses all data for both training and testing
        - Detects overfitting
        """
        print("=" * 60)
        print("STEP 5A: CROSS-VALIDATION")
        print("=" * 60)
        
        cv_scores = cross_val_score(
            self.model, self.X_train, self.y_train,
            cv=5,  # 5-fold cross-validation
            scoring='accuracy'
        )
        
        print(f"✓ 5-Fold Cross-Validation Scores: {cv_scores}")
        print(f"✓ Mean CV Accuracy: {cv_scores.mean():.4f} (+/- {cv_scores.std():.4f})\n")
        
        return cv_scores.mean()
    
    def hyperparameter_tuning(self):
        """
        STEP 5B: HYPERPARAMETER TUNING (Optional)
        ==========================================
        Find optimal hyperparameters using GridSearchCV.
        
        GridSearchCV:
        - Tests all combinations of hyperparameters
        - Uses cross-validation for each combination
        - Returns best parameters based on CV score
        
        Note: This is computationally expensive. Uncomment to use.
        """
        print("=" * 60)
        print("STEP 5B: HYPERPARAMETER TUNING (OPTIONAL)")
        print("=" * 60)
        
        # Define parameter grid
        param_grid = {
            'n_estimators': [50, 100, 150],
            'max_depth': [10, 15, 20],
            'min_samples_split': [3, 5, 7]
        }
        
        print("Searching optimal hyperparameters...")
        print(f"Parameter grid: {param_grid}\n")
        
        # Grid search with 5-fold CV
        grid_search = GridSearchCV(
            estimator=RandomForestClassifier(random_state=42),
            param_grid=param_grid,
            cv=5,
            scoring='f1_weighted',
            n_jobs=-1
        )
        
        grid_search.fit(self.X_train, self.y_train)
        
        print(f"✓ Best parameters: {grid_search.best_params_}")
        print(f"✓ Best CV score: {grid_search.best_score_:.4f}")
        
        # Update model with best parameters
        self.model = grid_search.best_estimator_
        print("✓ Model updated with best parameters\n")
    
    def evaluate_model(self):
        """
        STEP 6: MODEL EVALUATION
        ========================
        Comprehensive evaluation of model performance on test set.
        
        Metrics explained:
        
        1. ACCURACY: (TP + TN) / Total
           - Proportion of correct predictions
           - Often misleading with imbalanced data
        
        2. PRECISION: TP / (TP + FP)
           - "Of all predicted phishing, how many were correct?"
           - Important when false positives are costly
        
        3. RECALL / SENSITIVITY: TP / (TP + FN)
           - "Of all actual phishing, how many did we catch?"
           - Important when false negatives are costly
        
        4. F1-SCORE: 2 * (Precision * Recall) / (Precision + Recall)
           - Harmonic mean of precision and recall
           - Good for imbalanced datasets
        
        5. CONFUSION MATRIX: Shows true positives, true negatives, false positives, false negatives
           - True Positives (TP): Correctly identified phishing
           - True Negatives (TN): Correctly identified legitimate
           - False Positives (FP): Legitimate flagged as phishing
           - False Negatives (FN): Phishing not detected (worst case!)
        
        6. ROC-AUC: Area under the Receiver Operating Characteristic curve
           - Plots true positive rate vs false positive rate
           - AUC = 1.0 is perfect, 0.5 is random guessing
        """
        print("=" * 60)
        print("STEP 6: MODEL EVALUATION")
        print("=" * 60)
        
        # Predictions
        y_pred = self.model.predict(self.X_test)
        y_pred_proba = self.model.predict_proba(self.X_test)[:, 1]
        
        # Calculate metrics
        accuracy = accuracy_score(self.y_test, y_pred)
        precision = precision_score(self.y_test, y_pred)
        recall = recall_score(self.y_test, y_pred)
        f1 = f1_score(self.y_test, y_pred)
        roc_auc = roc_auc_score(self.y_test, y_pred_proba)
        
        print("Test Set Performance:")
        print(f"  Accuracy:  {accuracy:.4f} (How many total correct?)")
        print(f"  Precision: {precision:.4f} (Of detected phishing, how many correct?)")
        print(f"  Recall:    {recall:.4f} (Of all phishing, how many detected?)")
        print(f"  F1-Score:  {f1:.4f} (Balanced precision-recall score)")
        print(f"  ROC-AUC:   {roc_auc:.4f} (0-1 scale, 1=perfect)\n")
        
        # Confusion Matrix
        cm = confusion_matrix(self.y_test, y_pred)
        tn, fp, fn, tp = cm.ravel()
        
        print("Confusion Matrix:")
        print(f"  True Negatives (TN):  {tn} - Correctly identified legitimate URLs")
        print(f"  False Positives (FP): {fp} - Legitimate URLs flagged as phishing")
        print(f"  False Negatives (FN): {fn} - Phishing URLs not detected (WORST CASE!)")
        print(f"  True Positives (TP):  {tp} - Correctly identified phishing URLs\n")
        
        # Classification Report
        print("Detailed Classification Report:")
        print(classification_report(self.y_test, y_pred,
                                   target_names=['Legitimate', 'Phishing']))
        
        return {
            'accuracy': accuracy,
            'precision': precision,
            'recall': recall,
            'f1': f1,
            'roc_auc': roc_auc
        }
    
    def feature_importance(self):
        """
        Display feature importance scores.
        
        Shows which features are most important for the model's predictions.
        Higher scores = more important for distinguishing phishing from legitimate.
        """
        print("=" * 60)
        print("FEATURE IMPORTANCE ANALYSIS")
        print("=" * 60)
        
        importances = self.model.feature_importances_
        indices = np.argsort(importances)[::-1]
        
        print("Feature Importance Ranking:\n")
        for i, idx in enumerate(indices):
            print(f"  {i+1}. {self.feature_names[idx]:20s}: {importances[idx]:.4f}")
        
        print()
        return dict(zip([self.feature_names[i] for i in indices], importances[indices]))
    
    def save_model(self, model_path='phishing_model.pkl', scaler_path='scaler.pkl'):
        """
        STEP 7: MODEL PERSISTENCE
        =========================
        Save trained model to disk for later use.
        
        Using joblib (better for scikit-learn models than pickle):
        - Efficient handling of large NumPy arrays
        - Better compression
        - Compatible across Python versions
        """
        print("=" * 60)
        print("STEP 7: SAVING MODEL")
        print("=" * 60)
        
        joblib.dump(self.model, model_path)
        print(f"✓ Model saved to '{model_path}'")
        
        # Also save feature names for reference
        joblib.dump({
            'feature_names': self.feature_names,
            'model_type': 'RandomForest'
        }, 'model_metadata.pkl')
        print(f"✓ Model metadata saved to 'model_metadata.pkl'\n")
    
    def train_complete_pipeline(self):
        """
        Execute the complete training pipeline.
        
        Pipeline Overview:
        1. Load phishing URL dataset
        2. Extract features from URLs
        3. Split data into training and testing sets
        4. Train Random Forest model
        5. Evaluate model on test set
        6. Analyze feature importance
        7. Save trained model
        """
        print("\n")
        print("╔" + "=" * 58 + "╗")
        print("║" + " " * 15 + "PHISHING DETECTION MODEL TRAINING" + " " * 11 + "║")
        print("║" + " " * 10 + "Using Random Forest Classifier (scikit-learn)" + " " * 4 + "║")
        print("╚" + "=" * 58 + "╝\n")
        
        # Execute pipeline
        df = self.load_phishing_dataset()
        X, y = self.extract_features_from_urls(df)
        self.split_train_test(X, y)
        self.train_model()
        self.cross_validate_model()
        
        # Optional: hyperparameter tuning (commented out for speed)
        # self.hyperparameter_tuning()
        
        metrics = self.evaluate_model()
        importance = self.feature_importance()
        self.save_model()
        
        print("=" * 60)
        print("✓ MODEL TRAINING COMPLETE!")
        print("=" * 60)
        print("\nNext step: Use model_loader.py to load and make predictions\n")
        
        return metrics, importance


def main():
    """Run the complete training pipeline."""
    trainer = PhishingModelTrainer()
    metrics, importance = trainer.train_complete_pipeline()


if __name__ == "__main__":
    main()
