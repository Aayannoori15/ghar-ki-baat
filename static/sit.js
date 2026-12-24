// The grandparent's page: listen, speak, repeat. One main button throughout.
const phone = document.getElementById("phone");
const mainButton = document.getElementById("main");
const again = document.getElementById("again");
const finishButton = document.getElementById("finish");
const asked = document.getElementById("asked");
const photo = document.getElementById("photo");
const ring = document.getElementById("ring");
const api = `/api/sit/${phone.dataset.key}`;

const PART_SECONDS = 24;   // Sarvam's instant transcription takes clips under 30 seconds
const MAX_SECONDS = 120;   // ten holes in the dial, twelve seconds each
const player = new Audio();
let story = null, answered = 0, microphone = null, recording = null;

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
    ready:WORDS.speak, recording:WORDS.done }[state];
  mainButton.disabled = state === "waiting";
  again.hidden = state !== "ready";
  finishButton.hidden = state !== "ready" || !answered;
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

function play(data, then) {
  if (data.audio) player.src = "data:audio/mpeg;base64," + data.audio;
  player.onended = then;
  player.currentTime = 0;
  player.play().catch(then);
}
function showPhoto(address) {
  photo.hidden = !address;
  if (address) photo.src = address;
}
function askQuestion(data) {
  story = data.story;
  asked.textContent = data.question;
  if ("photo" in data) showPhoto(data.photo);
  show("playing");
  play(data, () => phone.dataset.state === "playing" && show("ready"));
}

async function begin() {
  show("waiting");
  // Browsers only allow sound that starts from a tap, so wake the player now.
  player.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
  player.play().catch(() => {});
  try {
    await openMicrophone();
    askQuestion(await post("/begin"));
  } catch (error) { failed(error, "start"); }
}

async function openMicrophone() {
  if (!microphone || !microphone.getTracks().every(t => t.readyState === "live"))
    microphone = await navigator.mediaDevices.getUserMedia({ audio:true });
}

async function record() {
  player.pause();
  try { await openMicrophone(); } catch (error) { return failed(error, "ready"); }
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
  story = null; answered = 0;
  asked.textContent = data.text;
  showPhoto(null);
  microphone.getTracks().forEach(track => track.stop());
  show("start");
  play(data, () => {});
}
function failed(error, state) {
  if (error.status === 409 || error.status === 404) state = "start";
  // Limits and "no more questions" explain themselves; anything else is "try again".
  asked.textContent = [404, 429].includes(error.status) ? error.message : WORDS.retry;
  show(state);
}

mainButton.onclick = () => ({ start:begin, playing:record, ready:record, recording:stop })[phone.dataset.state]?.();
again.onclick = () => { show("playing"); play({}, () => phone.dataset.state === "playing" && show("ready")); };
finishButton.onclick = finish;
