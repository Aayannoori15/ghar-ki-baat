// The grandchild's page: a house whose rooms hold letters, recipes, people, photos and the next call.
const book = document.getElementById("book");
const { key, elder, language, invite, mine:myLanguage } = book.dataset;
let link = book.dataset.link;
const panel = document.getElementById("panel");
const notice = document.getElementById("notice");
const api = `/api/book/${key}`;
const WEEK = 7 * 24 * 3600;
let seen = "", playing = null, data = null, open = "";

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
// The example house reads from files. Everything can be looked at, and nothing is saved.
const EXAMPLE = !!book.dataset.example;
async function example(path, form) {
  const file = !path ? "house" : path.startsWith("/film/") && !form.has("again") && data.stories.some(s => path.endsWith(s.id) && s.kind !== "recipe") ? "film" : path.startsWith("/line/") ? "line" : path === "/town-news" ? "town" : "";
  if (!file) throw new Error("This is an example, so nothing is saved here. Open your own house to try this.");
  const found = await (await fetch(`/static/example/${file}.json`)).json();
  if (file === "house") {   // as if the last call was yesterday, so the phone room stays lit
    const later = Date.now() / 1000 - 86400 - found.calls[0].created;
    ["stories", "papers", "days", "calls"].forEach(kind => found[kind].forEach(one => one.created += later));
  }
  return found;
}
async function call(path, form) {
  if (EXAMPLE) return example(path, form);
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
    const before = story.parent && data.stories.find(s => s.id === story.parent);
    if (before?.letter) flap.append(make("p", `Continues “${before.letter.title}”`));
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
    const ways = make("div", "", "row");
    ways.append(button("Watch it as a film", "go", () => openFilm(story)), listenButton(story.turns.flatMap(t => t.clips), `Hear ${elder} tell it`));
    ways.lastChild.classList.add("quiet");
    last.append(ways);
    const full = make("details");
    full.append(make("summary", "Everything that was said"));
    story.turns.forEach(t => { const turn = make("div", "", "turn"); turn.append(make("p", t.question), make("p", t.heard)); full.append(turn); });
    last.append(full);
    if (!story.tender && !EXAMPLE) last.append(voiceBox(story));
    letter.append(last);
    if (ask_next) {
      const ask = make("div", "", "call");
      ask.append(make("h4", `Ask ${elder} when you call`), make("p", ask_next));
      if (story.tender) ask.append(make("p", "This was a tender memory. Ask only if the moment feels right.", "care"));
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
    const root = story.parent || story.id;
    if (!data.stories.some(s => (s.parent === root) && s.status !== "done")) {
      const more = button("Ask more about this", "plain", async () => {
        more.disabled = true;
        try { const { question } = await call(`/more/${story.id}`, new FormData()); tell(`Added: ${question}`); await load(true); }
        catch (error) { tell(error.message, true); more.disabled = false; }
      });
      under.prepend(more);
    }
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

// ---- The same story in another language, still in their voice ----

function voiceBox(story) {
  const box = make("details", "", "voice"), inside = make("div", "", "composer");
  box.append(make("summary", "Hear it in another language"), inside);
  if (data.voice === "asked") inside.append(make("p", `Waiting for ${elder} to say yes. The question comes up when they next open their link.`));
  else if (data.voice === "no") inside.append(make("p", `${elder} would rather not have their voice copied, so this is switched off.`));
  else if (data.voice !== "yes") {
    const ask = button(`Ask ${elder}`, "go", async () => {
      ask.disabled = true;
      try { await call("/voice/ask", new FormData()); tell(`${elder} will be asked when they next open their link.`); await load(true); }
      catch (error) { tell(error.message, true); ask.disabled = false; }
    });
    inside.append(make("p", `You'll hear ${elder}'s own voice telling this story in the language you choose. A computer copies their voice for it, so they have to say yes first.`), ask);
  } else {
    const pick = field(inside, "select", "language", "Language", { id:`voice-${story.id}` }), result = make("div");
    for (const code in HOUSE.languages) if (code !== HOUSE.theirLanguage) pick.add(new Option(HOUSE.languages[code], code));
    if (pick.querySelector(`[value="${myLanguage}"]`)) pick.value = myLanguage;
    const go = button("Hear it", "go", async () => {
      go.disabled = pick.disabled = true; go.textContent = "Getting it ready…";
      try {
        const form = new FormData();
        form.append("language", pick.value);
        let made = await call(`/voice/${story.id}`, form);
        if (!made.audio.length) {
          form.append("sample", await voiceSample(story.turns.flatMap(t => t.clips)), "sample.wav");
          made = await call(`/voice/${story.id}`, form);
        }
        const player = listenButton(made.audio.map(a => `data:audio/mpeg;base64,${a}`), `Play it in ${pick.selectedOptions[0].textContent}`), words = make("div");
        made.words.split(/\n+/).filter(Boolean).forEach(p => words.append(make("p", p)));
        words.lang = pick.value;
        result.replaceChildren(player, words);
        player.click();
      } catch (error) { tell(error.message, true); }
      go.disabled = pick.disabled = false; go.textContent = "Hear it";
    });
    const stop = sureButton("Stop using their voice", `Delete everything made with ${elder}'s voice, and switch this off?`, () => call("/voice/stop", new FormData()));
    inside.append(go, result, make("p", `This is a computer copy of ${elder}'s voice. ${elder} said yes to it.`, "small-print"), stop);
  }
  return box;
}
// About twelve seconds of their recording, as a WAV, which is what the voice service reads.
async function voiceSample(clips) {
  const RATE = 22050, WANT = 12, parts = [];
  let seconds = 0;
  for (const address of clips) {
    if (seconds >= WANT) break;
    const context = new OfflineAudioContext(1, RATE, RATE);
    const sound = await context.decodeAudioData(await (await fetch(address)).arrayBuffer());
    const samples = trimQuiet(sound.getChannelData(0), RATE).slice(0, Math.round((WANT - seconds) * RATE));
    parts.push(samples); seconds += samples.length / RATE;
  }
  if (seconds < 3) throw new Error("This recording is too short to copy the voice from. Try a longer story.");
  const total = parts.reduce((n, p) => n + p.length, 0), view = new DataView(new ArrayBuffer(44 + total * 2));
  const text = (at, words) => [...words].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + total * 2, true); text(8, "WAVEfmt "); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data"); view.setUint32(40, total * 2, true);
  let at = 44;
  for (const part of parts) for (const v of part) { view.setInt16(at, Math.max(-1, Math.min(1, v)) * 32767, true); at += 2; }
  return new Blob([view], { type:"audio/wav" });
}
function trimQuiet(samples, rate) {
  const step = Math.round(rate / 20), loud = [];
  for (let i = 0; i + step <= samples.length; i += step) loud.push(Math.max(...samples.subarray(i, i + step).map(Math.abs)) > .02);
  const first = loud.indexOf(true), last = loud.lastIndexOf(true);
  return first < 0 ? samples.subarray(0, 0) : samples.subarray(first * step, (last + 1) * step);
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

// A microphone beside a text field. Sarvam Dictate writes down what you say.
function speakInto(input) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return;
  const wrap = make("div", "", "speakable"), mic = make("button", "Speak", "small");
  mic.type = "button";
  if (!input.parentElement.classList.contains("speakable")) { input.replaceWith(wrap); wrap.append(input); }
  input.parentElement.append(mic);
  let recorder = null, timer = null;
  mic.onclick = async () => {
    if (recorder) return recorder.stop();
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio:true }); }
    catch { return tell("Allow the microphone to speak your note.", true); }
    const type = ["audio/webm", "audio/mp4"].find(t => MediaRecorder.isTypeSupported(t)), pieces = [];
    recorder = new MediaRecorder(stream, { mimeType:type, audioBitsPerSecond:32000 });
    recorder.ondataavailable = e => pieces.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(timer);
      stream.getTracks().forEach(t => t.stop());
      mic.textContent = "Writing…"; mic.disabled = true;
      const form = new FormData();
      form.append("audio", new Blob(pieces, { type:recorder.mimeType }), "note");
      recorder = null;
      try {
        const { text } = await call("/dictate", form);
        input.value = `${input.value} ${text}`.trim().slice(0, input.maxLength > 0 ? input.maxLength : 1000);
        input.focus();
      } catch (error) { tell(error.message, true); }
      mic.textContent = "Speak"; mic.disabled = false; mic.classList.remove("on");
    };
    recorder.start();
    mic.textContent = "Stop"; mic.classList.add("on");
    timer = setTimeout(() => recorder?.stop(), 28000);
  };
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
    const heard = told(id).filter(s => s.letter), dishes = recipes().filter(s => s.kind === "recipe" && heard.includes(s)).length;
    const n = heard.filter(s => s.kind !== "recipe").length, pages = data.papers.filter(p => p.room === id && p.words).length;
    notes[id] = [n + dishes + pages > 0, [dishes && count(dishes, "recipe", "recipes"), n && count(n, "story", "stories"), pages && count(pages, "page", "pages")].filter(Boolean).join(", ") || "Still dark"];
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
  const waiting = data.stories.filter(s => s.status === "waiting"), next = waiting.at(-1);
  document.getElementById("next").textContent = next
    ? next.question + (waiting.length > 1 ? ` (${waiting.length - 1} more after that)` : "")
    : `Nothing is waiting. If ${elder} opens the link now, we'll pick a question.`;
  const news = waiting.length + data.unplayed;
  document.getElementById("send").textContent = news && data.stories.some(s => s.status !== "waiting") ? `Tell ${elder} there's something new` : `Send ${elder} the link`;
  document.getElementById("send").href = `https://wa.me/?text=${encodeURIComponent(`${invite} ${link}`)}`;
  const theirs = data.days.find(d => d.side === "elder"), cooked = recipes().length, asked = waiting.filter(s => s.kind === "recipe").length;
  const tales = data.stories.filter(s => s.letter && s.kind !== "recipe").length;
  const say = {
    recipe:[cooked && count(cooked, "recipe", "recipes"), asked && `${asked} waiting for ${elder}`].filter(Boolean).join(", "),
    story:tales ? `${count(tales, "story", "stories")} so far` : "",
    day:data.moments.length ? `${count(data.moments.length, "thing", "things")} kept, not sent yet` : theirs && daysSince(theirs.created) === "today" ? `${elder} sent you their day today` : "",
    phone:last ? `You last talked ${daysSince(last.created)}` : "",
  };
  for (const id in say) document.getElementById(`note-${id}`).textContent = say[id];
  // One thing at a time: the house and the list step aside while something is open.
  document.body.classList.toggle("focused", !!open);
  document.getElementById("home").hidden = !open;
  document.getElementById("tour").hidden = !!open;
  document.getElementById("asking").hidden = EXAMPLE || !!open && !(["recipe", "story", "photo", "letter"].includes(open) && waiting.length);
}

