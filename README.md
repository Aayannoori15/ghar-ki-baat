# Ghar Ki Baat

Send a voice note in your language. Your family hears it in theirs.

Being built for the Sarvam Year-End Hackathon, "Call Family More" track.

## Setup

```bash
git clone https://github.com/Aayannoori15/ghar-ki-baat.git
cd ghar-ki-baat
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env   # then add your Sarvam API key
```

Check that your key works. This speaks a Hindi greeting and saves it as `hello.wav`:

```bash
.venv/bin/python first_call.py
```

Start the app, then open http://localhost:8000:

```bash
.venv/bin/python app.py
```

## Deploy

On any Python web host, use:

- Build command: `pip install -r requirements.txt`
- Start command: `gunicorn app:app --threads 8 --timeout 120`
- Environment variable: `SARVAM_API_KEY`

## How it works

1. **Saaras** (`saaras:v4`) turns the voice note into text.
2. **Mayura** (`mayura:v1`) translates it into everyday, spoken-style language.
3. **Bulbul** (`bulbul:v3`) speaks the translation aloud.

It supports Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu.
