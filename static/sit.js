// The grandparent's page: listen, speak, repeat. One main button throughout.
const phone = document.getElementById("phone");
const mainButton = document.getElementById("main");
const again = document.getElementById("again");
const finishButton = document.getElementById("finish");
const myDay = document.getElementById("myday");
const more = document.getElementById("more");
const yes = document.getElementById("yes");
const no = document.getElementById("no");
const chat = document.getElementById("chat");   // only when a Voice Agent is set up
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

// Someone trying the grandparent's side themselves gets each step explained in English.
const practice = document.getElementById("practice");
function explain(text) { if (practice) practice.textContent = text; }
function guide(state) {
  if (!practice) return;
  const { elder, language } = practice.dataset;
  explain({
    start:`This is what ${elder} sees, in ${language}. Press the round button to hear the question.${chat ? ` Or press “${WORDS.chat}” to have a live chat.` : ""}`,
    waiting:"One moment…",
    playing:`${elder} hears the question. Press the round button when you're ready to answer.`,
    ready:`Press the round button and answer out loud${language === "English" ? "" : `, in ${language}`}.`,
    recording:"Listening. Press the round button when you've finished.",
    live:"It's live, so just talk. Yellow lights mean it's your turn. Press the round button to finish.",
    consent:`${elder} is being asked if the app may copy their voice. The two buttons below are yes and no.`,
    kept:"Kept. Press the round button to send it, or the button below to add more.",
  }[state] || "");
}