const ASKED = `Added. Now send ${elder} the link, so they can answer.`;
function askForm(room) {
  const form = make("form", "", "composer");
  field(form, "input", "question", room ? `Ask something else. ${elder} will hear it in ${language}.` : "Your own question", { maxLength:300, required:true, autocomplete:"off" });
  speakInto(form.elements.question);
  if (room) form.append(Object.assign(make("input"), { type:"hidden", name:"room", value:room }));
  form.append(make("button", "Ask this", "go"));
  form.onsubmit = e => submit(e, "/question", ASKED);
  return form;
}

function photoForm() {
  const form = make("form", "", "composer");
  const file = field(form, "input", "photo", "Choose an old photo", { type:"file", accept:"image/*", required:true });
  field(form, "input", "question", "Your question", { value:HOUSE.photoQuestion, maxLength:300, required:true });
  const idea = button("Suggest a question from this photo", "small", async () => {
    if (!file.files[0]) return tell("Choose a photo first.", true);
    idea.disabled = true; idea.textContent = "Looking at the photo…";
    try {
      const body = new FormData();
      body.append("photo", await shrink(file.files[0]), "photo.jpg");
      form.elements.question.value = (await call("/photo-idea", body)).question;
    } catch (error) { tell(error.message, true); }
    idea.disabled = false; idea.textContent = "Suggest a question from this photo";
  });
  const row = make("div", "", "row");
  row.append(make("button", `Show it to ${elder}`, "go"), idea);
  form.append(row);
  form.onsubmit = async event => {
    event.preventDefault();
    const send = form.querySelector(".go");
    send.disabled = true;
    try {
      const body = new FormData(form);
      body.set("photo", await shrink(file.files[0]), "photo.jpg");
      await call("/question", body);
      form.reset();
      tell(ASKED);
      await load();
    } catch (error) { tell(error.message, true); }
    send.disabled = false;
  };
  return form;
}
async function shrink(file, longest = 1200) {
  const picture = await createImageBitmap(file).catch(() => { throw new Error("That file isn't a photo we can use. Try a different one."); });
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement("canvas"), { width:picture.width * scale, height:picture.height * scale });
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise(done => canvas.toBlob(done, "image/jpeg", .82));
}

