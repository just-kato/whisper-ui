#!/usr/bin/env python3
from flask import Flask, send_from_directory, request, jsonify
from flask_cors import CORS
import whisper
import os
from werkzeug.utils import secure_filename
import tempfile
import subprocess
import uuid

app = Flask(__name__, static_folder='.')
CORS(app)
app.config['MAX_CONTENT_LENGTH'] = 100 * 1024 * 1024  # 100MB max file size
app.config['UPLOAD_FOLDER'] = tempfile.gettempdir()

# Cache for loaded model
current_model = None
current_model_name = None

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/app.js')
def app_js():
    return send_from_directory('.', 'app.js')

def download_youtube_audio(url, output_path):
    """Download audio from YouTube URL using yt-dlp"""
    try:
        # Remove .mp3 extension for yt-dlp template
        output_template = output_path.replace('.mp3', '')

        cmd = [
            'yt-dlp',
            '-x',  # Extract audio
            '--audio-format', 'mp3',
            '--audio-quality', '0',  # Best quality
            '--cookies-from-browser', 'chrome',  # Use Chrome cookies (change to 'firefox', 'safari', etc. if needed)
            '-o', output_template,
            url
        ]

        print(f"Downloading audio from YouTube: {url}")
        print(f"Output path: {output_path}")
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=300)

        if result.returncode != 0:
            print(f"yt-dlp stderr: {result.stderr}")
            print(f"yt-dlp stdout: {result.stdout}")
            raise Exception(f"yt-dlp error: {result.stderr}")

        print(f"Download complete: {result.stdout}")

        # yt-dlp adds .mp3 automatically, so return the path with extension
        return output_path
    except subprocess.TimeoutExpired:
        raise Exception("YouTube download timed out (5 minutes)")
    except Exception as e:
        raise Exception(f"Failed to download YouTube audio: {str(e)}")

@app.route('/transcribe', methods=['POST'])
def transcribe():
    global current_model, current_model_name

    # Check if it's a YouTube URL or file upload
    youtube_url = request.form.get('youtube_url', '').strip()

    if youtube_url:
        # Handle YouTube URL
        filepath = None
        filename = f"youtube_{uuid.uuid4().hex}.mp3"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)

        try:
            download_youtube_audio(youtube_url, filepath)
        except Exception as e:
            return jsonify({'error': str(e)}), 400
    else:
        # Handle file upload
        if 'audio' not in request.files:
            return jsonify({'error': 'No audio file or YouTube URL provided'}), 400

        file = request.files['audio']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400

        # Save uploaded file temporarily
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)

    # Get parameters
    model_name = request.form.get('model', 'base')
    language = request.form.get('language', 'auto')
    task = request.form.get('task', 'transcribe')

    print(f"Transcribing with model={model_name}, language={language}, task={task}")

    # Load model if needed
    try:
        if current_model is None or current_model_name != model_name:
            print(f"Loading model: {model_name}")
            current_model = whisper.load_model(model_name)
            current_model_name = model_name
    except Exception as e:
        if os.path.exists(filepath):
            os.remove(filepath)
        return jsonify({'error': f'Failed to load model: {str(e)}'}), 500

    try:
        # Prepare transcription options
        options = {'task': task, 'fp16': False}
        if language != 'auto':
            options['language'] = language

        print(f"Starting transcription of {filename}")
        result = current_model.transcribe(filepath, **options)

        # Clean up
        os.remove(filepath)

        print(f"Transcription complete. Detected language: {result.get('language', 'unknown')}")

        return jsonify({
            'text': result['text'],
            'language': result.get('language', 'unknown'),
            'segments': result.get('segments', [])
        })

    except Exception as e:
        # Clean up on error
        if os.path.exists(filepath):
            os.remove(filepath)
        print(f"Error during transcription: {str(e)}")
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    print("Starting Whisper UI Server...")
    print("Open http://localhost:3000 in your browser")
    app.run(host='127.0.0.1', debug=True, port=3000, threaded=True)