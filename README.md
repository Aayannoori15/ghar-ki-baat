# घर की बात (Ghar Ki Baat)

**Your grandparents' house is full of stories. Most calls end before you hear one. Ghar Ki Baat asks for the stories in their language, brings them to you in yours, and gives you something to call home about.**

**[Open the app](https://gharkibaat.onrender.com)** or **[look around a finished house](https://gharkibaat.onrender.com/example/)**, with no setup and no sign-up.

**[Watch the 3-minute video](https://drive.google.com/file/d/1FQ6ws6Y4JDDC-R3sxT5N3yjwwM36CGYG/view)** to see every feature. Dadi is a computer voice in it, and the photo and letter are samples.

Built for the Sarvam Year-End Hackathon, "Call Family More" track.

![Dadi's house, with a light on in every room that holds something she told you](docs/house.jpg)

| Before you call | What Dadi sees |
|---|---|
| ![A line to say in Hindi, with how it sounds and what it means](docs/call.jpg) | ![One big round button and nothing to type](docs/dadi.jpg) |

## Why

Most of us mean to call home more. Then the call is "Have you eaten?", "Is everything fine?", and silence. Ghar Ki Baat works on that silence: it finds out something worth asking about, so there is a reason to ring and something to say. **The app never makes the call or speaks for you.**

## Try it in three minutes

1. Open the [finished house](https://gharkibaat.onrender.com/example/). Play the mango tree story as a film, open the kitchen for a recipe, then **Get ready to call**.
2. To try it for real, press **Get started** and make a house. If you don't speak Hindi, choose English for both of you.
3. Ask for a recipe, then press **Be Dadi yourself**. You get her page, with a guide in English. Tap the big button, or **बातचीत कीजिए** for a live chat, and explain a dish out loud.
4. Go back to your house. The recipe card appears in about a minute, with a list of what you forgot to say.

## How it works

1. You enter what you call your grandparent, the language they speak and the one you read.
2. You send them one link. There is nothing to install and no account.
3. They tap one big button, hear a question in their language, and answer by talking. The app asks up to two follow-ups about what they actually said.
4. You get a letter in your language, a line in their own words, and their original recording.
5. Each story turns on a light in their house, and gives you a reason to call.

## The house

| Room | What it does |
|---|---|
| Phone | Gets you ready to call: a line to say in their language with audio, three things to ask, a weekly calendar reminder, and a window for each of the last 12 weeks, lit if you called. The room goes dark if a week passes without a call |
| Kitchen | Food stories. A dish that gets explained becomes a recipe card, with measures as they were said |
| Family wall | Everyone mentioned in a story gets a frame. You correct who they are |
| Cupboard | Send an old photo to ask about, or photograph an old letter and have it read and translated |
| Courtyard, front door | Childhood and festivals; leaving home, work and journeys |

## Ask for a recipe

You name a dish, or let them choose. They explain it out loud, Saaras writes it down, and Sarvam 105B asks up to four follow-ups about what a first-time cook would still not know. It then lays the explanation out as a card: ingredients with their own measures, steps in cooking order, their tips, and a short list of what was never said. It is told never to fill those gaps itself, so you can ask them instead. Prism checks each question first, so they are not asked something they already said. A dish explained over several visits stays one recipe.

## Every day

- **Your day:** note small things by typing or speaking. When you're ready, they become one short story, spoken to them in their language. You check it before it goes.
- **Their day:** they do the same by voice, and it reaches you in yours, with their own recording.
- **Watch it as a film:** every story can become a short animated film, narrated by their own recording and captioned in your language. You can save it and send it to the family.
- **What's happening there:** an agent searches the web for a fair, festival or other cheerful news in their town and suggests what to ask. It is sent only the town's name. Anything that is already over, has no date, or has a source that is not a page its search returned is dropped.
- **Ask more about this:** picks a finished story up where it was left. The app remembers earlier visits.
- **Anyone you love:** grandparents, parents, relatives, cousins and friends each get their own house and suitable questions.

## Sarvam products

```mermaid
flowchart LR
  A[You ask, in your language] -->|Mayura, Sarvam 105B| B[Bulbul asks Dadi aloud]
  B --> C{She answers by talking}
  C -->|one answer at a time| D[Saaras writes it down]
  C -->|live chat| E[Voice Agents]
  D --> F[Prism: is this a painful memory?]
  F --> G[Sarvam 105B asks what is still missing]
  G --> B
  D --> H[Sarvam 105B writes a letter, recipe card or film]
  E --> H
  H --> I[A line to say, and something to ask]
  J[Managed Agents: what is on in her town] --> I
  I --> K((You call))
```

All of the calls to Sarvam are in [`sarvam.py`](sarvam.py), apart from the town search in [`news.py`](news.py) and the live chat in [`static/voice-agent.js`](static/voice-agent.js).

| Product | Job |
|---|---|
| Saaras (`saaras:v4`) | Understands the spoken answers |
| Sarvam 105B (`sarvam-105b-conversations`) | Words the questions and asks follow-ups in the grandparent's language |
| Sarvam 105B (`sarvam-105b`) | Writes the letter, finds the people, recipe and room in it, and directs the film |
| Mayura (`mayura:v1`) | Translates greetings, replies and quotes, and spells out how a line sounds |
| Bulbul (`bulbul:v3`) | Speaks to the grandparent, and helps the grandchild practise their line |
| Prism (`sarvam-prism`) | Notices a painful memory or a wish to stop, so the app doesn't press |
| Document AI | Reads old letters and handwritten recipes |
| Dictate | Writes down spoken diary and call notes |
| Content Studio (instant voice cloning) | Tells a story again in another language, in their own voice, once they have said yes |
| Voice Agents | Holds a live conversation with the grandparent on their page: one tap, then they just talk |
| Managed Agents (`sarvam-105b` with web search) | Finds what is happening in the grandparent's town, so there is something new to bring up. See `news.py` |
| Token Factory (`gemma4`) | Looks at an old photo and suggests a question about it |

Languages: Hindi, English, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu.

## The film director

Sarvam 105B reads the numbered sentences of a story and plans scenes: place, time, weather, people, what they do, things and a caption. `film.py` checks that plan against what the animator can draw and against the recording, so every sentence is covered, in order, and painful moments are shown as quiet images. `static/film.js` then draws and animates the scenes in the browser, in time with the original voice. Nothing is generated by an image or video model.

## Run it yourself

```bash
git clone https://github.com/Aayannoori15/ghar-ki-baat.git
cd ghar-ki-baat
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # then add your Sarvam API key
.venv/bin/python app.py     # open http://localhost:8000
```

Tests: `.venv/bin/pip install pytest`, then `SARVAM_API_KEY=test .venv/bin/python -m pytest`.

## Deploy

- Build command: `pip install -r requirements.txt`
- Start command: `gunicorn app:app --threads 8 --timeout 120`

| Variable | Needed? | Purpose |
|---|---|---|
| `SARVAM_API_KEY` | Yes | Your Sarvam key |
| `DATABASE_URL` | Yes, when hosted | Postgres address, or only its password if `PGHOST`, `PGUSER` and `PGDATABASE` are set. Without it, letters go in a local file that many hosts erase on restart |
| `FRONTEND_URL` | No | Address of the always-on front pages, below |
| `SARVAM_AGENT_ORG`, `SARVAM_AGENT_WORKSPACE`, `SARVAM_AGENT_APP`, `SARVAM_AGENT_KEY` | No | Your Voice Agent and its own key, for live conversations. Without all four the button is hidden |
| `LIVE_DAILY_LIMIT` | No | Live conversations a day (20) |
| `FAMILY_DAILY_LIMIT`, `TOTAL_DAILY_LIMIT` | No | Paid actions per day (80 and 250) |

The front page and the "door" that links go through can live on a free static site, which never sleeps. The door waits, in the grandparent's language, while the app wakes up. Build command: `pip install jinja2 && python build_site.py`, publish folder: `site`, and set `BACKEND_URL` to the app's address.

## What is where

| File | What it does |
|---|---|
| `app.py` | Every page and address of the app, and its limits |
| `sarvam.py` | Everything we ask Sarvam for, and the checks on what comes back |
| `news.py` | The agent that looks up their town |
| `film.py`, `static/film.js` | Checks the film plan, then draws it |
| `store.py` | The database: SQLite on your computer, Postgres when hosted |
| `content.py` | Fixed words: languages, questions, greetings and rooms |
| `build_site.py` | Builds the always-on front pages |
| `static/book.js`, `static/sit.js` | The grandchild's house, and the grandparent's page |
| `tests/` | Runs without a Sarvam key and never calls Sarvam |

## Privacy

The grandparent is told their voice will be saved before the first question. Letters and recordings can only be opened with the family's private link. Deleting a letter deletes its recordings and photo, and "Delete this house" removes everything. The phone number you enter stays in your browser. If a talking link is shared by mistake, you can switch it off and make a new one. Old photos are sent to a model on Sarvam's Token Factory only when you ask for a suggested question. Audio and text are sent to Sarvam for processing.

See [docs/design.md](docs/design.md) for the thinking behind it. Fonts are Rozha One, Mukta and Noto Serif, under the SIL Open Font License.