// ---- Old letters and handwritten recipes, read by Document AI ----

function paperForm(room) {
  const recipe = room === "kitchen", form = make("form", "", "composer");
  const file = field(form, "input", "photo", recipe ? "Photograph a handwritten recipe" : "Photograph an old letter, card or diary page", { type:"file", accept:"image/*", required:true, id:"paper-field" });
  const pick = field(form, "select", "language", "Written in");
  for (const code in HOUSE.languages) pick.add(new Option(HOUSE.languages[code], code));
  pick.value = HOUSE.theirLanguage;
  form.append(Object.assign(make("input"), { type:"hidden", name:"room", value:room }), make("button", "Read it for me", "go"));
  form.onsubmit = async event => {
    event.preventDefault();
    const send = form.querySelector(".go");
    send.disabled = true;
    try {
      const body = new FormData(form);
      body.set("photo", await shrink(file.files[0], 2200), "paper.jpg");
      await call("/paper", body);
      tell("Reading it now. This can take a minute.");
      await load(true);
    } catch (error) { tell(error.message, true); }
    send.disabled = false;
  };
  return form;
}
function drawPaper(paper) {
  const box = make("article", "", "paper");
  box.append(Object.assign(make("img", "", "snap"), { src:paper.photo, alt:"The page you photographed" }));
  if (paper.status === "reading") box.append(make("p", "Reading this page…"));
  else if (paper.status === "unreadable") box.append(make("p", "The writing couldn't be read. Try again in brighter light, with the page flat and filling the photo."));
  else {
    if (paper.recipe) box.append(drawRecipe(paper.recipe));
    else paper.meaning.split(/\n+/).filter(Boolean).forEach(line => box.append(make("p", line)));
    const original = make("details");
    original.append(make("summary", "The words as written"));
    paper.words.split(/\n+/).filter(Boolean).forEach(line => original.append(make("p", line)));
    const ask = make("form", "", "composer");
    field(ask, "input", "question", `Ask ${elder} about it`, { id:`q${paper.id}`, maxLength:300, required:true, value:paper.room === "kitchen" ? "Who wrote this recipe, and when was it made?" : "Who wrote this, and what was happening then?" });
    ask.append(make("button", `Show it to ${elder}`, "small"));
    ask.onsubmit = e => submit(e, `/paper/${paper.id}/ask`, ASKED);
    box.append(original, ask);
  }
  if (paper.status !== "reading") box.append(sureButton("Delete", "Delete this page for good?", () => call(`/paper/${paper.id}/delete`, new FormData())));
  return box;
}
function sureButton(label, question, action) {
  const b = button(label, "plain", async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = question; return; }
    b.disabled = true;
    try { await action(); await load(true); } catch (error) { tell(error.message, true); b.disabled = false; }
  });
  return b;
}

