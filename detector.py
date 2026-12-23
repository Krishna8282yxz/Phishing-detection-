"""
Phishing URL Detector using Machine Learning Model
===================================================

This module loads the new XGBoost model and exposes a clean detection API.
It keeps a small in-memory cache, sanitizes input, and returns explainable risk.
"""

import time
from model_loader import PhishingModelLoader
from reputation_checker import ReputationChecker

class PhishingDetector:
    """
    Machine Learning-based Phishing URL Detector.

    Uses the updated XGBoost model and a feature extractor aligned to the new
    phishing feature order.
    """

    CACHE_TTL = 60 * 60

    def __init__(self, model_path='xgboost_model.pkl'):
        self.model_loader = PhishingModelLoader(model_path)
        self.cache = {}

    def detect(self, url):
        url = self._sanitize_url(url)
        if not url:
            raise ValueError('URL is required')

        cached = self.cache.get(url)
        if cached:
            result, timestamp = cached
            if time.time() - timestamp < self.CACHE_TTL:
                return result
            self.cache.pop(url, None)

        start = time.perf_counter()
        prediction, confidence, features = self.model_loader.predict(url)
        vt_result = ReputationChecker.check_url(url)

        malicious_count = vt_result.get('malicious', 0)
        suspicious_count = vt_result.get('suspicious', 0)

        is_phishing = prediction == 0
        if malicious_count >= 3:
            is_phishing = True

        duration = round(time.perf_counter() - start, 4)
        label = 'Phishing' if is_phishing else 'Legitimate'
        risk_level = self._get_risk_level(is_phishing, confidence)
        reasons = self._explain_prediction(features, is_phishing)

        if malicious_count > 0:
            reasons.insert(0, f'VirusTotal flagged by {malicious_count} security vendors')
        if suspicious_count > 0:
            reasons.insert(0, f'Suspicious reputation score: {suspicious_count}')

        score = 0 if is_phishing else 1
        result = (is_phishing, confidence, reasons, score, label, risk_level, duration, features, vt_result)
        self.cache[url] = (result, time.time())
        return result

    @staticmethod
    def _sanitize_url(url):
        if not url:
            return ''

        url = url.strip()
        if not url.lower().startswith(('http://', 'https://')):
            url = 'http://' + url
        return url

    @staticmethod
    def _get_risk_level(is_phishing, confidence):
        if is_phishing:
            if confidence >= 0.8:
                return 'High Risk'
            if confidence >= 0.55:
                return 'Medium Risk'
            return 'Low Risk'

        if confidence >= 0.85:
            return 'Low Risk'
        if confidence >= 0.6:
            return 'Medium Risk'
        return 'Low Risk'

    def _explain_prediction(self, features, is_phishing):
        feature_map = features
        reasons = []

        if feature_map.get('UsingIP'):
            reasons.append('Suspicious IP-based URL')
        if feature_map.get('ShortURL'):
            reasons.append('URL shortener detected')
        if feature_map.get('Symbol@'):
            reasons.append("Contains '@' symbol")
        if feature_map.get('Redirecting//'):
            reasons.append('Abnormal redirect sequence')
        if feature_map.get('PrefixSuffix-'):
            reasons.append('Hyphenated domain name')
        if feature_map.get('SubDomains', 0) > 2:
            reasons.append('Suspicious subdomain depth')
        if feature_map.get('HTTPS') == 0:
            reasons.append('Missing HTTPS security')
        if feature_map.get('InfoEmail'):
            reasons.append('Email contact in page content')
        if feature_map.get('WebsiteForwarding'):
            reasons.append('Multiple redirects or forwarding detected')
        if feature_map.get('IframeRedirection'):
            reasons.append('Iframe redirection present')
        if feature_map.get('NonStdPort'):
            reasons.append('Uses non-standard port')
        if feature_map.get('HTTPSDomainURL'):
            reasons.append('HTTPS token inside domain name')
        if feature_map.get('AbnormalURL'):
            reasons.append('Suspicious URL structure')
        if is_phishing:
            if feature_map.get('Favicon'):
                reasons.append('External or missing favicon')
        if is_phishing:
            if feature_map.get('ServerFormHandler'):
                reasons.append('Form handler points off-site')
        if feature_map.get('StatusBarCust'):
            reasons.append('Custom status bar behavior detected')
        if is_phishing:
            if feature_map.get('DisableRightClick'):
                reasons.append('Right-click is disabled on the page')
        if feature_map.get('UsingPopupWindow'):
            reasons.append('Popup window behavior detected')
        if is_phishing:
            if feature_map.get('LinksInScriptTags'):
                reasons.append('Suspicious links found inside scripts')
        if feature_map.get('GoogleIndex') == 0:
            reasons.append('Site may not be indexed by search engines')
        if feature_map.get('AgeofDomain', 0) and feature_map['AgeofDomain'] < 1:
            reasons.append('Domain age is less than one year')
        if feature_map.get('DomainRegLen', 0) and feature_map['DomainRegLen'] < 1:
            reasons.append('Domain registration length is unusually short')

        if not is_phishing and len(reasons) < 2:
            reasons = [
                'HTTPS security enabled',
                'No major phishing indicators detected',
                'Trusted domain structure'
            ]

        return reasons[:6]
