// Get started: pick a thing to do, say who it is for if they are new, and land right in it.
const choose = document.getElementById("choose"), start = document.getElementById("start"), who = document.getElementById("who");
const form = document.getElementById("open-form"), send = form.querySelector(".sheet .go"), summary = document.getElementById("summary");
let thing = "", person = myHouses()[0]?.key || "";
if (BACKEND) awake();

// People already on this device, and a way to add someone.
// A house that was just deleted from its own page.
if (location.hash.startsWith("#gone/")) {
  const key = decodeURIComponent(location.hash.slice(6));
  try { localStorage.houses = JSON.stringify(myHouses().filter(h => h.key !== key)); } catch {}
  person = myHouses()[0]?.key || "";
  history.replaceState(null, "", location.pathname);
}
function drawPeople() {
  const houses = myHouses();
  who.hidden = !houses.length;
  who.querySelectorAll("label").forEach(label => label.remove());
  [...houses, { key:"", name:"Someone new" }].forEach(({ key, name }) => {
    const label = document.createElement("label"), pick = Object.assign(document.createElement("input"), { type:"radio", name:"person", value:key, checked:key === person });
    pick.onchange = () => { person = key; };
    label.append(pick, name); who.append(label);
  });
}
drawPeople();
addEventListener("pageshow", drawPeople);

function show(form) {
  choose.hidden = form; start.hidden = !form;
  (form ? document.getElementById("chosen") : choose.querySelector("h1")).focus({ preventScroll:true });
  scrollTo({ top:0, behavior:"instant" });
}
choose.addEventListener("click", event => {
  const button = event.target.closest("[data-thing]");
  if (!button) return;
  thing = button.dataset.thing;
  if (person) { location.href = houseAddress(person, thing); return; }
  document.getElementById("chosen").textContent = `${button.querySelector("b").textContent}: who is it for?`;
  history.pushState({ form:true }, "");
  show(true);
});
addEventListener("popstate", event => show(!!event.state?.form));
document.getElementById("back").onclick = () => history.back();
if (history.state?.form) history.replaceState(null, "");

// Say back, in one sentence, what the choices mean.
const chosen = name => form.elements[name].selectedOptions[0].text.replace(/^.*\((.*)\)$/, "$1");
const say = () => {
  const them = form.elements.elder.value.trim() || "They", you = form.elements.asker.value.trim();
  summary.textContent = `${them} will hear questions in ${chosen("elder_lang")} and answer by talking. ${you ? `${you}, you` : "You"} will read everything in ${chosen("asker_lang")}.`;
};
form.addEventListener("input", say); say();
form.addEventListener("submit", async event => {
  event.preventDefault();
  send.disabled = true; send.textContent = "One moment…";
  try {
    if (BACKEND && !await awake()) throw new Error("asleep");
    const ask = () => fetch(`${BACKEND}/families`, { method:"POST", body:new FormData(form), headers:{ Accept:"application/json" } });
    let reply = await ask();
    if (reply.status === 503) { await awake(); reply = await ask(); }
    if (!reply.ok) throw new Error(reply.status);
    const { key, name } = await reply.json();
    saveHouses([{ key, name }, ...myHouses()]);
    location.href = `${BACKEND}/book/${encodeURIComponent(key)}#${thing}`;
  } catch { summary.textContent = "That didn't go through. Check your internet and press Continue again."; }
  send.disabled = false; send.textContent = "Continue";
});