// ---- The film: a storyboard from the director, drawn by film.js, told in their own voice ----

async function openFilm(story) {
  const dialog = document.getElementById("film"), canvas = dialog.querySelector("canvas"), status = document.getElementById("film-status");
  const [playButton, saveButton, againButton, closeButton] = ["play", "save", "again", "close"].map(n => document.getElementById(`film-${n}`));
  const controls = [playButton, saveButton, againButton];
  let film = null, closed = false;
  if (playing) { playing.button.click(); }
  const say = text => { status.textContent = text; };
  async function build(again) {
    controls.forEach(b => { b.disabled = true; });
    film?.close(); film = null;
    say(again ? "Planning a different version…" : `Planning the scenes from ${elder}'s words…`);
    try {
      const form = new FormData();
      if (again) form.append("again", "1");
      const { scenes } = await call(`/film/${story.id}`, form);
      if (closed) return;
      const { title, ask_next } = story.letter;
      const made = Film.player(canvas, scenes, story.turns, {
        title, by:`A story told by ${elder}`, endSmall:story.tender ? "Thank you for telling us" : `Ask ${elder} when you call`,
        endLarge:story.tender ? `Call ${elder} today` : ask_next, endNote:"Ghar Ki Baat", file:`${elder}-${title}`.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60),
      }, state => { playButton.textContent = state === "playing" ? "Pause" : "Play"; playButton.dataset.state = state; });
      say("Loading the recording…");
      await made.prepare();
      if (closed) return made.close();
      film = made;
      say(`${Math.round(film.total)} seconds, ${count(scenes.length, "scene", "scenes")}`);
      controls.forEach(b => { b.disabled = false; });
      playButton.focus();
    } catch (error) { say(error.message); againButton.disabled = false; }
  }
  playButton.textContent = "Play"; playButton.dataset.state = "stopped";
  playButton.onclick = () => playButton.dataset.state === "playing" ? film.pause() : film.play();
  againButton.onclick = () => build(true);
  saveButton.onclick = async () => {
    controls.forEach(b => { b.disabled = true; });
    say("Saving plays the film once. Keep this page open until it ends.");
    try {
      const file = await film.save();
      if (file && !closed) {
        const link = Object.assign(make("a"), { href:URL.createObjectURL(file), download:file.name });
        link.click();
        say("Saved. You can send the file on WhatsApp.");
        if (navigator.canShare?.({ files:[file] })) {
          const share = button("Share it now", "small", () => navigator.share({ files:[file] }).catch(() => {}));
          status.append(" ", share);
        }
      } else if (!closed) say("Saving stopped before the end.");
    } catch (error) { say(error.message); }
    controls.forEach(b => { b.disabled = false; });
  };
  closeButton.onclick = () => dialog.close();
  dialog.onclose = () => { closed = true; film?.close(); };
  document.getElementById("film-title").textContent = story.letter.title;
  canvas.width = 1280; canvas.height = 720;
  dialog.showModal();
  build(false);
}

// ---- The day ----

