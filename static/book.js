// The grandchild's page: a house whose rooms hold letters, recipes, people, photos and the next call.
const book = document.getElementById("book");
const { key, elder, link, language } = book.dataset;
const panel = document.getElementById("panel");
const notice = document.getElementById("notice");
const api = `/api/book/${key}`;
const WEEK = 7 * 24 * 3600;
let seen = "", playing = null, data = null, open = location.hash.slice(1);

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
    flap.append(make("h3", story.question));
    const sheet = make("div", "", "sheet");
    sheet.append(make("p", story.status === "talking" ? `${elder} has started answering this one.` : "Writing this letter now. It takes about a minute."));
    letter.append(sheet);
  } else {
    const { title, story:words, quote, quote_meaning, ask_next } = story.letter;
    flap.append(make("h3", title));
    const body = make("div", "", "sheet story");
    if (story.photo) body.append(Object.assign(make("img", "", "snap"), { src:story.photo, alt:`The photo ${elder} was asked about` }));
    words.split(/\n+/).filter(Boolean).forEach(p => body.append(make("p", p)));
    letter.append(body);
    if (quote) {
      const sheet = make("div", "", "sheet");
      sheet.append(make("p", `“${quote}”`, "quote"));
      if (quote_meaning && quote_meaning !== quote) sheet.append(make("p", quote_meaning, "meaning"));
      letter.append(sheet);
    }
    const last = make("div", "", "sheet");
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

// ---- Rooms ----

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const told = room => data.stories.filter(s => s.status !== "waiting" && (!room || (s.room || "courtyard") === room));
const button = (text, className, action) => { const b = make("button", text, className); b.type = "button"; b.onclick = action; return b; };

function field(form, tag, name, label, options = {}) {
  const input = Object.assign(make(tag, "", "field"), { id:`${name}-field`, name }, options);
  const words = make("label", label);
  words.htmlFor = input.id;
  form.append(words, input);
  return input;
}

function daysSince(time) {
  const midnight = t => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(Date.now()) - midnight(time * 1000)) / 864e5);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}

function drawHouse() {
  const last = data.calls[0], now = Date.now() / 1000;
  const notes = {
    wall: [data.people.length > 0, data.people.length ? count(data.people.length, "person", "people") : "No one yet"],
    phone: [!!last && now - last.created < WEEK, last ? `Called ${daysSince(last.created)}` : "No calls yet"],
  };
  for (const id in HOUSE.rooms) {
    const n = told(id).filter(s => s.letter).length;
    notes[id] = [n > 0, n ? count(n, "story", "stories") : "Still dark"];
  }
  let lit = 0;
  for (const id in notes) {
    const room = document.querySelector(`.room.${id}`);
    room.classList.toggle("lit", notes[id][0]);
    room.setAttribute("aria-pressed", open === id);
    room.querySelector(".note").textContent = notes[id][1];
    lit += notes[id][0];
  }
  document.getElementById("lights").textContent = lit === 6 ? "Every light is on" : `${lit} of 6 lights on`;
  const waiting = data.stories.filter(s => s.status === "waiting");
  document.getElementById("next").textContent = waiting.length
    ? waiting.at(-1).question + (waiting.length > 1 ? ` (${waiting.length - 1} more after that)` : "")
    : "We'll pick one, unless you choose a room and ask your own.";
  document.getElementById("lastcall").textContent = !last ? `Log your first call to ${elder} to turn on the phone room.`
    : now - last.created < WEEK ? `You talked ${daysSince(last.created)}.` : `You last talked ${daysSince(last.created)}. The light has gone out.`;
}

function askForm(room) {
  const form = make("form", "", "composer");
  field(form, "input", "question", `Ask something else. ${elder} will hear it in ${language}.`, { maxLength:300, required:true, autocomplete:"off" });
  const hidden = Object.assign(make("input"), { type:"hidden", name:"room", value:room });
  form.append(hidden, make("button", "Ask this", "go"));
  form.onsubmit = e => submit(e, "/question", `Added. ${elder} will be asked in turn.`);
  return form;
}

function photoForm() {
  const form = make("form", "", "composer");
  const file = field(form, "input", "photo", "Choose an old photo", { type:"file", accept:"image/*", required:true });
  field(form, "input", "question", "Your question", { value:HOUSE.photoQuestion, maxLength:300, required:true });
  form.append(make("button", `Show it to ${elder}`, "go"));
  form.onsubmit = async event => {
    event.preventDefault();
    const send = form.querySelector("button");
    send.disabled = true;
    try {
      const body = new FormData(form);
      body.set("photo", await shrink(file.files[0]), "photo.jpg");
      await call("/question", body);
      form.reset();
      tell(`Added. ${elder} will see the photo with the question.`);
      await load();
    } catch (error) { tell(error.message, true); }
    send.disabled = false;
  };
  return form;
}
async function shrink(file) {
  const picture = await createImageBitmap(file).catch(() => { throw new Error("That file isn't a photo we can use. Try a different one."); });
  const scale = Math.min(1, 1200 / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement("canvas"), { width:picture.width * scale, height:picture.height * scale });
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise(done => canvas.toBlob(done, "image/jpeg", .82));
}

