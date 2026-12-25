# घर की बात (Ghar Ki Baat)

**Your grandparents' house is full of stories. Most calls end before you hear one. Ghar Ki Baat asks for the stories in their language, brings them to you in yours, and gives you something to call home about.**

Live: https://ghar-ki-baat.onrender.com
Built for the Sarvam Year-End Hackathon, "Call Family More" track.

## How it works

1. You enter what you call your grandparent, the language they speak and the one you read.
2. You send them one link. There is nothing to install and no account.
3. They tap one big button, hear a question in their language, and answer by talking. The app asks up to two follow-ups about what they actually said.
4. You get a letter in your language, a line in their own words, and their original recording.
5. Each story turns on a light in their house, and gives you a reason to call.

## The house

| Room | What it does |
|---|---|
| Phone | Gets you ready to call: a line to say in their language with audio, three things to ask, and a weekly calendar reminder. Its light goes out if a week passes without a call |
| Kitchen | Food stories. A dish that gets explained becomes a recipe card, with measures as they were said |
| Family wall | Everyone mentioned in a story gets a frame. You correct who they are |
| Cupboard | Send an old photo to ask about, or photograph an old letter and have it read and translated |
| Courtyard, front door | Childhood and festivals; leaving home, work and journeys |

## Every day

- **Your day:** note small things by typing or speaking. When you're ready, they become one short story, spoken to them in their language. You check it before it goes.
- **Their day:** they do the same by voice, and it reaches you in yours, with their own recording.
- **Ask more about this:** picks a finished story up where it was left. The app remembers earlier visits.
- **Anyone you love:** grandparents, parents, relatives, cousins and friends each get their own house and suitable questions.

The app never makes the call or speaks for you. It gives you something to say.

## Sarvam products

| Product | Job |
|---|---|
| Saaras (`saaras:v4`) | Understands the spoken answers |
| Sarvam 105B (`sarvam-105b-conversations`) | Words the questions and asks follow-ups in the grandparent's language |
| Sarvam 105B (`sarvam-105b`) | Writes the letter, finds the people, recipe and room in it |
| Mayura (`mayura:v1`) | Translates greetings, replies and quotes, and spells out how a line sounds |
| Bulbul (`bulbul:v3`) | Speaks to the grandparent, and helps the grandchild practise their line |
| Prism (`sarvam-prism`) | Notices a painful memory or a wish to stop, so the app doesn't press |
| Document AI | Reads old letters and handwritten recipes |
| Dictate | Writes down spoken diary and call notes |
| Token Factory (`gemma4`) | Looks at an old photo and suggests a question about it |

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
| `DATABASE_URL` | Yes, when hosted | Postgres address, or only its password if `PGHOST`, `PGUSER` and `PGDATABASE` are set. Without it, letters go in a local file that many hosts erase on restart |
| `FAMILY_DAILY_LIMIT`, `TOTAL_DAILY_LIMIT` | No | Paid actions per day (80 and 250) |

## Privacy

The grandparent is told their voice will be saved before the first question. Letters and recordings can only be opened with the family's private link, and deleting a letter deletes its recordings and photo. The phone number you enter stays in your browser. If a talking link is shared by mistake, you can switch it off and make a new one. Old photos are sent to a model on Sarvam's Token Factory only when you ask for a suggested question. Audio and text are sent to Sarvam for processing.

See [docs/design.md](docs/design.md) for the thinking behind it. Fonts are Rozha One, Mukta and Noto Serif, under the SIL Open Font License.
