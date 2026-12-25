// The front door. Links look like /open/#sit/<key>/<language> or /open/#book/<key>/<what to do>, so the key never leaves the browser.
const [side, key, language] = location.hash.slice(1).split("/");
const asked = document.getElementById("asked"), dial = document.getElementById("main"), phone = document.getElementById("phone"), ring = document.getElementById("ring");
const [wait, retry] = WAITING[language] || WAITING["en-IN"];

for (let i = 0; i < 10; i++) {
  const angle = (i * 30 - 60) * Math.PI / 180, hole = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  hole.setAttribute("class", "hole"); hole.setAttribute("r", 29);
  hole.setAttribute("cx", 200 + 150 * Math.cos(angle)); hole.setAttribute("cy", 200 + 150 * Math.sin(angle));
  ring.append(hole);
}
async function enter() {
  phone.dataset.state = "waiting"; dial.disabled = true; dial.textContent = wait;
  // One more hole lights up every six seconds: a full wake-up takes about a minute.
  const began = Date.now(), count = setInterval(() => [...ring.children].forEach((hole, i) => hole.classList.toggle("full", Date.now() - began > (i + 1) * 6000)), 500);
  const ready = await awake();
  clearInterval(count);
  if (ready) return location.replace(`${BACKEND}/${side}/${encodeURIComponent(key)}${side === "book" && /^[a-z]+$/.test(language) ? "#" + language : ""}`);
  phone.dataset.state = "start"; dial.disabled = false; dial.textContent = retry;
}
if (language in WAITING) phone.lang = language;
if (!["sit", "book"].includes(side) || !key) location.replace("/");
else { if (side === "book") asked.textContent = "Opening the house"; dial.onclick = enter; enter(); }