function drawRecipe({ dish, ingredients, steps }) {
  const card = make("article", "", "recipe"), parts = make("div"), left = make("ul"), right = make("ol");
  ingredients.forEach(i => left.append(make("li", i)));
  steps.forEach(i => right.append(make("li", i)));
  parts.append(left, right);
  card.append(make("h4", dish), parts);
  return card;
}

function storyRoom(id) {
  const [name, about] = HOUSE.rooms[id], stories = told(id);
  panel.append(make("h2", name), make("p", about, "lead"));
  if (id === "kitchen") stories.forEach(s => s.letter?.recipe && panel.append(drawRecipe(s.letter.recipe)));
  stories.forEach(s => panel.append(drawLetter(s)));
  if (id === "cupboard") panel.append(make("h3", "Ask about an old photo"), photoForm());
  const asked = new Set(data.stories.map(s => s.question)), left = HOUSE.questions[id].filter(q => !asked.has(q));
  panel.append(make("h3", stories.length ? "Ask for another story" : `Ask ${elder} for a story to turn on this light`));
  if (left.length) {
    const list = make("ul", "", "asks");
    left.forEach(question => {
      const item = make("li"), ask = button("Ask this", "small", async () => {
        ask.disabled = true;
        const form = new FormData();
        form.append("question", question);
        try { await call("/question", form); tell(`Added. ${elder} will be asked in turn.`); await load(true); }
        catch (error) { tell(error.message, true); ask.disabled = false; }
      });
      ask.setAttribute("aria-label", `Ask this: ${question}`);
      item.append(make("span", question), ask);
      list.append(item);
    });
    panel.append(list);
  }
  panel.append(askForm(id));
}

function wallRoom() {
  panel.append(make("h2", "Family wall"), make("p", data.people.length
    ? `Everyone ${elder} has mentioned. If we guessed wrong about who someone is, fix it here or ask on your next call.`
    : `When ${elder} mentions someone in a story, they get a frame on this wall.`, "lead"));
  const frames = make("div", "", "frames");
  data.people.forEach(person => {
    const frame = make("div", "", "frame"), edit = make("details"), form = make("form");
    const story = data.stories.find(s => s.id === person.story_id);
    frame.append(make("div", [...person.name][0], "face"), make("b", person.name), make("span", person.who || "Who is this?"));
    const fields = { name:"Name", who:"Who they are" };
    for (const name in fields) field(form, "input", name, fields[name], { value:person[name], maxLength:name === "name" ? 60 : 80, id:`${name}-${person.id}` }).previousSibling.htmlFor = `${name}-${person.id}`;
    form.append(make("button", "Save", "small"), button("Take off the wall", "plain", async () => {
      const gone = new FormData(); gone.append("remove", "1");
      try { await call(`/person/${person.id}`, gone); await load(true); } catch (error) { tell(error.message, true); }
    }));
    form.onsubmit = e => submit(e, `/person/${person.id}`, "Saved.");
    edit.append(make("summary", "Edit"), form);
    if (story) frame.append(document.createElement("br"), button("Read the story", "plain", () => enter(story.room || "courtyard")));
    frame.append(edit);
    frames.append(frame);
  });
  panel.append(frames);
}

