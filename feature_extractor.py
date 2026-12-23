import re
import socket
import ssl
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from types import SimpleNamespace

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
try:
    import whois
except ImportError:
    whois = None
try:
    import tldextract
except ImportError:
    tldextract = None
from bs4 import BeautifulSoup


class PhishingFeatureExtractor:
    """
    Extracts the phishing features used by the updated XGBoost model.
    The output order must match the model training order exactly.
    """

    SHORTENER_DOMAINS = {
        'bit.ly', 'tinyurl.com', 'goo.gl', 'ow.ly', 't.co', 'is.gd', 'buff.ly',
        'adf.ly', 'short.link', 'lnkd.in', 'qr.net', 'cur.lv', 'tiny.cc', 'tr.im',
        'soo.gd', 'lc.chat', 'shorte.st'
    }

    FEATURE_NAMES = [
        'UsingIP',
        'LongURL',
        'ShortURL',
        'Symbol@',
        'Redirecting//',
        'PrefixSuffix-',
        'SubDomains',
        'HTTPS',
        'DomainRegLen',
        'Favicon',
        'NonStdPort',
        'HTTPSDomainURL',
        'RequestURL',
        'AnchorURL',
        'LinksInScriptTags',
        'ServerFormHandler',
        'InfoEmail',
        'AbnormalURL',
        'WebsiteForwarding',
        'StatusBarCust',
        'DisableRightClick',
        'UsingPopupWindow',
        'IframeRedirection',
        'AgeofDomain',
        'DNSRecording',
        'WebsiteTraffic',
        'PageRank',
        'GoogleIndex',
        'LinksPointingToPage',
        'StatsReport',
    ]

    VALID_PORTS = {80, 443}
    DEFAULT_TIMEOUT = 6
    CACHE_TTL = 24 * 3600
    MAX_WORKERS = 4

    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
                          'AppleWebKit/537.36 (KHTML, like Gecko) '
                          'Chrome/120.0.0.0 Safari/537.36'
        })

        retry = Retry(
            total=2,
            backoff_factor=0.4,
            status_forcelist=[429, 500, 502, 503, 504],
            allowed_methods=False,
        )
        adapter = HTTPAdapter(max_retries=retry, pool_connections=10, pool_maxsize=10)
        self.session.mount('http://', adapter)
        self.session.mount('https://', adapter)

        self.executor = ThreadPoolExecutor(max_workers=self.MAX_WORKERS)
        self.page_cache = {}
        self.whois_cache = {}
        self.dns_cache = {}
        self.domain_info_cache = {}

    @staticmethod
    def get_feature_names():
        return PhishingFeatureExtractor.FEATURE_NAMES.copy()

    def _get_cached(self, cache, key):
        entry = cache.get(key)
        if not entry:
            return None
        value, timestamp = entry
        if time.time() - timestamp > self.CACHE_TTL:
            cache.pop(key, None)
            return None
        return value

    def _set_cached(self, cache, key, value):
        cache[key] = (value, time.time())
        return value

    def _get_domain_info(self, url, hostname):
        cache_key = hostname or url
        cached = self._get_cached(self.domain_info_cache, cache_key)
        if cached:
            return cached

        if tldextract:
            ext = tldextract.extract(url)
            registered_domain = ext.registered_domain or hostname
            domain_info = SimpleNamespace(
                subdomain=ext.subdomain or '',
                domain=ext.domain or hostname,
                suffix=ext.suffix or '',
                registered_domain=registered_domain,
            )
        else:
            domain_info = SimpleNamespace(
                subdomain='',
                domain=hostname,
                suffix='',
                registered_domain=hostname,
            )

        return self._set_cached(self.domain_info_cache, cache_key, domain_info)

    def _fetch_page_with_cache(self, url):
        cached = self._get_cached(self.page_cache, url)
        if cached is not None:
            return cached

        try:
            response = self.session.get(
                url,
                timeout=self.DEFAULT_TIMEOUT,
                allow_redirects=True,
                verify=True,
            )
            self._set_cached(self.page_cache, url, response)
            return response
        except requests.RequestException:
            return None

    def _lookup_whois_record(self, registered_domain):
        if not whois or not registered_domain:
            return {}

        cached = self._get_cached(self.whois_cache, registered_domain)
        if cached is not None:
            return cached

        try:
            raw = whois.whois(registered_domain)
            record = {
                'creation_date': getattr(raw, 'creation_date', None),
                'expiration_date': getattr(raw, 'expiration_date', None),
                'domain_name': getattr(raw, 'domain_name', None),
            }
            return self._set_cached(self.whois_cache, registered_domain, record)
        except Exception:
            return self._set_cached(self.whois_cache, registered_domain, {})

    def _lookup_dns_record(self, hostname):
        if not hostname:
            return False

        cached = self._get_cached(self.dns_cache, hostname)
        if cached is not None:
            return cached

        try:
            socket.gethostbyname(hostname)
            return self._set_cached(self.dns_cache, hostname, True)
        except Exception:
            return self._set_cached(self.dns_cache, hostname, False)

    def extract_features(self, url):
        url = self._normalize_url(url)
        parsed = urllib.parse.urlparse(url)
        hostname = parsed.hostname or ''
        domain_info = self._get_domain_info(url, hostname)
        registered_domain = domain_info.registered_domain or hostname

        page_future = self.executor.submit(self._fetch_page_with_cache, url)
        dns_future = self.executor.submit(self._lookup_dns_record, hostname)
        whois_future = self.executor.submit(self._lookup_whois_record, registered_domain)

        try:
            page = page_future.result(timeout=self.DEFAULT_TIMEOUT + 2)
        except Exception:
            page = None

        try:
            dns_resolves = dns_future.result(timeout=self.DEFAULT_TIMEOUT + 2)
        except Exception:
            dns_resolves = True

        try:
            whois_record = whois_future.result(timeout=self.DEFAULT_TIMEOUT + 2)
        except Exception:
            whois_record = {}

        if page and page.url:
            url = page.url
            parsed = urllib.parse.urlparse(url)
            hostname = parsed.hostname or hostname
            domain_info = self._get_domain_info(url, hostname)
            registered_domain = domain_info.registered_domain or hostname

        soup = BeautifulSoup(page.text, 'html.parser') if page and page.text else None

        features = [
            self._using_ip(hostname),
            self._long_url(url),
            self._short_url(registered_domain),
            self._symbol_at(url),
            self._redirecting(url),
            self._prefix_suffix(hostname),
            self._subdomains(domain_info.subdomain),
            self._https(parsed.scheme),
            self._domain_reg_len(registered_domain, whois_record),
            self._favicon_feature(soup, url, registered_domain),
            self._non_std_port(parsed.port),
            self._https_domain_url(hostname),
            self._request_url_feature(soup, url, registered_domain),
            self._anchor_url_feature(soup, url, registered_domain),
            self._links_in_script_tags_feature(soup),
            self._server_form_handler_feature(soup, url, registered_domain),
            self._info_email_feature(url, soup),
            self._abnormal_url_feature(url, parsed),
            self._website_forwarding_feature(page, soup),
            self._status_bar_customization_feature(soup),
            self._disable_right_click_feature(soup),
            self._using_popup_window_feature(soup),
            self._iframe_redirection_feature(soup),
            self._age_of_domain(registered_domain, whois_record),
            self._dns_recording(dns_resolves),
            self._website_traffic_feature(),
            self._page_rank_feature(),
            self._google_index_feature(page),
            self._links_pointing_to_page_feature(soup, url, registered_domain),
            self._stats_report_feature(),
        ]

        return [float(value) for value in features]

    def _normalize_url(self, url):
        if not url:
            return ''
        url = url.strip()
        if not re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*://', url):
            url = 'http://' + url
        return url

    @staticmethod
    def _using_ip(hostname):
        if not hostname:
            return 0
        ip_match = re.match(r'^(?:\d{1,3}\.){3}\d{1,3}$', hostname)
        ipv6_match = re.match(r'\[?[0-9a-fA-F:]+\]?$', hostname)
        return 1 if ip_match or ipv6_match else 0

    @staticmethod
    def _long_url(url):
        return 1 if len(url) > 54 else 0

    def _short_url(self, registered_domain):
        return 1 if registered_domain.lower() in self.SHORTENER_DOMAINS else 0

    @staticmethod
    def _symbol_at(url):
        return 1 if '@' in url else 0

    @staticmethod
    def _redirecting(url):
        return 1 if url.count('//') > 1 else 0

    @staticmethod
    def _prefix_suffix(hostname):
        return 1 if '-' in hostname else 0

    @staticmethod
    def _subdomains(subdomain):
        if not subdomain:
            return 0
        return subdomain.count('.') + 1

    @staticmethod
    def _https(scheme):
        return 1 if scheme == 'https' else 0

    def _domain_reg_len(self, registered_domain, whois_record):
        if whois is None or not whois_record:
            return 0.0
        creation_date = whois_record.get('creation_date')
        expiration_date = whois_record.get('expiration_date')
        if isinstance(creation_date, list):
            creation_date = creation_date[0]
        if isinstance(expiration_date, list):
            expiration_date = expiration_date[0]
        if isinstance(creation_date, str):
            creation_date = self._parse_date(creation_date)
        if isinstance(expiration_date, str):
            expiration_date = self._parse_date(expiration_date)
        if creation_date and expiration_date:
            duration = (expiration_date - creation_date).days / 365.0
            return round(max(duration, 0), 2)
        return 0.0

    def _favicon_feature(self, soup, url, registered_domain):
        if not soup:
            return 1
        icon_link = soup.find('link', rel=re.compile(r'icon', re.I))
        if not icon_link or not icon_link.get('href'):
            return 1
        href = icon_link.get('href').strip()
        favicon_url = urllib.parse.urljoin(url, href)
        parsed = urllib.parse.urlparse(favicon_url)
        domain = parsed.hostname or ''
        if registered_domain and domain and registered_domain in domain:
            return 0
        return 1

    @staticmethod
    def _non_std_port(port):
        if port is None:
            return 0
        return 1 if port not in PhishingFeatureExtractor.VALID_PORTS else 0

    @staticmethod
    def _https_domain_url(hostname):
        return 1 if 'https' in hostname.lower() else 0

    def _request_url_feature(self, soup, url, registered_domain):
        if not soup:
            return 0
        total = 0
        external = 0
        resources = []
        resources.extend([tag.get('src') for tag in soup.find_all(['img', 'script', 'iframe', 'embed', 'video', 'audio']) if tag.get('src')])
        resources.extend([tag.get('href') for tag in soup.find_all('link') if tag.get('href')])
        for src in resources:
            if not src:
                continue
            total += 1
            absolute = urllib.parse.urljoin(url, src)
            if not self._is_same_domain(absolute, registered_domain):
                external += 1
        if total == 0:
            return 0
        return 1 if external / total > 0.5 else 0

    def _anchor_url_feature(self, soup, url, registered_domain):
        if not soup:
            return 0
        total = 0
        suspicious = 0
        for tag in soup.find_all('a', href=True):
            href = tag['href'].strip().lower()
            if not href:
                continue
            total += 1
            if href.startswith('javascript:') or href.startswith('#') or href.startswith('mailto:'):
                suspicious += 1
                continue
            absolute = urllib.parse.urljoin(url, href)
            if not self._is_same_domain(absolute, registered_domain):
                suspicious += 1
        if total == 0:
            return 0
        return 1 if suspicious / total > 0.5 else 0

    @staticmethod
    def _links_in_script_tags_feature(soup):
        if not soup:
            return 0
        for script in soup.find_all('script'):
            text = script.string or ''
            if 'http://' in text.lower() or 'https://' in text.lower() or 'document.write' in text.lower():
                return 1
        return 0

    def _server_form_handler_feature(self, soup, url, registered_domain):
        if not soup:
            return 0
        for form in soup.find_all('form'):
            action = form.get('action', '').strip()
            if not action:
                continue
            absolute = urllib.parse.urljoin(url, action)
            if not self._is_same_domain(absolute, registered_domain):
                return 1
        return 0

    @staticmethod
    def _info_email_feature(url, soup):
        if 'mailto:' in url.lower():
            return 1
        if not soup:
            return 0
        if soup.find(href=re.compile(r'^mailto:', re.I)):
            return 1
        return 0

    @staticmethod
    def _abnormal_url_feature(url, parsed):
        lower = url.lower()
        if 'http://' in lower[7:] or 'https://' in lower[8:]:
            return 1
        if '//' in parsed.path:
            return 1
        suspicious_tokens = ['login', 'secure', 'signin', 'bank', 'verify', 'account', 'update', 'confirm']
        if any(token in lower for token in suspicious_tokens):
            return 1
        return 0

    @staticmethod
    def _website_forwarding_feature(page, soup):
        if page is not None and len(page.history) > 1:
            return 1
        if soup and soup.find('meta', attrs={'http-equiv': re.compile(r'refresh', re.I)}):
            return 1
        return 0

    @staticmethod
    def _status_bar_customization_feature(soup):
        if not soup:
            return 0
        script_text = ' '.join((tag.string or '').lower() for tag in soup.find_all('script'))
        return 1 if 'window.status' in script_text or 'status =' in script_text else 0

    @staticmethod
    def _disable_right_click_feature(soup):
        if not soup:
            return 0
        script_text = ' '.join((tag.string or '').lower() for tag in soup.find_all('script'))
        if 'contextmenu' in script_text or 'event.button == 2' in script_text or 'oncontextmenu' in script_text:
            return 1
        return 0

    @staticmethod
    def _using_popup_window_feature(soup):
        if not soup:
            return 0
        script_text = ' '.join((tag.string or '').lower() for tag in soup.find_all('script'))
        return 1 if 'window.open' in script_text or 'alert(' in script_text or 'prompt(' in script_text or 'confirm(' in script_text else 0

    @staticmethod
    def _iframe_redirection_feature(soup):
        if not soup:
            return 0
        return 1 if soup.find('iframe') else 0

    def _age_of_domain(self, registered_domain, whois_record):
        try:
            if whois is None or not whois_record:
                return 0.0

            creation_date = whois_record.get('creation_date')

        # Handle multiple creation dates
            if isinstance(creation_date, list):
                creation_date = creation_date[0]

        # Handle string date
            if isinstance(creation_date, str):
                creation_date = self._parse_date(creation_date)

        # If still invalid
            if not creation_date:
                return 0.0

            from datetime import datetime, timezone

        # Current UTC time (timezone-aware)
            current_time = datetime.now(timezone.utc)

        # Convert naive datetime to UTC-aware
            if creation_date.tzinfo is None:
                creation_date = creation_date.replace(
                    tzinfo=timezone.utc
                )

        # Calculate domain age
            age = (
                current_time - creation_date
            ).days / 365.0

            return round(max(age, 0), 2)

        except Exception as e:
            print("[Age Domain Error]", e)
            return 0.0

    def _dns_recording(self, dns_resolves):
        return 0 if dns_resolves else 1

    @staticmethod
    def _website_traffic_feature():
        return 0.0

    @staticmethod
    def _page_rank_feature():
        return 0.0

    @staticmethod
    def _google_index_feature(page):
        if page is None:
            return 0
        return 1 if page.status_code == 200 else 0

    def _links_pointing_to_page_feature(self, soup, url, registered_domain):
        if not soup:
            return 0.0
        total = 0
        same_domain = 0
        for tag in soup.find_all('a', href=True):
            href = tag['href'].strip()
            if not href:
                continue
            total += 1
            absolute = urllib.parse.urljoin(url, href)
            if self._is_same_domain(absolute, registered_domain):
                same_domain += 1
        return round(same_domain / total, 2) if total else 0.0

    @staticmethod
    def _stats_report_feature():
        return 0.0

    @staticmethod
    def _is_same_domain(url, registered_domain):
        try:
            parsed = urllib.parse.urlparse(url)
            host = parsed.hostname or ''
            return bool(registered_domain and registered_domain.lower() in host.lower())
        except Exception:
            return False

    @staticmethod
    def _parse_date(value):
        if isinstance(value, datetime):
            return value
        for fmt in ('%Y-%m-%d', '%Y-%m-%d %H:%M:%S', '%d-%b-%Y', '%Y.%m.%d', '%Y/%m/%d'):
            try:
                return datetime.strptime(value, fmt)
            except Exception:
                continue
        try:
            return datetime.fromisoformat(value)
        except Exception:
            return None

    def _fetch_page(self, url):
        try:
            response = self.session.get(url, timeout=self.DEFAULT_TIMEOUT, allow_redirects=True, verify=True)
            return response
        except (requests.RequestException, ssl.SSLError, socket.timeout):
            return None

    def get_feature_vector(self, url):
        return [float(f) for f in self.extract_features(url)]