// Shared by the home page and a family's house: the sky follows the clock, and rooms can be tapped.
{
  const hour = new Date().getHours();
  document.getElementById("sky").dataset.time = hour < 6 || hour >= 19 ? "night" : hour >= 17 ? "evening" : "day";
}
function onRoom(action) {
  document.getElementById("house").addEventListener("click", event => {
    const room = event.target.closest(".room");
    if (room) action(room.dataset.room);
  });
}
