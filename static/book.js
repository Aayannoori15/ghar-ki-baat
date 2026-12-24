// The grandchild's page: letters, original recordings, questions and replies.
const book = document.getElementById("book");
const { key, elder, link } = book.dataset;
const letters = document.getElementById("letters");
const notice = document.getElementById("notice");
const api = `/api/book/${key}`;
let seen = "", playing = null;

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function tell(text, bad) {
  notice.hidden = false;
  notice.textContent = text;
  notice.classList.toggle("bad", !!bad);
}
async function call(path, form) {
  const reply = await fetch(api + path, form === undefined ? {} : { method:"POST", body:form });
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw new Error(data.error || "That didn't work. Please try again.");
  return data;
}
async function submit(event, path, done) {
  event.preventDefault();
  const form = event.target, button = form.querySelector("button");
  button.disabled = true;
  try { await call(path, new FormData(form)); form.reset(); tell(done); await load(); }
  catch (error) { tell(error.message, true); }
  button.disabled = false;
}

function listenButton(clips, label) {
  const button = make("button", label, "go");
  button.type = "button";
  button.onclick = () => {
    if (playing) { const old = playing; playing = null; old.audio.pause(); old.button.textContent = old.label; if (old.button === button) return; }
    const audio = new Audio(), mine = playing = { audio, button, label };
    let n = 0;
    const finish = () => { if (playing === mine) { playing = null; button.textContent = label; } };
    audio.onended = () => ++n < clips.length ? (audio.src = clips[n], audio.play()) : finish();
    audio.src = clips[0];
    button.textContent = "Stop";
    audio.play().catch(() => { if (playing === mine) { finish(); tell("This browser couldn't play the recording.", true); } });
  };
  return button;
}

function drawLetter(story) {
  const letter = make("article", "", "letter");
  const flap = make("div", "", "flap");
  letter.append(flap);
  if (!story.letter) {
    flap.append(make("h2", story.question));
    const sheet = make("div", "", "sheet");
    sheet.append(make("p", story.status === "talking" ? `${elder} has started answering this one.` : "Writing this letter now. It takes about a minute."));
    letter.append(sheet);
  } else {
    const { title, story:words, quote, quote_meaning, people, ask_next } = story.letter;
    flap.append(make("h2", title));
    const body = make("div", "", "sheet story");
    words.split(/\n+/).filter(Boolean).forEach(p => body.append(make("p", p)));
    letter.append(body);
    if (quote) {
      const sheet = make("div", "", "sheet");
      sheet.append(make("p", `“${quote}”`, "quote"));
      if (quote_meaning && quote_meaning !== quote) sheet.append(make("p", quote_meaning, "meaning"));
      letter.append(sheet);
    }
    const last = make("div", "", "sheet");
    if (people.length) {
      last.append(make("h4", "People in this letter"));
      const list = make("ul", "", "people");
      people.forEach(p => list.append(make("li", p.who ? `${p.name}, ${p.who}` : p.name)));
      last.append(list, make("br"));
    }
    last.append(listenButton(story.turns.flatMap(t => t.clips), `Hear ${elder} tell it`));
    const full = make("details");
    full.append(make("summary", "Everything that was said"));
    story.turns.forEach(t => { const turn = make("div", "", "turn"); turn.append(make("p", t.question), make("p", t.heard)); full.append(turn); });
    last.append(full);
    letter.append(last);
    if (ask_next) {
      const ask = make("div", "", "call");
      ask.append(make("h4", `Ask ${elder} when you call`), make("p", ask_next));
      letter.append(ask);
    }
  }
  const under = make("div", "", "under row");
  if (story.letter) {
    const reply = make("details"), form = make("form", "", "reply"), id = "m" + story.id;
    const label = make("label", `${elder} will hear this before the next question.`), box = make("textarea");
    label.htmlFor = box.id = id; box.name = "message"; box.maxLength = 400; box.required = true; box.rows = 3;
    form.append(label, box, make("button", "Send reply", "go"));
    form.onsubmit = e => submit(e, "/message", `${elder} will hear your reply next time.`);
    reply.append(make("summary", "Write back"), form);
    under.append(reply);
  }
  const remove = make("button", "Delete", "plain");
  remove.type = "button";
  remove.onclick = async () => {
    if (remove.dataset.sure) {
      remove.disabled = true;
      try { await call(`/delete/${story.id}`, new FormData()); await load(); }
      catch (error) { tell(error.message, true); remove.disabled = false; }
    } else { remove.dataset.sure = "1"; remove.textContent = "Delete this and its recordings for good?"; }
  };
  under.append(remove);
  letter.append(under);
  return letter;
}

async function load() {
  const { stories } = await call("");
  const waiting = stories.filter(s => s.status === "waiting").reverse();
  document.getElementById("next").textContent = waiting.length ? waiting[0].question + (waiting.length > 1 ? ` (and ${waiting.length - 1} more after that)` : "") : "A question from our list, about childhood, family or home.";
  const told = stories.filter(s => s.status !== "waiting");
  const now = JSON.stringify(told);
  if (now !== seen) {
    seen = now;
    letters.replaceChildren(...told.map(drawLetter));
    if (!told.length) letters.append(make("p", `No letters yet. Send ${elder} the link, and the first one will appear here.`));
  }
  // If the other phone closed before its letter was written, finish it from here.
  told.filter(s => ["told", "writing"].includes(s.status)).forEach(s => call(`/letter/${s.id}`, new FormData()).catch(() => {}));
}

document.getElementById("ask").onsubmit = e => submit(e, "/question", "Added. It will be asked in turn.");
document.getElementById("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(link); tell("Link copied."); }
  catch { tell(link); }
};
const refresh = () => load().catch(error => tell(error.message, true));
refresh();
setInterval(() => { if (!document.hidden && !playing && !letters.querySelector("details[open]")) load().catch(() => {}); }, 15000);