function momentForm() {
  const form = make("form", "", "composer");
  form.id = "quick";
  field(form, "input", "words", "What just happened?", { id:"moment", maxLength:500, required:true, autocomplete:"off", placeholder:"Missed the bus, ran in the rain" });
  speakInto(form.elements.words);
  form.append(make("button", "Add", "go"));
  form.onsubmit = async event => {
    event.preventDefault();
    const body = new FormData(form), add = form.querySelector(".go");
    body.append("at", new Date().toLocaleTimeString("en-IN", { hour:"numeric", minute:"2-digit" }));
    add.disabled = true;
    try { await call("/moment", body); await load(true); document.getElementById("moment")?.focus(); }
    catch (error) { tell(error.message, true); add.disabled = false; }
  };
  return form;
}
function dayRoom() {
  panel.append(make("h2", "Your day"), make("p", `Keep small things as they happen. When you send them, ${elder} hears one story of your day in ${language}.`, "lead"), momentForm());
  if (data.moments.length) {
    const list = make("ul", "", "asks");
    data.moments.forEach(m => {
      const item = make("li"), words = make("span");
      if (m.at) words.append(make("b", `${m.at} `));
      words.append(m.words);
      const remove = button("Remove", "small", async () => {
        try { await call(`/moment/${m.id}/delete`, new FormData()); await load(true); } catch (error) { tell(error.message, true); }
      });
      remove.setAttribute("aria-label", `Remove: ${m.words}`);
      item.append(words, remove);
      list.append(item);
    });
    const draft = make("div"), put = button("Put my day together", "go", async () => {
      put.disabled = true; put.textContent = "Putting it together…";
      try { showDraft(draft, await call("/day", new FormData())); put.textContent = "Make it again"; put.className = "small"; }
      catch (error) { tell(error.message, true); put.textContent = "Put my day together"; }
      put.disabled = false;
    });
    panel.append(list, draft, put);
  } else panel.append(make("p", "Nothing kept yet today."));

  const theirs = data.days.filter(d => d.side === "elder"), sent = data.days.filter(d => d.side === "asker");
  if (theirs.length) {
    panel.append(make("h3", `Days ${elder} sent you`));
    theirs.forEach(day => panel.append(drawDay(day, true)));
  }
  if (sent.length) {
    panel.append(make("h3", "Days you sent"));
    sent.slice(0, 7).forEach(day => panel.append(drawDay(day, false)));
  }
}
function showDraft(place, day) {
  const box = make("div", "", "sayit"), row = make("div", "", "row");
  box.append(make("h4", `${elder} will hear this in your chosen voice`), make("p", day.words, "narration"));
  if (day.meaning && day.meaning !== day.words) box.append(make("p", day.meaning));
  const send = button(`Send my day to ${elder}`, "go", async () => {
    send.disabled = true;
    try { await call(`/day/${day.id}/send`, new FormData()); tell(`Sent. ${elder} will hear it on their next visit.`); await load(true); }
    catch (error) { tell(error.message, true); send.disabled = false; }
  });
  row.append(listenButton([`data:audio/mpeg;base64,${day.audio}`], "Listen first"), send);
  box.append(row);
  place.replaceChildren(box);
}
function drawDay(day, theirs) {
  const box = make("article", "", "paper"), row = make("div", "", "row");
  box.append(make("h4", theirs ? `${elder}'s day, ${daysSince(day.created)}` : `Sent ${daysSince(day.created)}`));
  (theirs ? day.words : day.meaning || day.words).split(/\n+/).filter(Boolean).forEach(line => box.append(make("p", line)));
  if (theirs) {
    const read = button("Read it to me", "go", async () => {
      read.disabled = true;
      try {
        const { audio } = await call(`/day/${day.id}/listen`, new FormData());
        const player = listenButton([`data:audio/mpeg;base64,${audio}`], "Read it to me");
        read.replaceWith(player); player.click();
      } catch (error) { tell(error.message, true); read.disabled = false; }
    });
    row.append(read);
    if (day.clips.length) row.append(listenButton(day.clips, `Hear ${elder} say it`));
  }
  row.append(sureButton("Delete", "Delete this day for good?", () => call(`/day/${day.id}/delete`, new FormData())));
  box.append(row);
  return box;
}

// ---- Recipes ----

