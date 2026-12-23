from flask import Flask, request, jsonify, render_template
from detector import PhishingDetector
import urllib.parse
import traceback
from flask_cors import CORS

app = Flask(__name__)
CORS(app)
detector = PhishingDetector()


def sanitize_url(url):
    if not url:
        return ''
    url = url.strip()
    if '\n' in url or '\r' in url:
        return ''
    if not urllib.parse.urlparse(url).scheme:
        url = 'http://' + url
    return url


@app.route('/')
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json() or {}
    raw_url = data.get('url', '')
    url = sanitize_url(raw_url)

    if not url:
        return jsonify({'error': 'URL is required'}), 400

    try:
        (
            is_phishing,
            confidence,
            reasons,
            score,
            label,
            risk_level,
            duration,
            features,
            vt_result
        ) = detector.detect(url)

        return jsonify({
            'prediction': score,
            'prediction_label': label,
            'confidence': round(confidence, 4),
            'risk_level': risk_level,
            'score': score,
            'url': url,
            'reasons': reasons,
            'scan_duration': duration,
            'feature_count': len(features),
            'features': features,
            'virus_total': vt_result,
        })

    except Exception as err:
        import traceback
        traceback.print_exc()

        return jsonify({
            'error': 'Failed to analyze URL',
            'details': str(err),
            'type': type(err).__name__
        }), 500

@app.route('/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'detector': 'xgboost', 'model_path': detector.model_loader.model_path})


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)