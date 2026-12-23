import requests
import base64
import os
import time
from dotenv import load_dotenv

load_dotenv()

API_KEY = os.getenv("VT_API_KEY")
CACHE_TTL = 6 * 60 * 60  # 6 hours


class ReputationChecker:
    _cache = {}
    _session = requests.Session()

    @staticmethod
    def _get_cached(url_id):
        entry = ReputationChecker._cache.get(url_id)
        if not entry:
            return None
        value, timestamp = entry
        if time.time() - timestamp > CACHE_TTL:
            ReputationChecker._cache.pop(url_id, None)
            return None
        return value

    @staticmethod
    def _set_cached(url_id, result):
        ReputationChecker._cache[url_id] = (result, time.time())
        return result

    @staticmethod
    def check_url(url):
        try:
            if not API_KEY:
                return {
                    "status": "missing_api_key",
                    "malicious": 0,
                    "suspicious": 0,
                    "harmless": 0
                }

            url_id = base64.urlsafe_b64encode(url.encode()).decode().strip("=")
            cached = ReputationChecker._get_cached(url_id)
            if cached is not None:
                return cached

            headers = {
                "x-apikey": API_KEY
            }

            response = ReputationChecker._session.get(
                f"https://www.virustotal.com/api/v3/urls/{url_id}",
                headers=headers,
                timeout=5,
            )

            if response.status_code == 404:
                result = {
                    "status": "not_found",
                    "malicious": 0,
                    "suspicious": 0,
                    "harmless": 0
                }
                return ReputationChecker._set_cached(url_id, result)

            if response.status_code != 200:
                result = {
                    "status": "api_error",
                    "malicious": 0,
                    "suspicious": 0,
                    "harmless": 0
                }
                return ReputationChecker._set_cached(url_id, result)

            data = response.json()
            stats = data.get("data", {}).get("attributes", {}).get("last_analysis_stats", {})

            result = {
                "status": "success",
                "malicious": stats.get("malicious", 0),
                "suspicious": stats.get("suspicious", 0),
                "harmless": stats.get("harmless", 0)
            }
            return ReputationChecker._set_cached(url_id, result)

        except Exception:
            return {
                "status": "error",
                "malicious": 0,
                "suspicious": 0,
                "harmless": 0
            }