function show(state) {
  phone.dataset.state = state;
  guide(state);
  mainButton.textContent = { start:WORDS.listen, waiting:WORDS.wait, playing:WORDS.speak,
    ready:WORDS.speak, recording:WORDS.done, kept:WORDS.send, consent:WORDS.again, live:WORDS.finish }[state];
  if (chat) chat.hidden = state !== "start";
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

// A live conversation with Sarvam's Voice Agent: one tap, then they just talk. Each answer is kept as it is given.
let talk = null;
async function converse() {
  telling = false;
  show("waiting"); wake();
  let data;
  try {
    if (phone.dataset.ask) return await askAboutVoice();
    await openMicrophone();
    data = await post("/begin");
    if (data.done) return finished(data);
  } catch (error) { return failed(error, "start"); }
  // If the conversation can't start, the usual way of answering still works.
  if (!data.live) return askQuestion(data);
  const hello = { ...data, audio:null };
  asked.textContent = data.question;
  if ("photo" in data) showPhoto(data.photo);
  story = data.story;
  if (data.before?.length) { show("playing"); explain("A short hello comes first. Then the live chat starts."); await new Promise(done => play(hello, done)); show("waiting"); }
  const usual = () => { talk = null; askQuestion({ ...data, before:[] }); };
  try { talk = await liveTalk(data, usual); show("live"); } catch (error) { console.warn(error); talk = null; usual(); }
}
async function liveTalk(data, usual) {
  const { ConversationAgent, BrowserAudioInterface, InteractionType } = await import(LIVE);
  const sent = [];
  let said = "", heard = "", recorder = null, pieces = [], latest = null, over = false, timer = null, saved = 0;
  const type = ["audio/webm", "audio/mp4"].find(t => MediaRecorder.isTypeSupported(t));
  const record = () => {
    if (over || recorder) return;
    const mine = recorder = new MediaRecorder(microphone, { mimeType:type, audioBitsPerSecond:32000 });
    pieces = []; const own = pieces;
    mine.ondataavailable = e => own.push(e.data);
    mine.start();
  };
  const clip = () => new Promise(done => {
    const mine = recorder, own = pieces;
    recorder = null;
    if (!mine) return done(null);
    mine.onstop = () => done(new Blob(own, { type:mine.mimeType }));
    mine.stop();
  });
  // Once the agent answers, what they said is complete: keep it with the question it answers.
  const keep = () => {
    if (!heard.trim()) return;
    const question = said, words = heard.trim(), sound = recorder ? clip() : latest;
    said = heard = ""; latest = null;
    sent.push(Promise.resolve(sound).then(audio => {
      const form = new FormData();
      form.append("story", data.story); form.append("question", question); form.append("heard", words);
      if (audio?.size) form.append("audio", audio, "answer");
      return post("/live-turn", form).then(r => { if (r.ok) saved++; }, () => {});
    }));
  };
  const end = async () => {
    if (over) return;
    over = true; clearTimeout(timer);
    show("waiting");
    keep(); clearInterval(watch); if (recorder) clip();
    agent.stop().catch(() => {});
    await Promise.all(sent);
    talk = null;
    if (!saved) return usual();
    const form = new FormData();
    form.append("story", data.story);
    try { next(await post("/finish", form)); } catch (error) { failed(error, "start"); }
  };
  // The agent's sound arrives early and is padded with silence, so work out when its voice really stops.
  let quietAt = 0;
  const sound = new BrowserAudioInterface(undefined, { outputLevelCallback:({ rms }) => {
    const clock = sound.playbackContext;
    if (rms > .01) quietAt = performance.now() + Math.max(0, sound.nextPlayTime - (clock?.currentTime ?? sound.nextPlayTime)) * 1000;
  } });
  const watch = setInterval(() => {
    if (over) return;
    const speaking = performance.now() < quietAt;
    phone.dataset.turn = performance.now() < quietAt + 600 ? "speaking" : "listening";   // steady through short breaths
    if (!speaking) record(); else if (recorder) latest = clip();   // the words may arrive a moment later
  }, 150);
  const agent = new ConversationAgent({
    apiKey:"", baseUrl:`${location.origin}${api}/live/`, audioInterface:sound,
    config:{ org_id:"-", workspace_id:"-", app_id:"-", user_identifier:data.story, user_identifier_type:"custom", interaction_type:InteractionType.CALL,
      input_sample_rate:16000, output_sample_rate:22050, agent_variables:data.live.variables, initial_language_name:data.live.language, initial_bot_message:data.question },
    transcriptCallback:async message => {
      const words = (message.content || "").trim();
      if (!words) return;
      if (message.role === "user") {   // after a pause the whole answer comes again, longer
        const plain = text => text.replace(/[।॥.,!?;:…"'“”‘’\s-]+/g, " ").trim().split(" "), before = plain(heard).slice(0, -1);
        heard = before.length > 2 && plain(words).slice(0, before.length).join(" ") === before.join(" ") ? words : `${heard} ${words}`.trim();
        return;
      }
      keep();
      said = `${said} ${words}`.trim();
      asked.textContent = said;
    },
    eventCallback:async event => { if (/user_interrupt/.test(event.type)) quietAt = 0; },
    endCallback:async () => end(),
  });
  try { await agent.start(); } catch (error) { over = true; clearInterval(watch); throw error; }
  if (!await agent.waitForConnect(12)) { over = true; clearInterval(watch); agent.stop().catch(() => {}); throw new Error("The conversation didn't connect."); }
  timer = setTimeout(end, 6 * 60 * 1000);
  return { end };
}
if (chat) chat.onclick = converse;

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
  explain("Done. Go back to the house: what you said will be there in about a minute.");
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
  const noMicrophone = /NotAllowed|NotFound|NotReadable/.test(error.name);
  asked.textContent = [404, 429].includes(error.status) ? error.message : noMicrophone ? WORDS.mic : WORDS.retry;
  show(state);
  explain(noMicrophone ? "This page can't use the microphone. Allow it in the browser's address bar, then press again."
    : [404, 429].includes(error.status) ? error.message : error.status === 422 ? "No words came through clearly. Try again, a little closer to the microphone." : "That didn't work. Please try again.");
}

mainButton.onclick = () => ({ start:begin, playing:record, ready:record, recording:stop, kept:sendDay, consent:() => play(last, () => {}), live:() => talk?.end() })[phone.dataset.state]?.();
again.onclick = () => { show("playing"); play(last, () => phone.dataset.state === "playing" && show("ready")); };
finishButton.onclick = finish;
// If something is already kept, offer to send it or add to it rather than starting to record.
myDay.onclick = () => { if (unsent) { wake(); telling = true; asked.textContent = WORDS.my_day; show("kept"); } else tellDay(); };
more.onclick = tellDay;
show("start");
