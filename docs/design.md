# Ghar Ki Baat: design

**Problem.** Many grandchildren can't comfortably talk with their grandparents: they are fluent in
different languages, and calls run out after "have you eaten?". The stories are never asked for, so
they are never told.

**Who it is for.** A grandchild who is happiest in English (or any of 11 languages) and a grandparent
who would rather talk than type.

**What it does.** The grandparent opens one link and hears a question in their language. They answer
by talking. The app listens, asks up to two follow-ups about what they actually said, and turns the
conversation into a letter the grandchild can read, with the original voice kept beside it. Every
letter ends with one thing to ask on the next phone call.

**Success.** The grandchild calls, and has something to say.

**The house.** "Ghar ki baat" means talk of the home, so the app is the grandparent's house. Rooms are dark until
a story lights them. Every feature had to answer one question: does this make someone call home? That is why the
phone room is the only light that can go out, and why the app never calls or speaks for the grandchild.

## Approaches considered

| Approach | Trade-off |
|---|---|
| Two-way voice translator (first version) | Simple, but general translators already do it, and it doesn't help anyone know what to say |
| AI companion that chats with the grandparent | Impressive, but replaces the family instead of connecting it |
| **Interviewer that writes letters and prompts a real call (chosen)** | More to build, but it is specific, and the outcome is a phone call |

## Rules

- The app never invents facts. The quoted line is always checked against the transcript.
- The grandparent is told their voice will be saved, before the first question.
- No accounts. Each family has two private links: one to talk, one to read.
- Any letter can be deleted, along with its recordings.
- Daily limits stop a leaked link from using up the credits.

- Nothing the asker writes is sent until they have heard it.
- If someone wants to stop, the app stops. If a memory hurts, it offers a way out instead of another question.

## Not used, on purpose

Voice cloning could read a grandchild's day in their real voice, or a grandparent's letters in theirs. That needs clear
consent from the person and care about what happens after a death, so it is left out rather than rushed.

## Sarvam products

Saaras hears the answer, Sarvam 105B words the questions, asks the follow-ups and writes the letter,
Mayura translates replies and quotes, Bulbul speaks to the grandparent. Prism notices painful memories, Document AI reads old
letters, Dictate writes down spoken notes, and a Token Factory vision model suggests questions about old photos.