function phoneRoom() {
  const letters = data.stories.filter(s => s.letter), newest = letters[0];
  panel.append(make("h2", `Before you call ${elder}`), make("p", "Say one line, ask one thing, and let the call go where it goes.", "lead"));

  const say = make("div", "", "sayit");
  say.append(make("h4", "Open with this"), make("p", "Finding the right words…", "next"));
  panel.append(say);
  call(`/line/${newest ? newest.id : "first"}`, new FormData()).then(line => {
    say.replaceChildren(make("h4", "Open with this"), make("p", line.words, "quote"));
    if (line.sounds) say.append(make("p", line.sounds, "sounds"));
    if (line.meaning && line.meaning !== line.words) say.append(make("p", line.meaning));
    if (line.audio) say.append(listenButton([`data:audio/mpeg;base64,${line.audio}`], "Hear how it sounds"));
  }).catch(error => say.replaceChildren(make("h4", "Open with this"), make("p", error.message)));

  const done = make("form");
  done.append(make("h3", "Then ask"));
  const ideas = letters.filter(s => s.letter.ask_next && !s.asked_on_call).slice(0, 3).map(s => [s.letter.ask_next, s.id]);
  HOUSE.starters.slice(0, 3 - ideas.length).forEach(text => ideas.push([text, ""]));
  ideas.forEach(([text, id]) => {
    const tick = make("label", "", "tick"), box = Object.assign(make("input"), { type:"checkbox", name:"asked", value:id });
    tick.append(box, make("span", text));
    done.append(tick);
  });

  const number = make("div", "", "inline");
  let saved = "";
  try { saved = localStorage.getItem(`phone ${key}`) || ""; } catch {}
  const box = make("label", `${elder}'s number (kept only on this device)`), input = Object.assign(make("input", "", "field"), { type:"tel", autocomplete:"off", value:saved });
  const dial = make("a", `Call ${elder}`, "go");
  const update = () => {
    const digits = input.value.replace(/[^+\d]/g, "");
    if (digits) dial.href = `tel:${digits}`; else dial.removeAttribute("href");
    try { localStorage.setItem(`phone ${key}`, input.value); } catch {}
  };
  input.oninput = update;
  dial.onclick = event => { if (!dial.href) { event.preventDefault(); input.focus(); tell(`Enter ${elder}'s number first.`, true); } };
  box.append(input); number.append(box, dial); update();
  done.append(make("h3", "Call"), number, make("h3", "After the call"));
  const after = make("div", "", "composer");
  field(after, "textarea", "note", "Anything you want to remember (optional)", { rows:3, maxLength:500 });
  after.append(make("button", "We talked", "go"));
  done.append(after);
  done.onsubmit = e => submit(e, "/call", "The phone room is lit for a week.");
  panel.append(done);

  const remind = Object.assign(make("form", "", "inline"), { action:`/book/${key}/reminder.ics`, method:"get" });
  const day = make("label", "Day"), choose = Object.assign(make("select", "", "field"), { name:"day" });
  [["SU","Sunday"],["MO","Monday"],["TU","Tuesday"],["WE","Wednesday"],["TH","Thursday"],["FR","Friday"],["SA","Saturday"]].forEach(([v, t]) => choose.add(new Option(t, v)));
  const time = make("label", "Time");
  day.append(choose);
  time.append(Object.assign(make("input", "", "field"), { type:"time", name:"time", value:"19:00", required:true }));
  remind.append(day, time, make("button", "Add to my calendar", "go"));
  panel.append(make("h3", "Make it a weekly habit"), remind);

  if (data.calls.length) {
    const past = make("ul", "", "past");
    data.calls.slice(0, 12).forEach(c => past.append(make("li", `You talked ${daysSince(c.created)}. ${c.note || ""}`)));
    panel.append(make("h3", "Your calls"), past);
  }
}

function newestLetters() {
  const stories = told();
  panel.append(make("h2", stories.length ? "Newest letters" : "The lights are off for now"));
  if (!stories.length) panel.append(make("p", `Send ${elder} the link above. Each story turns on the light in the room it belongs to. You can also choose a room and pick the first question yourself.`, "lead"));
  stories.slice(0, 5).forEach(s => panel.append(drawLetter(s)));
}

function drawPanel() {
  panel.replaceChildren();
  if (open === "wall") wallRoom();
  else if (open === "phone") phoneRoom();
  else if (HOUSE.rooms[open]) storyRoom(open);
  else newestLetters();
}
function enter(room) {
  open = open === room ? "" : room;
  history.replaceState(null, "", open ? `#${open}` : location.pathname);
  drawHouse(); drawPanel();
  panel.focus({ preventScroll:true });
  panel.scrollIntoView({ behavior:matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
}

async function load(force = true) {
  data = await call("");
  const now = JSON.stringify([data.stories.map(s => [s.id, s.status]), data.people, data.calls]);
  drawHouse();
  if (now !== seen && (force || !seen)) { seen = now; drawPanel(); }
  // If the other phone closed before its letter was written, finish it from here.
  data.stories.filter(s => ["told", "writing"].includes(s.status)).forEach(s => call(`/letter/${s.id}`, new FormData()).catch(() => {}));
}
// Don't redraw underneath someone who is typing, reading a transcript or listening.
const busy = () => playing || panel.querySelector("details[open]") || panel.contains(document.activeElement) && document.activeElement !== panel;

onRoom(enter);
document.getElementById("ready").onclick = () => { open = ""; enter("phone"); };
document.getElementById("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(link); tell("Link copied."); }
  catch { tell(link); }
};
load().catch(error => tell(error.message, true));
setInterval(() => { if (!document.hidden && data) load(!busy()).catch(() => {}); }, 15000);