function drawRecipe({ dish, ingredients, steps, serves, time, tips = [], missing = [] }) {
  const card = make("article", "", "recipe"), parts = make("div"), left = make("ul"), right = make("ol");
  ingredients.forEach(i => left.append(make("li", i)));
  steps.forEach(i => right.append(make("li", i)));
  if (ingredients.length) parts.append(left);
  parts.append(right);
  card.append(make("h3", dish));
  const facts = [serves && `Serves: ${serves}`, time && `Time: ${time}`].filter(Boolean).join(". ");
  if (facts) card.append(make("p", facts, "facts"));
  card.append(parts);
  const more = (title, items) => { const list = make("ul"); items.forEach(i => list.append(make("li", i))); card.append(make("h4", title), list); };
  if (tips.length) more(`${elder}'s tips`, tips);
  if (missing.length) more("Not said yet", missing);
  return card;
}
// A dish explained over several visits is one recipe, and the newest version is the fullest.
function recipes() {
  const seen = new Set();
  return data.stories.filter(s => {
    const root = s.parent || s.id;
    return s.letter?.recipe && !seen.has(root) && (s.kind !== "recipe" || seen.add(root));
  });
}
function drawDish(story) {
  const root = story.parent || story.id, recipe = story.letter.recipe, card = drawRecipe(recipe), row = make("div", "", "row");
  const thread = data.stories.filter(s => s.id === root || s.parent === root).reverse();
  const heard = thread.flatMap(s => s.turns), busyNow = thread.some(s => s.status !== "done");
  row.append(listenButton(heard.flatMap(t => t.clips), `Hear ${elder} explain it`));
  if (!busyNow) row.append(button(recipe.missing?.length ? `Ask ${elder} what's missing` : `Ask ${elder} more about it`, "small", async event => {
    event.target.disabled = true;
    try { await call(`/more/${story.id}`, new FormData()); tell(ASKED); await load(true); }
    catch (error) { tell(error.message, true); event.target.disabled = false; }
  }));
  const words = [`${recipe.dish} (${elder}'s recipe)`, recipe.ingredients.map(i => `• ${i}`).join("\n"), recipe.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"), ...(recipe.tips || []).map(t => `Tip: ${t}`)].filter(Boolean).join("\n\n");
  const share = Object.assign(make("a", "Share on WhatsApp"), { href:`https://wa.me/?text=${encodeURIComponent(words)}`, target:"_blank", rel:"noopener" });
  row.append(share, button("Watch it as a film", "plain", () => openFilm(story)));
  card.append(row);
  if (busyNow) card.append(make("p", `One more question about this is waiting for ${elder}.`, "facts"));
  const made = make("details"), form = make("form", "", "composer");
  field(form, "textarea", "message", `${elder} will hear this when they next open the link.`, { id:`made${story.id}`, rows:2, maxLength:400, required:true, value:`I made your ${recipe.dish} today!` });
  form.append(make("button", `Tell ${elder}`, "go"));
  form.onsubmit = e => submit(e, "/message", `${elder} will hear that next time.`);
  made.append(make("summary", "I cooked this"), form);
  const said = make("details");
  said.append(make("summary", "Everything that was said"));
  heard.forEach(t => { const turn = make("div", "", "turn"); turn.append(make("p", t.question), make("p", t.heard)); said.append(turn); });
  card.append(made, said, sureButton("Delete", "Delete this recipe and its recordings for good?", async () => { for (const s of thread) await call(`/delete/${s.id}`, new FormData()); }));
  return card;
}
function recipeRoom() {
  panel.append(make("h2", "Ask for a recipe"), make("p", `${elder} explains it out loud in ${language}. The app asks about anything they skip, then writes it up for you.`, "lead"));
  const form = make("form", "", "composer");
  field(form, "input", "dish", "Which dish?", { maxLength:80, required:true, autocomplete:"off", placeholder:"Kheer" });
  speakInto(form.elements.dish);
  const row = make("div", "", "row");
  row.append(make("button", `Ask ${elder} how to make it`, "go"), button(`Let ${elder} choose the dish`, "plain", async event => {
    event.target.disabled = true;
    try { await call("/recipe", new FormData()); tell(ASKED); await load(true); } catch (error) { tell(error.message, true); }
    event.target.disabled = false;
  }));
  form.append(row);
  form.onsubmit = e => submit(e, "/recipe", ASKED);
  panel.append(form);
  const done = recipes(), coming = data.stories.filter(s => s.kind === "recipe" && s.status !== "done" && !s.parent);
  if (coming.length) {
    const list = make("ul", "", "asks");
    coming.forEach(s => {
      const item = make("li"), state = { waiting:`Waiting for ${elder}`, talking:`${elder} has started explaining` }[s.status] || "Writing the recipe now";
      item.append(make("span", s.dish || `${elder}'s choice`), make("span", state, "state"));
      list.append(item);
    });
    panel.append(make("h3", "On the way"), list);
  }
  if (done.length) { panel.append(make("h3", `${elder}'s recipes`)); done.forEach(s => panel.append(drawDish(s))); }
  panel.append(make("h3", "Already have it on paper?"), paperForm("kitchen"));
  data.papers.filter(p => p.room === "kitchen").forEach(p => panel.append(drawPaper(p)));
}

// ---- The rest of the list ----

function questionList(questions) {
  const asked = new Set(data.stories.map(s => s.question)), list = make("ul", "", "asks");
  questions.filter(q => !asked.has(q)).forEach(question => {
    const item = make("li"), ask = button("Ask this", "small", async () => {
      ask.disabled = true;
      const form = new FormData();
      form.append("question", question);
      try { await call("/question", form); tell(ASKED); await load(true); }
      catch (error) { tell(error.message, true); ask.disabled = false; }
    });
    ask.setAttribute("aria-label", `Ask this: ${question}`);
    item.append(make("span", question), ask);
    list.append(item);
  });
  return list;
}
function askStory() {
  panel.append(make("h2", "Ask for a story"), make("p", `Pick a question or ask your own. ${elder} answers by talking, in ${language}.`, "lead"), askForm(""));
  for (const id in HOUSE.questions) {
    const list = questionList(HOUSE.questions[id]);
    if (list.children.length) panel.append(make("h3", HOUSE.rooms[id][1].split(".")[0]), list);
  }
}
function askPhoto() {
  panel.append(make("h2", "Ask about an old photo"), make("p", `${elder} sees the photo on their screen and tells you about it.`, "lead"), photoForm());
  told().filter(s => s.photo).forEach(s => panel.append(drawLetter(s)));
}
function readLetter() {
  panel.append(make("h2", "Read an old letter"), make("p", "Photograph a handwritten letter, card or diary page. You get the words, and what they mean in your language.", "lead"), paperForm("cupboard"));
  data.papers.filter(p => p.room !== "kitchen").forEach(p => panel.append(drawPaper(p)));
}

const drawTold = story => story.kind === "recipe" && story.letter ? (recipes().includes(story) ? drawDish(story) : "") : drawLetter(story);
function storyRoom(id) {
  const [name, about] = HOUSE.rooms[id], stories = told(id), list = questionList(HOUSE.questions[id]);
  panel.append(make("h2", name), make("p", about, "lead"));
  if (id === "kitchen") panel.append(button("Ask for a recipe", "go", () => enter("recipe")));
  stories.forEach(s => {
    if (s.kind !== "recipe" && s.letter?.recipe) panel.append(drawRecipe(s.letter.recipe));
    panel.append(drawTold(s));
  });
  data.papers.filter(p => p.room === id).forEach(p => panel.append(drawPaper(p)));
  panel.append(make("h3", stories.length ? "Ask for another story" : document.querySelector(`.room.${id}`).classList.contains("lit") ? `Ask ${elder} for a story` : `Ask ${elder} for a story to turn on this light`));
  if (list.children.length) panel.append(list);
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

function eventDates({ starts, ends }) {
  const say = day => new Date(`${day}T12:00`).toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"long" });
  return !ends ? `From ${say(starts)}` : starts === ends ? say(starts) : `${say(starts)} to ${say(ends)}`;
}
// A Sarvam agent searches the web for something going on in their town, so there is always news to share.
function townNews() {
  const box = make("div", "", "town"), form = make("form", "", "inline"), found = make("div", "", "found");
  const label = make("label", `Where does ${elder} live?`), input = Object.assign(make("input", "", "field"), { name:"town", maxLength:60, required:true, value:data.town, placeholder:"Town or city", autocomplete:"off" });
  const look = make("button", "Find something", "go");
  found.setAttribute("aria-live", "polite");
  label.append(input); form.append(label, look);
  box.append(make("h3", "What's happening there"), make("p", `Something from ${elder}'s town to bring up. Only the town's name is looked up on the web.`), form, found);
  if (EXAMPLE) { input.readOnly = true; box.querySelector("p").textContent = "A real lookup for Kanpur, saved on 27 December 2026. In your own house it searches again each day."; }
  form.onsubmit = async event => {
    event.preventDefault();
    const town = input.value.trim(), body = new FormData(form);
    look.disabled = true;
    found.replaceChildren(make("p", `Looking for what's on in ${town}. This can take a minute.`));
    try {
      let reply = await call("/town-news", body);
      while (reply.looking) {
        await new Promise(next => setTimeout(next, 4000));
        if (!box.isConnected) return;
        reply = await call("/town-news", body);
      }
      data.town = town;
      found.replaceChildren(...reply.items.map(item => {
        const one = make("div", "", "event"), source = Object.assign(make("a", new URL(item.url).hostname.replace(/^www\./, "")), { href:item.url, target:"_blank", rel:"noopener noreferrer" });
        const from = make("p", "From ", "small-print"); from.append(source);
        one.append(make("p", item.ask, "next"), make("p", item.news), make("p", eventDates(item)), from);
        return one;
      }));
      if (!reply.items.length) found.replaceChildren(make("p", `Nothing cheerful turned up for ${town} today. Try a bigger town nearby.`));
    } catch (error) { found.replaceChildren(make("p", error.message)); }
    look.disabled = false;
  };
  return box;
}

