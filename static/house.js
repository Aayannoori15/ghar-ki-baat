// Shared by the home page and a family's house: the sky follows the clock, and rooms can be tapped.
if (document.getElementById("sky")) {
  const hour = new Date().getHours();
  document.getElementById("sky").dataset.time = hour < 6 || hour >= 19 ? "night" : hour >= 17 ? "evening" : "day";
}
function onRoom(action) {
  document.getElementById("house").addEventListener("click", event => {
    const room = event.target.closest(".room");
    if (room) action(room.dataset.room);
  });
}
// Houses opened on this device, so nobody has to hunt for a link. Kept only in this browser.
function myHouses() {
  try { return JSON.parse(localStorage.getItem("houses")) || []; } catch { return []; }
}
function saveHouses(houses) {
  try { localStorage.setItem("houses", JSON.stringify(houses.slice(0, 20))); } catch {}
}
// Where a house is. Links from the always-on pages go through the door, which waits for the app to wake.
const houseAddress = (key, thing = "") => typeof BACKEND === "string" && BACKEND
  ? `/open/#book/${encodeURIComponent(key)}/${thing}` : `/book/${encodeURIComponent(key)}${thing && "#" + thing}`;
