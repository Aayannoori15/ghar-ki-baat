# घर की बात (Ghar Ki Baat)

**Your grandparents have stories you've never heard, in a language you may not speak well. Ghar Ki Baat asks them, listens, and writes you a letter.**

Live: https://ghar-ki-baat.onrender.com
Built for the Sarvam Year-End Hackathon, "Call Family More" track.

## How it works

1. You enter what you call your grandparent, the language they speak and the one you read.
2. You send them one link. There is nothing to install and no account.
3. They tap one big button, hear a question in their language, and answer by talking.
4. The app asks up to two follow-ups about what they actually said.
5. You get a letter in your language, a line in their own words, and their original recording.
6. Every letter ends with one thing to ask on your next phone call.

You can also ask your own questions and write back. They hear your reply before the next question.

## Sarvam products

| Product | Job |
|---|---|
| Saaras (`saaras:v4`) | Understands the spoken answers |
| Sarvam 105B (`sarvam-105b-conversations`) | Words the questions and asks follow-ups in the grandparent's language |
| Sarvam 105B (`sarvam-105b`) | Writes the letter |
| Mayura (`mayura:v1`) | Translates greetings, replies and quotes into everyday speech |
| Bulbul (`bulbul:v3`) | Speaks to the grandparent |

Languages: Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu.

## Run it yourself

```bash
git clone https://github.com/Aayannoori15/ghar-ki-baat.git
cd ghar-ki-baat
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # then add your Sarvam API key
.venv/bin/python app.py     # open http://localhost:8000
```

Run `.venv/bin/python first_call.py` to check only that your key works.

Tests: `.venv/bin/pip install pytest`, then `SARVAM_API_KEY=test .venv/bin/python -m pytest`.

## Deploy

- Build command: `pip install -r requirements.txt`
- Start command: `gunicorn app:app --threads 8 --timeout 120`

| Variable | Needed? | Purpose |
|---|---|---|
| `SARVAM_API_KEY` | Yes | Your Sarvam key |
| `DATABASE_URL` | Yes, when hosted | Postgres address. Without it, letters go in a local file that many hosts erase on restart |
| `FAMILY_DAILY_LIMIT`, `TOTAL_DAILY_LIMIT` | No | Paid actions per day (60 and 250) |

## Privacy

The grandparent is told their voice will be saved before the first question. Letters and recordings can only be opened with the family's private link, and deleting a letter deletes its recordings. Audio and text are sent to Sarvam for processing.

See [docs/design.md](docs/design.md) for the thinking behind it. Fonts are Rozha One and Mukta, under the SIL Open Font License.
