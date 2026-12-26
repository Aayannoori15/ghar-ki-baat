// The grandparent's page: listen, speak, repeat. One main button throughout.
const phone = document.getElementById("phone");
const mainButton = document.getElementById("main");
const again = document.getElementById("again");
const finishButton = document.getElementById("finish");
const myDay = document.getElementById("myday");
const more = document.getElementById("more");
const yes = document.getElementById("yes");
const no = document.getElementById("no");
const asked = document.getElementById("asked");
const photo = document.getElementById("photo");
const ring = document.getElementById("ring");
const api = `/api/sit/${phone.dataset.key}`;

const PART_SECONDS = 24;   // Sarvam's instant transcription takes clips under 30 seconds
const MAX_SECONDS = 120;   // ten holes in the dial, twelve seconds each
const player = new Audio();
let unsent = +phone.dataset.unsent;   // parts of their day kept but not sent yet
let last = null;
let story = null, telling = false, answered = 0, microphone = null, recording = null;

for (let i = 0; i < 10; i++) {
  const angle = (i * 30 - 60) * Math.PI / 180;
  const hole = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  hole.setAttribute("class", "hole");
  hole.setAttribute("cx", 200 + 150 * Math.cos(angle));
  hole.setAttribute("cy", 200 + 150 * Math.sin(angle));
  hole.setAttribute("r", 29);
  ring.append(hole);
}

function show(state) {
  phone.dataset.state = state;
  mainButton.textContent = { start:WORDS.listen, waiting:WORDS.wait, playing:WORDS.speak,
    ready:WORDS.speak, recording:WORDS.done, kept:WORDS.send, consent:WORDS.again }[state];
  yes.hidden = no.hidden = state !== "consent";
  mainButton.disabled = state === "waiting";
  again.hidden = state !== "ready";
  finishButton.hidden = state !== "ready" || !answered;
  myDay.hidden = state !== "start";
  myDay.textContent = unsent ? `${WORDS.my_day}: ${WORDS.send}` : WORDS.my_day;
  more.hidden = state !== "kept";
  if (state !== "recording") fill(0);
}
function fill(seconds) {
  [...ring.children].forEach((hole, i) => hole.classList.toggle("full", seconds > i * MAX_SECONDS / 10));
}

async function post(path, form) {
  const reply = await fetch(api + path, { method:"POST", body:form });
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw Object.assign(new Error(data.error || "error"), { status:reply.status });
  return data;
}

// Plays anything that comes first, such as a message or the asker's day, then the question itself.
function play(data, then) {
  const queue = [...(data.before || []), data.audio].filter(Boolean);
  const step = () => {
    if (!queue.length) return then();
    player.src = "data:audio/mpeg;base64," + queue.shift();
    player.onended = step;
    player.play().catch(then);
  };
  step();
}
function showPhoto(address) {
  photo.hidden = !address;
  if (address) photo.src = address;
}
function askQuestion(data) {
  story = data.story;
  last = { audio:data.audio };
  asked.textContent = data.question;
  if ("photo" in data) showPhoto(data.photo);
  show("playing");
  play(data, () => phone.dataset.state === "playing" && show("ready"));
}

// Browsers only allow sound that starts from a tap, so wake the player on the first one.
function wake() {
  player.onended = null;
  player.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  player.play().catch(() => {});
}
async function begin() {
  telling = false;
  show("waiting"); wake();
  try {
    if (phone.dataset.ask) return await askAboutVoice();
    await openMicrophone();
    const data = await post("/begin");
    if (data.done) finished(data); else askQuestion(data);
  } catch (error) { failed(error, "start"); }
}

// The family would like to use a copy of their voice. They decide, before anything else.
async function askAboutVoice() {
  const data = await post("/voice", new FormData());
  last = { audio:data.audio };
  asked.textContent = data.text;
  show("consent");
  play(last, () => {});
}
async function answerAboutVoice(answer) {
  player.pause(); show("waiting");
  const form = new FormData();
  form.append("answer", answer);
  try { await post("/voice", form); delete phone.dataset.ask; } catch (error) { return failed(error, "consent"); }
  begin();
}
yes.onclick = () => answerAboutVoice("yes");
no.onclick = () => answerAboutVoice("no");

