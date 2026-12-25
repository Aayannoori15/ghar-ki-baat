// The home page: the wall of names, the zoom out to the house, the sample film and the form.

// ---- The wall: eleven names packed into one solid rectangle ----
const wall = document.getElementById("nameblock"), sign = document.getElementById("sign"), scene = document.getElementById("scene");
const names = [...wall.children].map(span => ({ text:span.textContent, lang:span.lang }));
const SVG = "http://www.w3.org/2000/svg";

function measure() {
  const pen = document.createElement("canvas").getContext("2d");
  pen.font = "200px 'Rozha One', Names, 'Noto Serif', serif";
  for (const name of names) {
    const ink = pen.measureText(name.text);
    Object.assign(name, { left:ink.actualBoundingBoxLeft, top:ink.actualBoundingBoxAscent,
      width:ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight, height:ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent });
  }
}
// Try every way of breaking the names into rows. In each row all the ink is equally tall and spans the full width,
// so the best way is the one whose rows already add up to nearly the full height, with rows of similar size.
function buildWall(width, height) {
  const edge = Math.min(width, height) * .028, gap = edge * .8, inner = width - edge * 2, tall = height - edge * 2;
  let best = null;
  for (let breaks = 0; breaks < 1 << (names.length - 1); breaks++) {
    const rows = [[names[0]]];
    for (let i = 1; i < names.length; i++) if (breaks >> (i - 1) & 1) rows.push([names[i]]); else rows.at(-1).push(names[i]);
    const heights = rows.map(row => (inner - gap * 2.4 * (row.length - 1)) / row.reduce((sum, n) => sum + n.width / n.height, 0));
    const stretch = (tall - gap * (rows.length - 1)) / heights.reduce((a, b) => a + b);
    const score = Math.abs(Math.log(stretch)) * 3 + Math.log(Math.max(...heights) / Math.min(...heights));
    if (stretch > 0 && (!best || score < best.score)) best = { rows, heights, stretch, score };
  }
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("aria-hidden", "true");
  let y = edge;
  best.rows.forEach((row, r) => {
    let x = edge;
    for (const name of row) {
      const size = best.heights[r] / name.height, text = document.createElementNS(SVG, "text");
      text.textContent = name.text; text.setAttribute("lang", name.lang);
      text.setAttribute("transform", `translate(${x + name.left * size} ${y + name.top * size * best.stretch}) scale(${size} ${size * best.stretch})`);
      svg.append(text);
      x += name.width * size + gap * 2.4;
    }
    y += best.heights[r] * best.stretch + gap;
  });
  wall.replaceChildren(svg);
}

// ---- The zoom: the wall fills the screen, and scrolling pulls back until it is a signboard on the roof ----
const opening = document.getElementById("opening"), stage = document.getElementById("sky"), welcome = document.getElementById("welcome");
const house = document.getElementById("house"), still = matchMedia("(prefers-reduced-motion:reduce)");
let view = null, spot = null, glow = 1;   // glow: the names start bright, then step back for the words on top

function layout() {
  const width = stage.clientWidth, height = stage.clientHeight;
  if (view && view.width === width && Math.abs(view.height - height) < 130) return zoom();   // a phone's address bar moving
  view = { width, height };
  scene.style.transform = "none";
  // Size the house so the whole of it, with its sign, fits on one screen.
  let wide = Math.min(1180, width - 28), board = 0;
  for (let i = 0; i < 18; i++) {
    house.style.width = `${wide}px`;
    const air = house.querySelector(".roof").getBoundingClientRect().height * .9;
    board = Math.min(height - house.offsetHeight - 20 + air - height * .035, wide * .52 * height / width);
    if (board >= height * .25) break;
    wide *= .93;
  }
  sign.style.height = `${board}px`; sign.style.width = `${board * width / height}px`;
  sign.style.marginBottom = `${-house.querySelector(".roof").getBoundingClientRect().height * .9}px`;
  buildWall(width, height);
  const outer = scene.getBoundingClientRect(), box = sign.getBoundingClientRect();
  spot = { x:box.left - outer.left + box.width / 2, y:box.top - outer.top + box.height / 2, scale:width / box.width };
  zoom();
}
function zoom() {
  if (!spot) return;
  const far = opening.offsetHeight - stage.offsetHeight, raw = Math.min(1, Math.max(0, -opening.getBoundingClientRect().top / (far * .86)));
  const p = still.matches ? Math.round(raw) : raw, eased = p * p * (3 - 2 * p);
  const scale = spot.scale ** (1 - eased), t = (spot.scale - scale) / (spot.scale - 1);
  const x = view.width / 2 + (spot.x - view.width / 2) * t, y = view.height / 2 + (spot.y - view.height / 2) * t;
  scene.style.transform = p === 1 ? "none" : `translate(${x - spot.x * scale}px,${y - spot.y * scale}px) scale(${scale})`;
  const words = Math.max(0, 1 - p * 3.2);
  welcome.style.opacity = words; welcome.style.visibility = words ? "visible" : "hidden";
  wall.style.setProperty("--shown", `${Math.round(Math.min(1, Math.max(glow, (p - .15) / .5)) * 100)}%`);
}
document.fonts.load("200px 'Rozha One'", "घ").then(() => Promise.all(names.map(n => document.fonts.load("200px Names", n.text)))).then(() => document.fonts.load("200px 'Rozha One'", "G")).finally(() => {
  measure(); layout(); opening.classList.add("set");
  const began = performance.now(), settle = now => { glow = still.matches ? 0 : 1 - Math.min(1, Math.max(0, (now - began - 700) / 900)); zoom(); if (glow) requestAnimationFrame(settle); };
  requestAnimationFrame(settle);
  addEventListener("scroll", () => requestAnimationFrame(zoom), { passive:true });
  addEventListener("resize", layout);
});

