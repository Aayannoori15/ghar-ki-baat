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
.venv/bin/python first_call.py
```

`first_call.py` speaks a Hindi greeting and saves it as `hello.wav`.