async function openMicrophone() {
  if (!microphone || !microphone.getTracks().every(t => t.readyState === "live"))
    microphone = await navigator.mediaDevices.getUserMedia({ audio:true });
}

async function record() {
  player.pause();
  try { await openMicrophone(); } catch (error) { return failed(error, telling ? "start" : "ready"); }
  const type = ["audio/webm", "audio/mp4"].find(t => MediaRecorder.isTypeSupported(t));
  const mine = recording = { parts:[], seconds:0, stopping:false };
  const recordPart = () => {
    const recorder = mine.recorder = new MediaRecorder(microphone, { mimeType:type, audioBitsPerSecond:32000 });
    const pieces = [];
    recorder.ondataavailable = event => pieces.push(event.data);
    recorder.onstop = () => {
      mine.parts.push(new Blob(pieces, { type:recorder.mimeType }));
      if (mine.stopping) send(mine.parts); else recordPart();
    };
    recorder.start();
  };
  recordPart();
  show("recording"); fill(1);
  mine.timer = setInterval(() => {
    mine.seconds++; fill(mine.seconds + 1);
    if (mine.seconds >= MAX_SECONDS) stop();
    else if (mine.seconds % PART_SECONDS === 0) mine.recorder.stop();
  }, 1000);
}
function stop() {
  if (!recording || recording.stopping) return;
  recording.stopping = true;
  clearInterval(recording.timer);
  recording.recorder.stop();
  show("waiting");
}

async function send(parts) {
  recording = null;
  if (telling) return keepMoment(parts);
  const form = new FormData();
  form.append("story", story);
  parts.forEach(part => form.append("audio", part, "answer"));
  try { next(await post("/answer", form)); } catch (error) { failed(error, "ready"); }
}
async function finish() {
  player.pause(); show("waiting");
  const form = new FormData();
  form.append("story", story);
  try { next(await post("/finish", form)); } catch (error) { failed(error, "ready"); }
}
function next(data) {
  if (!data.done) { answered++; return askQuestion(data); }
  // The letter is written while the thank-you plays.
  post(`/letter/${data.story}`).catch(() => {});
  finished(data);
}
function finished(data) {
  story = null; answered = 0; telling = false;
  asked.textContent = data.text;
  showPhoto(null);
  microphone?.getTracks().forEach(track => track.stop());
  show("start");
  play(data, () => {});
}
// ---- Their day: say it in parts, then send it when ready ----
async function tellDay() {
  telling = true; wake();
  try { await openMicrophone(); } catch (error) { return failed(error, "start"); }
  asked.textContent = WORDS.my_day;
  record();
}
async function keepMoment(parts) {
  const form = new FormData();
  parts.forEach(part => form.append("audio", part, "day"));
  form.append("at", new Date().toLocaleTimeString("en-IN", { hour:"numeric", minute:"2-digit" }));
  try {
    const data = await post("/moment", form);
    unsent++;
    asked.textContent = data.text;
    show("kept");
    play(data, () => {});
  } catch (error) { failed(error, unsent ? "kept" : "start"); }
}
async function sendDay() {
  player.pause(); show("waiting");
  try { const data = await post("/day", new FormData()); unsent = 0; finished(data); }
  catch (error) { failed(error, "kept"); }
}

function failed(error, state) {
  if (error.status === 409 || error.status === 404) state = "start";
  // Limits and "no more questions" explain themselves; anything else is "try again".
  asked.textContent = [404, 429].includes(error.status) ? error.message : WORDS.retry;
  show(state);
}

mainButton.onclick = () => ({ start:begin, playing:record, ready:record, recording:stop, kept:sendDay, consent:() => play(last, () => {}) })[phone.dataset.state]?.();
again.onclick = () => { show("playing"); play(last, () => phone.dataset.state === "playing" && show("ready")); };
finishButton.onclick = finish;
// If something is already kept, offer to send it or add to it rather than starting to record.
myDay.onclick = () => { if (unsent) { wake(); telling = true; asked.textContent = WORDS.my_day; show("kept"); } else tellDay(); };
more.onclick = tellDay;
show("start");
