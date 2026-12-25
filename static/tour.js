// A short guided tour: the page goes dark and one part at a time is lit. Offered once, and always skippable.
{
  const offer = document.getElementById("offer"), guide = document.getElementById("guide");
  const spot = document.getElementById("spot"), tip = document.getElementById("tip");
  const steps = [
    ["#house", "This is the house", `Every room starts dark. When ${elder} tells a story, the light comes on in the room it belongs to. Tap a room to see what's inside.`],
    ["#menu", "Start anything from here", `Ask for a story or a recipe, bring out an old photo or letter, or send your day. Each one opens on its own.`],
    ["#asking", "Send the link", `${elder} opens it, taps one big button and talks. The same link works for everything you ask.`],
    [".room.phone", "Then call", `You'll get a line to say and things to ask. This light goes out if a week passes without a call.`],
  ];
  if (EXAMPLE) steps.splice(2, 1);   // no link to send here
  let at = 0;

  const done = () => { try { localStorage.setItem("toured", "1"); } catch {} };
  function place() {
    if (!guide.open) return;
    const box = document.querySelector(steps[at][0]).getBoundingClientRect(), gap = 8;
    Object.assign(spot.style, { left:`${box.left - gap}px`, top:`${box.top - gap}px`, width:`${box.width + gap * 2}px`, height:`${box.height + gap * 2}px` });
    // Put the words below the lit part if they fit, otherwise above it, otherwise at the bottom of the screen.
    const height = tip.offsetHeight, below = box.bottom + gap + 14, above = box.top - gap - 14 - height;
    tip.style.top = `${below + height < innerHeight ? below : above > 0 ? above : innerHeight - height - 14}px`;
    tip.style.left = `${Math.max(14, Math.min(box.left, innerWidth - tip.offsetWidth - 14))}px`;
  }
  function step(n) {
    at = n;
    const [part, title, words] = steps[n];
    document.getElementById("tour-title").textContent = title;
    document.getElementById("tour-words").textContent = words;
    document.getElementById("tour-count").textContent = `${n + 1} of ${steps.length}`;
    document.getElementById("tour-next").textContent = n === steps.length - 1 ? "Finish" : "Next";
    const target = document.querySelector(part), tall = target.offsetHeight > innerHeight * .6;
    target.scrollIntoView({ block:tall ? "start" : "center", behavior:"instant" });
    place();
  }
  function start() {
    if (offer.open) offer.close();
    enter("");
    guide.showModal();
    step(0);
    document.getElementById("tour-next").focus();
  }
  document.getElementById("tour-next").onclick = () => at < steps.length - 1 ? step(at + 1) : guide.close();
  document.getElementById("tour-end").onclick = () => guide.close();
  document.getElementById("tour").onclick = start;
  guide.onclose = () => { done(); scrollTo({ top:0, behavior:"instant" }); };
  offer.onclose = done;
  offer.querySelector("[value=yes]").onclick = start;
  offer.querySelector("[value=no]").onclick = () => offer.close();
  addEventListener("resize", place);
  addEventListener("scroll", place, { passive:true });
  let toured = true;
  try { toured = !!localStorage.getItem("toured"); } catch {}
  // Someone who came to do one thing shouldn't be stopped at the door.
  if (!toured && !open && !EXAMPLE) shown.then(() => offer.showModal());
}