// ---- The sample film, playing quietly while it is on screen ----
{
  const girl = (name, action) => ({ kind:"girl", name, action });
  const shots = [
    ["school", "day", "clear", [girl("Me", "wave"), girl("Savitri", "climb")], ["mango tree", "basket"], "There was one mango tree behind our school. Savitri climbed, and I stood below."],
    ["field", "day", "clear", [girl("Me", "run")], ["birds"], "One day the watchman came back early. I ran."],
    ["village", "evening", "clear", [girl("Savitri", "sit")], ["mango tree", "birds"], "But Savitri stayed there until evening."],
    ["road", "night", "rain", [{ kind:"man", name:"Papa", action:"walk" }, girl("Savitri", "walk")], ["umbrella"], "It was raining when Papa brought her home."],
    ["kitchen", "evening", "clear", [{ kind:"woman", name:"Amma", action:"cook" }, girl("Me", "laugh"), girl("Savitri", "eat")], ["stove", "food"], "Amma gave us hot kheer, and we couldn't stop laughing."],
  ].map(([place, time, weather, people, things, caption]) => ({ place, time, weather, people, things, caption, words:caption }));
  const canvas = document.getElementById("sample"), pause = document.getElementById("sample-pause"), LONG = 5.2;
  let clock = LONG * .45, last = 0, seen = false, playing = !still.matches;
  const draw = () => { const n = Math.floor(clock / LONG) % shots.length, t = clock % LONG; Film.paint(canvas, shots[n], t, t / LONG, ["Me", "Savitri", "Papa", "Amma"]); };
  const tick = now => {
    if (!seen || !playing) { last = 0; return; }
    if (last) clock += Math.min(.1, (now - last) / 1000);
    last = now; draw(); requestAnimationFrame(tick);
  };
  const label = () => { pause.textContent = playing ? "Pause" : "Play"; };
  new IntersectionObserver(([entry]) => { const was = seen; seen = entry.isIntersecting; if (seen && !was) requestAnimationFrame(tick); }).observe(canvas);
  pause.onclick = () => { playing = !playing; label(); if (playing) requestAnimationFrame(tick); };
  label(); document.fonts.load("700 28px Mukta").finally(draw);
}

// ---- Rooms, houses on this device, and the form ----
const houseAddress = key => BACKEND ? `/open/#book/${encodeURIComponent(key)}` : `/book/${encodeURIComponent(key)}`;
if (BACKEND) {
  awake();   // so the app is up by the time the form is filled in
  const form = document.getElementById("open-form"), button = form.querySelector("button"), label = button.textContent;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    button.disabled = true; button.textContent = "Opening the house…";
    try {
      if (!await awake()) throw new Error("asleep");
      const reply = await fetch(`${BACKEND}/families`, { method:"POST", body:new FormData(form), headers:{ Accept:"application/json" } });
      if (!reply.ok) throw new Error(reply.status);
      const { key, name } = await reply.json();
      saveHouses([{ key, name }, ...myHouses()]);
      location.href = `${BACKEND}/book/${encodeURIComponent(key)}`;
    } catch {
      document.getElementById("summary").textContent = "The house didn't open. Check your internet and press the button again.";
    }
    button.disabled = false; button.textContent = label;
  });
}
const about = {
  kitchen:"Kitchen. When a dish gets explained, it becomes a recipe card with the measures as they were said.",
  wall:"Family wall. Everyone mentioned in a story gets a frame here, and you say who they are.",
  cupboard:"Cupboard. Old photos to ask about, and old letters the app can read for you.",
  courtyard:"Courtyard. Childhood, school, games and festivals live here.",
  phone:"Phone. What to ask on your next call, and a line to say in their language.",
  door:"Front door. Leaving home, first jobs and long journeys.",
};
{
  const list = document.getElementById("houses");
  myHouses().forEach(({ key, name }) => {
    const item = document.createElement("li"), link = document.createElement("a"), forget = document.createElement("button");
    link.className = "go"; link.href = houseAddress(key); link.textContent = `${name}'s house`;
    forget.className = "plain"; forget.type = "button"; forget.textContent = "Take off this device";
    forget.onclick = () => { saveHouses(myHouses().filter(h => h.key !== key)); item.remove(); };
    item.append(link, forget); list.append(item);
  });
  document.getElementById("mine").hidden = !list.children.length;
  // Someone who has been here before mostly wants to go back in.
  const [latest] = myHouses(), [open, more] = document.querySelectorAll("#ways a");
  if (latest) { open.textContent = `Go to ${latest.name}'s house`; open.href = houseAddress(latest.key); more.textContent = "Open another house"; more.href = "#start"; }
}
{
  // Say back, in one sentence, what the choices mean.
  const form = document.getElementById("open-form"), chosen = name => form.elements[name].selectedOptions[0].text.replace(/^.*\((.*)\)$/, "$1");
  const say = () => {
    const them = form.elements.elder.value.trim() || "They", you = form.elements.asker.value.trim();
    document.getElementById("summary").textContent = `${them} will hear questions in ${chosen("elder_lang")} and answer by talking. ${you ? `${you}, you` : "You"} will read the stories in ${chosen("asker_lang")}.`;
  };
  form.addEventListener("input", say); say();
}
onRoom(id => { document.querySelector(`.room.${id}`).classList.toggle("lit"); document.getElementById("guide").textContent = about[id]; });
