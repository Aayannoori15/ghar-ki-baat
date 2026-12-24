"""Voice note in one language -> voice note in another, using Sarvam."""
import os
from pathlib import Path

from sarvamai import SarvamAI

LANGUAGES = {
    "hi-IN": "हिन्दी", "en-IN": "English", "bn-IN": "বাংলা", "gu-IN": "ગુજરાતી",
    "kn-IN": "ಕನ್ನಡ", "ml-IN": "മലയാളം", "mr-IN": "मराठी", "od-IN": "ଓଡ଼ିଆ",
    "pa-IN": "ਪੰਜਾਬੀ", "ta-IN": "தமிழ்", "te-IN": "తెలుగు",
}
# These two voices speak all 11 languages, so a person sounds the same in each.
VOICES = {"Female": "simran", "Male": "shubh"}


def load_env():
    """Read KEY=value lines from .env without overriding real env vars."""
    env = Path(__file__).parent / ".env"
    if env.exists():
        for line in env.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                name, value = line.split("=", 1)
                if value.strip():
                    os.environ.setdefault(name.strip(), value.strip().strip("\"'"))


def get_client():
    load_env()
    key = os.environ.get("SARVAM_API_KEY")
    if not key:
        raise RuntimeError("SARVAM_API_KEY is missing. Add it to .env and restart.")
    return SarvamAI(api_subscription_key=key)


def convert_voice_note(client, audio, codec, source, target, gender):
    """Return the original words, the translated words and base64 WAV speech."""
    heard = client.speech_to_text.transcribe(
        file=(f"note.{codec}", audio, f"audio/{codec}"),
        model="saaras:v4",
        mode="transcribe",
        language_code=source,
        input_audio_codec=codec,
    ).transcript.strip()
    if not heard:
        raise ValueError("I couldn't hear any words. Please try again.")

    if source == target:
        translated = heard
    else:
        translated = client.text.translate(
            input=heard[:1000],  # Mayura's limit; a 25-second note is well below it
            source_language_code=source,
            target_language_code=target,
            speaker_gender=gender,
            mode="modern-colloquial",
            model="mayura:v1",
        ).translated_text

    speech = client.text_to_speech.convert(
        text=translated[:2500],
        language_code=target,
        model="bulbul:v3",
        speaker=VOICES[gender],
    )
    return {"heard": heard, "translated": translated, "audio": speech.audios[0]}
