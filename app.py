"""Ghar Ki Baat web app. Run: .venv/bin/python app.py"""
import os

from flask import Flask, jsonify, request
from sarvamai.core.api_error import ApiError

from voice import LANGUAGES, VOICES, convert_voice_note, get_client

app = Flask(__name__, static_folder="static", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
client = None

FRIENDLY_ERRORS = {
    401: "Sarvam didn't accept the API key.",
    402: "The Sarvam credits have run out.",
    403: "Sarvam didn't accept the API key.",
    429: "Too many voice notes at once. Please wait a moment.",
}


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.post("/api/voice-note")
def voice_note():
    global client
    audio = request.files.get("audio")
    source, target = request.form.get("source"), request.form.get("target")
    gender = request.form.get("gender")
    if not audio or source not in LANGUAGES or target not in LANGUAGES or gender not in VOICES:
        return jsonify(error="That voice note was incomplete. Please try again."), 400
    codec = "mp4" if "mp4" in (audio.mimetype or "") else "webm"
    try:
        client = client or get_client()
        return jsonify(convert_voice_note(client, audio.read(), codec, source, target, gender))
    except (ValueError, RuntimeError) as error:
        return jsonify(error=str(error)), 422
    except ApiError as error:
        app.logger.error("Sarvam error %s: %s", error.status_code, error.body)
        message = FRIENDLY_ERRORS.get(error.status_code, "Sarvam couldn't process that. Please try again.")
        return jsonify(error=message), 502


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", 8000)))