// The last 12 weeks as a row of windows, and how many weeks in a row they have been lit.
function weeksCalled() {
  const monday = time => { const day = new Date(time); day.setHours(12, 0, 0, 0); day.setDate(day.getDate() - (day.getDay() + 6) % 7); return day; };
  const called = new Set(data.calls.map(c => monday(c.created * 1000).toDateString()));
  const row = make("ul", "", "weeks"), lit = [];
  for (let ago = 11; ago >= 0; ago--) {
    const week = monday(Date.now());
    week.setDate(week.getDate() - 7 * ago);
    const on = called.has(week.toDateString()), one = make("li", "", `${on ? "lit" : ""}${ago ? "" : " now"}`);
    const name = `${ago ? `Week of ${week.toLocaleDateString("en-IN", { day:"numeric", month:"long" })}` : "This week"}: ${on ? "you called" : "no call"}`;
    one.title = name; one.setAttribute("aria-label", name);
    row.append(one); lit.unshift(on);
  }
  const waiting = !lit[0], run = lit.slice(waiting ? 1 : 0).findIndex(on => !on), weeks = run < 0 ? 12 - waiting : run;
  const words = waiting ? weeks ? `You've called ${count(weeks, "week", "weeks")} in a row. Call by Sunday to keep it going.` : "This week's window is still dark. One call lights it."
    : weeks > 1 ? `${weeks}${weeks === 12 ? " or more" : ""} weeks in a row. ${elder}'s windows are staying lit.` : "This week's window is lit.";
  return [row, make("p", words, "next")];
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

  panel.append(townNews());

  const done = make("form");
  done.append(make("h3", "Then ask"));
  const ideas = letters.filter(s => s.letter.ask_next && !s.asked_on_call && !s.tender).slice(0, 3).map(s => [s.letter.ask_next, s.id]);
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
  speakInto(after.querySelector("textarea"));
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
    panel.append(make("h3", "The weeks you called"), ...weeksCalled());
    const past = make("ul", "", "past");
    data.calls.slice(0, 12).forEach(c => past.append(make("li", `You talked ${daysSince(c.created)}. ${c.note || ""}`)));
    panel.append(past);
  }
}

