"""
Model Loader Module
===================

Handles loading the XGBoost phishing model and providing inference capabilities.
This module provides a clean interface for prediction tasks.
"""

import os
import joblib
import numpy as np
from feature_extractor import PhishingFeatureExtractor


class PhishingModelLoader:
    """
    Loads and manages the trained phishing detection model.
    """

    def __init__(self, model_path='xgboost_model.pkl'):
        self.model_path = model_path
        self.model = None
        self.extractor = PhishingFeatureExtractor()
        self.feature_names = self.extractor.get_feature_names()
        self.load_model()

    def load_model(self):
        if not os.path.exists(self.model_path):
            raise FileNotFoundError(
                f"Model file '{self.model_path}' not found."
            )

        try:
            self.model = joblib.load(self.model_path)

            print(f"Model loaded successfully: {self.model_path}")

            if hasattr(self.model, 'n_features_in_'):
                print(f"Model expects {self.model.n_features_in_} features")

            print(f"Model type: {self.model.__class__.__name__}")

        except Exception as e:
            raise Exception(f"Failed to load model: {e}")

    def predict(self, url):
        try:
            # Extract features
            features = self.extractor.extract_features(url)

            print("\n===== FEATURE DEBUG =====")
            print("Feature Count:", len(features))
            print("Feature Names:", self.feature_names)
            print("Features:", features)
            print("Feature Types:", [type(x) for x in features])
            print("=========================\n")

            # Validate feature count
            expected_features = self.model.n_features_in_

            if len(features) != expected_features:
                raise ValueError(
                    f"Feature count mismatch. "
                    f"Expected {expected_features}, got {len(features)}"
                )

            # Clean features safely
            cleaned_features = []

            for feature in features:
                if feature is None:
                    cleaned_features.append(0)
                else:
                    cleaned_features.append(float(feature))

            # Convert to NumPy array
            features_array = np.array(cleaned_features).reshape(1, -1)

            print("Input Shape:", features_array.shape)

            # Prediction
            prediction = self.model.predict(features_array)[0]

            # Confidence
            if hasattr(self.model, 'predict_proba'):
                probabilities = self.model.predict_proba(features_array)[0]
                confidence = float(max(probabilities))
            else:
                confidence = 1.0

            return (
                int(prediction),
                confidence,
                dict(zip(self.feature_names, cleaned_features))
            )

        except Exception as e:
            print("\n===== MODEL ERROR =====")
            print(str(e))
            raise

    def predict_batch(self, urls):
        results = []

        for url in urls:
            results.append(self.predict(url))

        return results

    def predict_with_explanation(self, url):
        prediction, confidence, features = self.predict(url)

        return {
            'url': url,
            'prediction': prediction,
            'prediction_label': 'Legitimate' if prediction == 1 else 'Phishing',
            'confidence': confidence,
            'features': features,
        }


def main():
    test_urls = [
        'https://www.google.com',
        'http://192.168.1.1/admin',
        'https://secure-login-verify.tk',
        'http://github.com/user/repo',
        'https://bit.ly/secure-bank-login',
    ]

    loader = PhishingModelLoader()

    for url in test_urls:
        result = loader.predict_with_explanation(url)

        print(f"URL: {result['url']}")
        print(
            f"Prediction: "
            f"{result['prediction_label']} "
            f"({result['confidence']:.2%})"
        )

        print('Features:')

        for feature, value in result['features'].items():
            print(f"  - {feature}: {value}")

        print()


if __name__ == '__main__':
    main()