function newestLetters() {
  const stories = told();
  if (!stories.length) return;
  panel.append(make("h2", `What ${elder} has told you`));
  stories.slice(0, 5).forEach(s => panel.append(drawTold(s)));
}

const VIEWS = { recipe:recipeRoom, story:askStory, photo:askPhoto, letter:readLetter, day:dayRoom, phone:phoneRoom, wall:wallRoom };
const fromAddress = () => { const id = location.hash.slice(1); return VIEWS[id] || HOUSE.rooms[id] ? id : ""; };
function drawPanel() {
  panel.replaceChildren();
  if (VIEWS[open]) VIEWS[open]();
  else if (HOUSE.rooms[open]) storyRoom(open);
  else newestLetters();
}
function enter(id) {
  if (id === open) return;
  open = id;
  history.pushState(null, "", open ? `#${open}` : location.pathname);
  notice.hidden = true;
  drawHouse(); drawPanel();
  scrollTo({ top:0, behavior:"instant" });
  panel.focus({ preventScroll:true });
}
open = fromAddress();

async function load(force = true) {
  data = await call("");
  const now = JSON.stringify([data.stories.map(s => [s.id, s.status]), data.people, data.calls, data.moments, data.days.map(d => d.id), data.papers.map(p => [p.id, p.status]), data.voice]);
  drawHouse();
  if (now !== seen && (force || !seen)) { seen = now; drawPanel(); }
  // If the other phone closed before its letter was written, finish it from here.
  data.stories.filter(s => ["told", "writing"].includes(s.status)).forEach(s => call(`/letter/${s.id}`, new FormData()).catch(() => {}));
  data.papers.filter(p => p.status === "reading").forEach(p => call(`/paper/${p.id}`, new FormData()).then(r => { if (r.ok) { tell("The page has been read."); return load(!busy()); } }).catch(() => {}));
}
// Don't redraw underneath someone who is typing, reading a transcript or listening.
const busy = () => playing || panel.querySelector("details[open]") || panel.contains(document.activeElement) && document.activeElement !== panel;

onRoom(enter);
document.getElementById("menu").addEventListener("click", event => { const pick = event.target.closest("[data-thing]"); if (pick) enter(pick.dataset.thing); });
document.getElementById("home").onclick = () => enter("");
addEventListener("popstate", () => { open = fromAddress(); if (data) { drawHouse(); drawPanel(); scrollTo({ top:0, behavior:"instant" }); } });
{
  const fresh = document.getElementById("newlink");
  fresh.onclick = async () => {
    if (!fresh.dataset.sure) { fresh.dataset.sure = "1"; fresh.textContent = `The old link will stop working for ${elder}. Make a new one?`; return; }
    try { const made = await call("/new-link", new FormData()); link = made.link; document.getElementById("tryit").href = made.practice; drawHouse(); tell(`Done. Send ${elder} the new link.`); }
    catch (error) { tell(error.message, true); }
    delete fresh.dataset.sure; fresh.textContent = "Make a new link";
  };
}
if (!EXAMPLE) saveHouses([{ key, name:elder }, ...myHouses().filter(h => h.key !== key)]);
if (!EXAMPLE) {
  document.getElementById("keep-link").href = `https://wa.me/?text=${encodeURIComponent(`${elder}'s house, on Ghar Ki Baat. This link is private: ${location.origin}${location.pathname}`)}`;
  const gone = document.getElementById("delete-house");
  gone.onclick = async () => {
    if (!gone.dataset.sure) { gone.dataset.sure = "1"; gone.textContent = `Delete every story and recording from ${elder}, for good?`; return; }
    gone.disabled = true;
    try {
      await call("/delete-house", new FormData());
      try { localStorage.houses = JSON.stringify(myHouses().filter(h => h.key !== key)); } catch {}
      location.replace(`/start/#gone/${encodeURIComponent(key)}`);
    } catch (error) { tell(error.message, true); gone.disabled = false; }
  };
}
document.getElementById("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(link); tell("Link copied."); }
  catch { tell(link); }
};
waitFor(load().catch(error => tell(error.message, true)));
if (!EXAMPLE) setInterval(() => { if (!document.hidden && data) load(!busy()).catch(() => {}); }, 15000);
