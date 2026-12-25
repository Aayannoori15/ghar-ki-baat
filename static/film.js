// The animator: draws a storyboard scene by scene, in time with the storyteller's own recording.
const Film = (() => {
  const W = 1280, H = 720, GROUND = 556, TITLE = 3.4, END = 5.5;
  const INK = "#1b2a72", RED = "#a5161f", YELLOW = "#ffd23f", WHITE = "#ffffff", LEAF = "#2f7d55", WOOD = "#7a4a2b";
  const SKY = { morning:"#fbd9a5", day:"#8cc6df", evening:"#f0a35e", night:"#17245f" };
  const CLOTHES = ["#c5413f", "#20807a", "#8c3b7e", "#2f5fb3", "#d9822b", "#4f7f36"];
  const SKIN = ["#9c6239", "#b97a4b", "#84502c"];
  let c;   // the drawing context in use

  // ---- Small drawing tools ----
  const box = (x, y, w, h, colour, r = 0) => { c.fillStyle = colour; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const dot = (x, y, r, colour, ry = r) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fill(); };
  const shape = (points, colour) => { c.fillStyle = colour; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
  const line = (points, colour, width = 5) => { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = c.lineJoin = "round"; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const arc = (x, y, r, from, to, colour, width = 4) => { c.strokeStyle = colour; c.lineWidth = width; c.lineCap = "round"; c.beginPath(); c.arc(x, y, r, from, to); c.stroke(); };
  const at = (x, y, draw, { scale = 1, turn = 0, flip = false } = {}) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(flip ? -scale : scale, scale); draw(); c.restore(); };
  const number = text => [...text].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) >>> 0, 7);
  const ease = v => v < 0 ? 0 : v > 1 ? 1 : v * v * (3 - 2 * v);

  // ---- Places ----
  function hills(colour) { dot(260, 640, 520, colour, 190); dot(1010, 650, 560, colour, 230); }
  function hut(x, wall, roof) {
    box(x, 380, 230, 195, wall); shape([[x - 34, 388], [x + 115, 282], [x + 264, 388]], roof);
    box(x + 88, 460, 58, 115, WOOD); box(x + 22, 430, 42, 42, INK); box(x + 168, 430, 42, 42, INK);
  }
  function room(wall, floor) {
    box(0, 0, W, H, wall); box(0, GROUND - 30, W, H, floor); box(0, GROUND - 36, W, 8, INK);
    box(935, 130, 210, 210, WHITE); box(950, 145, 180, 180, SKY[scene.time]); line([[1040, 145], [1040, 325]], WHITE, 8); line([[950, 235], [1130, 235]], WHITE, 8);
    if (scene.time === "night") dot(1085, 190, 18, "#fff6d6");
  }
  const crowdOfHouses = (y, colours) => colours.forEach((colour, i) => { const h = 150 + (i * 67) % 130; box(i * 190 - 40, y - h, 184, h + 40, colour); for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) box(i * 190 - 14 + k * 50, y - h + 28 + r * 56, 26, 34, scene.time === "night" ? YELLOW : INK); });
  const PLACES = {
    home() { room("#f6b7a6", "#dd8f7c"); [[140, 120, 100], [280, 160, 80], [400, 110, 110]].forEach(([x, y, w]) => { box(x, y, w, w * 1.2, "#8c2f2b"); box(x + 9, y + 9, w - 18, w * 1.2 - 18, "#fff3e6"); dot(x + w / 2, y + w * .5, w * .16, "#dd8f7c"); }); box(130, 440, 370, 80, INK, 12); box(100, 410, 50, 135, "#8c2f2b", 10); box(480, 410, 50, 135, "#8c2f2b", 10); },
    kitchen() { room("#ffd76a", "#e8a13a"); box(80, 170, 380, 10, INK); [0, 1, 2, 3, 4].forEach(i => { box(100 + i * 72, 112 + (i % 2) * 14, 50, 58 - (i % 2) * 14, WHITE); box(100 + i * 72, 126, 50, 8, INK); }); box(60, 400, 600, 18, INK); [0, 1, 2].forEach(i => { box(75 + i * 195, 425, 180, 118, "#e8a13a"); line([[95 + i * 195, 440], [235 + i * 195, 440], [235 + i * 195, 530], [95 + i * 195, 530], [95 + i * 195, 440]], INK, 5); }); },
    courtyard() { box(0, 190, W, 390, "#e9d3a4"); box(0, 175, W, 24, RED); [120, 420, 860, 1120].forEach(x => { box(x, 260, 110, 180, "#20807a"); line([[x + 55, 260], [x + 55, 440]], INK, 5); }); box(0, 545, W, 200, "#d9a86a"); for (let i = 0; i < 9; i++) line([[i * 160 + 30, 545], [i * 190 - 80, H]], "#c08f52", 4); box(610, 440, 90, 110, "#c5413f"); box(596, 430, 118, 18, "#8c2f2b"); [-26, 0, 26].forEach(k => dot(655 + k, 402 - Math.abs(k) * .3, 24, LEAF, 34)); },
    village() { hills("#7fb58a"); hut(90, "#e8c48f", "#a5673a"); hut(900, "#d9a86a", "#8c5530"); ground("#cfa56b"); },
    school() { hills("#a9cf9b"); box(330, 270, 620, 310, "#ffe08a"); box(310, 245, 660, 34, RED); [380, 520, 710, 850].forEach(x => box(x, 340, 66, 90, INK)); box(610, 400, 80, 180, WOOD); box(520, 205, 240, 52, WHITE); [0, 1, 2].forEach(i => line([[545, 218 + i * 13], [735, 218 + i * 13]], INK, 4)); line([[1070, 580], [1070, 180]], INK, 8); shape([[1074, 185], [1180, 210 + Math.sin(clock * 3) * 8], [1074, 240]], "#d9822b"); ground("#d9b27a"); },
    field() { hills("#8fbf74"); ground("#6fa04f"); for (let i = 0; i < 40; i++) { const x = i * 34 - 10, sway = Math.sin(clock * 1.6 + i) * 5; line([[x, 600], [x + sway, 520 + (i % 3) * 12]], "#d9b23a", 6); dot(x + sway, 515 + (i % 3) * 12, 6, "#f0cf5a", 13); } },
    market() { crowdOfHouses(420, ["#dfa58a", "#e8c48f", "#a9c7b8", "#e3b9c6", "#d9c08a", "#b8b6d8", "#e0a98e"]); ground("#c9a075"); [60, 480, 900].forEach((x, n) => { box(x, 440, 300, 130, WOOD); for (let i = 0; i < 6; i++) shape([[x - 20 + i * 57, 330], [x + 37 + i * 57, 330], [x + 37 + i * 57, 385], [x - 20 + i * 57, 385]], i % 2 ? WHITE : CLOTHES[n]); line([[x, 330], [x, 570]], INK, 6); line([[x + 300, 330], [x + 300, 570]], INK, 6); for (let i = 0; i < 7; i++) dot(x + 30 + i * 40, 430, 19, ["#d9822b", "#c5413f", "#6fa04f"][(i + n) % 3]); }); },
    river() { hills("#7fb58a"); box(0, 470, W, 300, "#4f9cc0"); for (let i = 0; i < 16; i++) { const x = (i * 173 + clock * 24) % (W + 160) - 80, y = 495 + (i % 5) * 26; line([[x, y], [x + 60, y]], "#a8d8ea", 5); } box(0, 605, W, 200, "#d9b27a"); },
    road() { hills("#9cc48c"); ground("#b98e5c"); shape([[0, 720], [0, 600], [W, 560], [W, 720]], "#6b6f7e"); for (let i = 0; i < 8; i++) shape([[i * 170 - (clock * 40) % 170, 664], [i * 170 + 80 - (clock * 40) % 170, 661], [i * 170 + 80 - (clock * 40) % 170, 670], [i * 170 - (clock * 40) % 170, 673]], WHITE); },
    station() { box(0, 180, W, 400, "#e8d9b8"); box(0, 160, W, 36, RED); [150, 500, 850, 1200].forEach(x => { box(x, 196, 22, 384, INK); shape([[x - 60, 196], [x + 82, 196], [x + 22, 260], [x, 260]], INK); }); box(560, 250, 210, 66, YELLOW, 6); line([[590, 275], [740, 275]], INK, 6); line([[610, 296], [720, 296]], INK, 6); box(0, 545, W, 200, "#bda98a"); box(0, 545, W, 10, YELLOW); },
    temple() { hills("#a9cf9b"); box(450, 380, 380, 200, "#f3dcc0"); shape([[480, 380], [560, 180], [640, 110], [720, 180], [800, 380]], "#e8a86a"); [0, 1, 2].forEach(i => line([[505 + i * 22, 330 - i * 60], [775 - i * 22, 330 - i * 60]], "#c5413f", 8)); line([[640, 110], [640, 60]], INK, 6); shape([[643, 62], [710 + Math.sin(clock * 3) * 6, 76], [643, 92]], "#c5413f"); box(595, 440, 90, 140, INK); ground("#d9b27a"); },
    city() { crowdOfHouses(560, ["#6f8fb5", "#8aa7c4", "#5f7fa5", "#90a9c9", "#7694b8", "#86a0c0", "#6b8ab0"]); ground("#7d8393"); },
    wedding() { box(0, 0, W, H, scene.time === "night" ? "#3b1d4e" : "#f3c4d4"); for (let i = 0; i < 11; i++) { const x = i * 130 - 10; c.strokeStyle = YELLOW; c.lineWidth = 6; c.beginPath(); c.moveTo(x, 90); c.quadraticCurveTo(x + 65, 170, x + 130, 90); c.stroke(); for (let k = 0; k < 5; k++) dot(x + 13 + k * 26, 90 + Math.sin((k + .5) / 5 * Math.PI) * 40, 9, k % 2 ? "#f08a24" : YELLOW); } box(400, 200, 24, 380, RED); box(856, 200, 24, 380, RED); shape([[370, 210], [640, 110], [910, 210]], "#c5413f"); ground("#b5563f"); },
    garden() { hills("#8fc27c"); ground("#79ad5c"); for (let i = 0; i < 22; i++) { const x = i * 61 + 14, sway = Math.sin(clock * 2 + i) * 4; line([[x, 608], [x + sway, 572]], LEAF, 5); dot(x + sway, 566, 11, CLOTHES[i % 6]); dot(x + sway, 566, 4, YELLOW); } },
  };
  function ground(colour) { box(0, GROUND - 14, W, H, colour); }

  // ---- People. Drawn from the feet up, facing right, about 240 tall ----
  const OLD = { grandmother:1, grandfather:1 }, SMALL = { girl:.72, boy:.72 };
  function person({ kind, name, action }, x, y, t) {
    const seed = cast.includes(name) ? cast.indexOf(name) : number(name || kind), skin = SKIN[seed % 3], cloth = CLOTHES[seed % 6], other = CLOTHES[(seed + 2) % 6];
    const hair = OLD[kind] ? "#e9e6e1" : "#241a1c", woman = kind === "girl" || kind === "woman" || kind === "grandmother";
    const moving = action === "walk" || action === "run", speed = action === "run" ? 11 : 6.5;
    const step = moving ? Math.sin(t * speed) : 0, sitting = action === "sit" || action === "eat" || action === "read" || action === "cook";
    const bob = moving ? Math.abs(Math.cos(t * speed)) * 7 : action === "laugh" ? Math.abs(Math.sin(t * 7)) * 7 : action === "dance" ? Math.abs(Math.sin(t * 5)) * 14 : Math.sin(t * 1.8) * 2;
    at(x, y - bob, () => {
      const drop = sitting ? 74 : 0, hip = -92 + drop;
      c.globalAlpha = .18; dot(0, bob, 58, "#000", 9); c.globalAlpha = 1;
      // legs
      if (sitting) { dot(0, -12, 62, kind === "boy" ? skin : cloth, 18); }
      else {
        const spread = action === "climb" ? Math.sin(t * 5) * 14 : step * 30;
        for (const side of [-1, 1]) {
          const foot = side * 13 + side * spread;
          line([[side * 12, hip], [foot, -6]], kind === "man" ? WHITE : kind === "grandfather" ? "#f7f2e6" : skin, kind === "boy" || kind === "girl" ? 15 : 20);
          dot(foot + 6, -4, 13, "#3a2a22", 6);
        }
      }
      // clothes
      if (kind === "girl") { shape([[-24, -174 + drop], [24, -174 + drop], [46, Math.min(-58 + drop, -14)], [-46, Math.min(-58 + drop, -14)]], cloth); box(-26, -112 + drop, 52, 9, YELLOW); }
      else if (kind === "boy") { box(-28, -176 + drop, 56, 74, cloth, 12); if (!sitting) box(-28, -106, 56, 40, INK, 6); }
      else if (woman) {
        const sari = kind === "grandmother" ? "#f7f2e6" : cloth, border = kind === "grandmother" ? RED : YELLOW;
        box(-27, -178 + drop, 54, 60, other, 12);
        if (!sitting) { shape([[-28, -112], [28, -112], [44, -8], [-44, -8]], sari); line([[-43, -14], [43, -14]], border, 8); }
        shape([[-30, -122 + drop], [22, -182 + drop], [36, -176 + drop], [30, -100 + drop], [-30, -98 + drop]], sari); line([[-30, -100 + drop], [31, -101 + drop]], border, 6);
      } else { box(-32, -180 + drop, 64, sitting ? 104 : 126, kind === "grandfather" ? "#f3e6c8" : cloth, 12); line([[0, -178 + drop], [0, -130 + drop]], WHITE, 4); }
      // arms
      const swing = step * 26, shoulder = -164 + drop;
      const arm = (side, elbow, hand) => { line([[side * 26, shoulder], elbow, hand], woman && kind !== "girl" ? other : kind === "girl" ? skin : cloth, 14); line([[(elbow[0] + hand[0]) / 2, (elbow[1] + hand[1]) / 2], hand], skin, 13); dot(...hand, 9, skin); };
      const rest = side => arm(side, [side * 40, shoulder + 38], [side * 36 + swing * -side, shoulder + 78]);
      if (action === "wave") { rest(-1); arm(1, [54, shoulder - 14], [62 + Math.sin(t * 8) * 18, shoulder - 66]); }
      else if (action === "climb") for (const side of [-1, 1]) arm(side, [side * 36, shoulder - 34], [side * 22, shoulder - 80 + Math.sin(t * 5 + side) * 14]);
      else if (action === "dance") for (const side of [-1, 1]) arm(side, [side * 58, shoulder - 20 + Math.sin(t * 5) * side * 16], [side * 66, shoulder - 70 + Math.sin(t * 5) * side * 20]);
      else if (action === "cook") { rest(-1); arm(1, [52, shoulder + 34], [78 + Math.cos(t * 4) * 12, shoulder + 50 + Math.sin(t * 4) * 5]); }
      else if (action === "eat") { rest(-1); const up = (Math.sin(t * 2.4) + 1) / 2; arm(1, [48, shoulder + 34], [40 - up * 18, shoulder + 58 - up * 72]); }
      else if (action === "read") { for (const side of [-1, 1]) arm(side, [side * 40, shoulder + 34], [side * 20 + 8, shoulder + 50]); shape([[-24, shoulder + 34], [8, shoulder + 42], [40, shoulder + 34], [40, shoulder + 64], [8, shoulder + 72], [-24, shoulder + 64]], WHITE); line([[8, shoulder + 42], [8, shoulder + 72]], INK, 3); }
      else if (action === "carry") { for (const side of [-1, 1]) arm(side, [side * 40, shoulder + 30], [side * 30 + 6, shoulder + 52]); box(-32, shoulder + 22, 76, 42, "#c08f52", 8); }
      else if (action === "sad") { rest(-1); arm(1, [42, shoulder + 26], [16, shoulder - 14]); }
      else { rest(-1); rest(1); }
      // head
      at(0, -206 + drop, () => {
        if (kind === "girl") for (const side of [-1, 1]) { line([[side * 24, 0], [side * 34, 34 + Math.sin(t * 3) * 3]], hair, 11); dot(side * 34, 40, 7, RED); }
        if (kind === "woman") line([[-14, -8], [-26, 60]], hair, 16);
        if (kind === "grandmother") dot(-28, 2, 15, hair);
        dot(0, 0, 30, skin); c.fillStyle = hair; c.beginPath(); c.arc(0, -4, 31, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(12, -20, -30, -4); c.fill();
        const low = action === "sad" || action === "read";
        if (low || action === "laugh" || Math.sin(t * 1.3 + seed) > .985) for (const e of [-3, 17]) arc(e, 3, 5, .2, Math.PI - .2, INK, 3); else for (const e of [-3, 17]) dot(e, 2, 3.6, INK);
        if (kind === "woman" || kind === "grandmother") dot(8, -11, 3.4, RED);
        if (OLD[kind]) for (const e of [-3, 17]) arc(e, 2, 9, 0, 7, INK, 2);
        if (kind === "grandfather") line([[-2, 13], [8, 10], [18, 13]], hair, 6);
        if (action === "sad") arc(8, 22, 7, Math.PI * 1.15, Math.PI * 1.85, INK, 3); else arc(8, 11, action === "laugh" || action === "dance" ? 10 : 7, .25, Math.PI - .25, INK, 3);
      }, { turn:action === "sad" ? .22 : action === "read" ? .16 : action === "laugh" ? Math.sin(t * 7) * .06 : 0 });
    }, { scale:SMALL[kind] || 1, flip:person.flip });
  }

  // ---- Things. Big ones stand behind the people, small ones in front ----
  function tree(fruit) {
    const sway = Math.sin(clock * .9) * 6;
    shape([[-24, 0], [24, 0], [15, -210], [-15, -210]], WOOD); line([[0, -170], [-70, -240]], WOOD, 16); line([[0, -180], [74, -250]], WOOD, 16);
    [[-90, -275, 78], [0, -330, 100], [92, -280, 80], [0, -250, 88]].forEach(([x, y, r], i) => dot(x + sway * (1 + i % 2), y, r, i % 2 ? "#3d9166" : LEAF));
    if (fruit) [[-110, -240], [-52, -215], [24, -208], [88, -232], [40, -330], [-40, -300]].forEach(([x, y]) => dot(x + sway, y + 12, 10, "#f2a93b", 14));
  }
  function animal(body, spots, horns) {
    const nod = Math.sin(clock * 1.4) * 5;
    for (const x of [-62, -36, 36, 62]) line([[x, -50], [x, 0]], body, 14);
    box(-84, -112, 168, 74, body, 32); if (spots) { dot(-30, -84, 20, spots, 14); dot(34, -92, 15, spots, 11); }
    line([[-82, -96], [-102, -50 + Math.sin(clock * 3) * 8]], body, 7);
    at(92, -118 + nod, () => { box(-22, -26, 60, 44, body, 18); dot(18, -8, 4, INK); dot(-14, -26, 11, body, 7); if (horns) { arc(-2, -36, 14, Math.PI * .9, Math.PI * 1.7, "#5a4632", 5); } });
  }
  const wheel = (x, y, r) => { arc(x, y, r, 0, 7, INK, 7); for (let i = 0; i < 4; i++) { const a = clock * 3 + i * Math.PI / 4; line([[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], INK, 2); } };
  const BIG = {
    tree:() => tree(false), "mango tree":() => tree(true),
    bicycle() { wheel(-62, -40, 40); wheel(62, -40, 40); line([[-62, -40], [-18, -104], [40, -104], [0, -40], [-62, -40]], RED, 7); line([[-18, -104], [0, -40]], RED, 7); line([[62, -40], [36, -124], [58, -130]], RED, 7); line([[-34, -114], [-4, -114]], INK, 9); },
    bus() { box(-190, -190, 380, 158, "#c5413f", 20); box(-190, -94, 380, 14, YELLOW); for (let i = 0; i < 5; i++) box(-170 + i * 66, -170, 52, 56, "#cdeaf5", 6); wheel(-110, -28, 30); wheel(112, -28, 30); },
    train() { for (let i = 0; i < 3; i++) { box(-400 + i * 262, -200, 250, 160, i === 2 ? RED : INK, 12); for (let k = 0; k < 3; k++) box(-380 + i * 262 + k * 76, -176, 56, 54, "#ffe5a3", 6); wheel(-350 + i * 262, -26, 24); wheel(-210 + i * 262, -26, 24); } },
    boat() { at(0, Math.sin(clock * 1.5) * 6, () => { shape([[-120, -40], [120, -40], [84, 10], [-84, 10]], WOOD); line([[0, -40], [0, -190]], WOOD, 9); shape([[8, -184], [96, -62], [8, -62]], WHITE); }); },
    cow:() => animal("#f6efe2", "#8a5a3b", true), goat:() => at(0, 0, () => animal("#c9b08c", null, true), { scale:.62 }),
    dog() { at(0, 0, () => animal("#b8783f", null, false), { scale:.5 }); },
    swing() { line([[-90, 0], [-70, -270], [70, -270], [90, 0]], WOOD, 14); at(0, -268, () => { line([[-34, 0], [-34, 190]], INK, 4); line([[34, 0], [34, 190]], INK, 4); box(-48, 186, 96, 13, RED, 4); }, { turn:Math.sin(clock * 1.8) * .22 }); },
    stove() { box(-70, -54, 140, 54, "#a5673a", 8); [-30, 0, 30].forEach((x, i) => shape([[x - 14, -52], [x, -86 - Math.abs(Math.sin(clock * 7 + i)) * 18], [x + 14, -52]], i % 2 ? YELLOW : "#f08a24")); box(-46, -140, 92, 58, "#5d6b7a", 14); box(-56, -146, 112, 11, INK, 5); steam(0, -156); },
    chair() { line([[-34, 0], [-34, -150]], WOOD, 11); line([[34, 0], [34, -72]], WOOD, 11); box(-40, -80, 80, 13, WOOD, 4); [-140, -118, -98].forEach(y => line([[-34, y], [-34, y]], WOOD, 12)); line([[-34, -146], [20, -146]], WOOD, 9); line([[20, -146], [20, -80]], WOOD, 9); },
  };
  function steam(x, y) { c.globalAlpha = .75; for (const k of [-16, 8]) { c.strokeStyle = WHITE; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); const up = (clock * 18) % 16; c.moveTo(x + k, y - up); c.bezierCurveTo(x + k - 16, y - 20 - up, x + k + 16, y - 34 - up, x + k, y - 54 - up); c.stroke(); } c.globalAlpha = 1; }
  const SMALLER = {
    lamp() { dot(0, -48, 60 + Math.sin(clock * 6) * 5, "rgba(255,210,63,.28)"); shape([[-38, -26], [38, -26], [22, 0], [-22, 0]], "#c0562f"); dot(0, -44, 8 + Math.sin(clock * 9), "#f08a24", 17); dot(0, -40, 4, "#fff3c4", 9); },
    pot() { dot(0, -36, 46, "#b5563f", 38); box(-24, -86, 48, 18, "#b5563f", 6); line([[-40, -42], [40, -42]], YELLOW, 5); },
    book() { shape([[-52, -34], [0, -22], [52, -34], [52, 0], [0, 12], [-52, 0]], RED); shape([[-46, -42], [0, -30], [46, -42], [46, -8], [0, 4], [-46, -8]], WHITE); },
    letter() { box(-50, -66, 100, 66, "#b4d3e2", 4); line([[-50, -64], [0, -28], [50, -64]], INK, 4); },
    radio() { box(-60, -76, 120, 76, WOOD, 10); dot(-24, -38, 24, "#e8c48f"); box(12, -58, 36, 16, YELLOW); dot(30, -22, 8, INK); line([[44, -76], [72, -140]], INK, 4); for (const r of [16, 28]) arc(80, -146, r + (clock * 12) % 12, -.8, .5, INK, 3); },
    basket() { shape([[-58, -46], [58, -46], [42, 0], [-42, 0]], "#a5673a"); [-36, -12, 12, 36, -22, 22].forEach((x, i) => dot(x, -52 - (i > 3 ? 18 : 0), 15, i % 2 ? "#f2a93b" : "#e8892b")); },
    flowers() { [-24, 0, 24].forEach((x, i) => { line([[0, 0], [x, -56]], LEAF, 5); dot(x, -62, 15, ["#c5413f", YELLOW, "#d97ba2"][i]); dot(x, -62, 5, WHITE); }); },
    ball() { const up = Math.abs(Math.sin(clock * 3.2)) * 90; at(0, -22 - up, () => { dot(0, 0, 22, RED); arc(0, 0, 22, -.6, .6, WHITE, 4); }, { turn:clock * 2 }); },
    suitcase() { box(-54, -78, 108, 78, "#8c5530", 8); line([[-18, -78], [-18, -94], [18, -94], [18, -78]], INK, 6); box(-36, -78, 9, 78, YELLOW); box(27, -78, 9, 78, YELLOW); },
    phone() { shape([[-46, 0], [-30, -52], [30, -52], [46, 0]], RED); dot(0, -24, 17, WHITE); dot(0, -24, 6, RED); at(0, -60, () => box(-52, -12, 104, 20, RED, 10), { turn:Math.sin(clock * 30) * (Math.sin(clock * 2) > 0 ? .05 : 0) }); },
    photo() { box(-42, -104, 84, 104, "#8c2f2b"); box(-33, -95, 66, 86, "#fff3e6"); dot(0, -62, 13, "#b97a4b"); shape([[-24, -10], [0, -46], [24, -10]], INK); },
    sweets() { dot(0, -8, 60, "#d9dde4", 14); [[-26, -22], [0, -22], [26, -22], [-13, -42], [13, -42]].forEach(([x, y]) => dot(x, y, 14, "#f2a93b")); },
    umbrella() { line([[0, -4], [0, -130]], INK, 6); c.fillStyle = INK; c.beginPath(); c.arc(0, -120, 72, Math.PI, 0); c.fill(); arc(9, -6, 9, 0, Math.PI, INK, 6); },
    drum() { box(-52, -56, 104, 52, "#c5413f", 22); dot(-52, -30, 12, "#f3e6c8", 26); dot(52, -30, 12, "#f3e6c8", 26); line([[-40, -52], [-14, -8], [12, -52], [38, -8]], YELLOW, 4); },
    food() { dot(0, -10, 62, "#d9dde4", 16); dot(-22, -18, 20, WHITE, 11); dot(14, -20, 15, "#e8892b", 9); dot(38, -15, 11, LEAF, 7); steam(0, -34); },
    money() { [0, 1, 2].forEach(i => box(-44 + i * 6, -34 - i * 9, 82, 38, i % 2 ? "#a9c7b8" : "#8fb59f", 4)); dot(4, -33, 11, WHITE); },
  };
  const SKYBORNE = {
    birds() { for (let i = 0; i < 5; i++) { const x = (clock * 70 + i * 90) % (W + 200) - 100, y = 130 + (i % 3) * 34, flap = Math.sin(clock * 9 + i) * 12; line([[x - 20, y - flap], [x, y], [x + 20, y - flap]], INK, 5); } },
    kite() { const x = 900 + Math.sin(clock * .8) * 90, y = 170 + Math.cos(clock * 1.1) * 36; line([[x, y + 40], [x - 130, 330], [640, 470]], INK, 2); shape([[x, y - 52], [x + 42, y], [x, y + 52], [x - 42, y]], RED); line([[x - 42, y], [x + 42, y]], YELLOW, 5); line([[x, y + 52], [x + 12, y + 80], [x - 8, y + 104]], YELLOW, 5); },
  };

  // ---- One scene ----
  let scene, clock = 0, cast = [];   // cast: names in order of appearance, so each person keeps their own colours
  function paint(next, t, progress) {
    scene = next; clock = t;
    c.save();
    // a slow push in, so nothing is ever quite still
    const zoom = 1 + ease(progress) * .06, side = number(scene.words) % 2 ? 1 : -1;
    c.translate(W / 2 - side * progress * 14, H / 2); c.scale(zoom, zoom); c.translate(-W / 2, -H / 2);
    box(-60, -60, W + 120, H + 120, scene.weather === "rain" && scene.time !== "night" ? "#8fa3b8" : SKY[scene.time]);
    const indoors = scene.place === "home" || scene.place === "kitchen";
    if (scene.time === "night") { for (let i = 0; i < 46; i++) { c.globalAlpha = .5 + Math.sin(t * 2 + i) * .4; dot((i * 277) % W, (i * 131) % 330, 2.4, WHITE); } c.globalAlpha = 1; }
    else if (scene.weather === "clear") dot(scene.time === "day" ? 1080 : 1060, scene.time === "day" ? 110 : 330, 56, scene.time === "evening" ? "#c5413f" : YELLOW);
    if (scene.weather === "rain" || scene.time === "day") for (let i = 0; i < 3; i++) { const x = (i * 480 + t * 12) % (W + 300) - 150, colour = scene.weather === "rain" ? "#7d8ba3" : WHITE; dot(x, 120 + i * 34, 66, colour, 26); dot(x + 46, 108 + i * 34, 46, colour, 30); }
    PLACES[scene.place]();
    if (scene.time === "night") { c.globalAlpha = indoors ? .28 : .46; box(-60, -60, W + 120, H + 120, "#101a4a"); c.globalAlpha = 1; if (!indoors && scene.weather === "clear") dot(1080, 84, 42, "#fff6d6"); }

    scene.things.filter(thing => SKYBORNE[thing] && !indoors).forEach(thing => SKYBORNE[thing]());
    const big = scene.things.filter(thing => BIG[thing]), small = scene.things.filter(thing => SMALLER[thing]);
    const spots = big.length > 1 ? [230, 1040, 640] : [scene.people.length > 1 ? 960 : 900];
    const travels = { bus:1, train:1, boat:1, bicycle:1 }, placed = {};
    big.slice(0, 3).forEach((thing, i) => {
      const x = travels[thing] ? spots[i] - 260 + progress * 420 : spots[i];
      placed[thing] = x;
      at(x, thing === "boat" ? 560 : GROUND, BIG[thing], { scale:thing.includes("tree") ? 1.25 : 1.05 });
    });
    const trunk = placed["mango tree"] ?? placed.tree;
    const count = scene.people.length, gap = 230, first = (big.length === 1 ? 470 : 640) - (count - 1) * gap / 2;
    scene.people.forEach((who, i) => {
      let x = first + i * gap, y = GROUND + 26 + (i % 2) * 12;
      if (who.action === "climb" && trunk !== undefined) { x = trunk - 40; y = GROUND + 10 - ease(progress * 1.5) * 215; }
      if (who.action === "walk") x += (progress - .5) * 200;
      if (who.action === "run") x += (progress - .5) * 420;
      person.flip = i > 0 && i === count - 1 && who.action !== "walk" && who.action !== "run" && who.action !== "climb";
      person(who, x, y, t + i * .7);
    });
    small.slice(0, 4).forEach((thing, i) => at([300, 990, 760, 150][i], 606, SMALLER[thing]));
    if (scene.weather === "rain" && !indoors) for (let i = 0; i < 90; i++) { const x = (i * 97 + t * 160) % (W + 60) - 30, y = (i * 53 + t * 900) % (H + 40) - 20; line([[x, y], [x - 7, y + 26]], "rgba(225,240,250,.75)", 3); }
    c.restore();
  }

  // ---- Words on screen ----
  function wrap(text, width, most) {
    const lines = [""];
    for (const word of text.split(/\s+/)) { const longer = `${lines.at(-1)} ${word}`.trim(); if (c.measureText(longer).width > width && lines.at(-1)) lines.push(word); else lines[lines.length - 1] = longer; }
    if (lines.length > most) { lines.length = most; lines[most - 1] = lines[most - 1].replace(/\s*\S*$/, "…"); }
    return lines;
  }
  function caption(text) {
    c.font = "700 28px Mukta, 'Noto Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
    const lines = wrap(text, 1120, 3), height = lines.length * 36 + 18;
    const width = Math.max(...lines.map(l => c.measureText(l).width)) + 56;
    box(W / 2 - width / 2, H - height - 12, width, height, "rgba(16,24,74,.9)", 6);
    c.fillStyle = WHITE; lines.forEach((l, i) => c.fillText(l, W / 2, H - height - 12 + 27 + i * 36));
  }
  function card(small, large, note, t) {
    box(0, 0, W, H, RED);
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = WHITE;
    at(W / 2, 178, () => { dot(0, 0, 84, WHITE); for (let i = 0; i < 10; i++) { const a = (i * 30 - 60) * Math.PI / 180; dot(Math.cos(a) * 62, Math.sin(a) * 62, 12, t * 5 > i ? YELLOW : "#7c0d15"); } dot(0, 0, 34, RED); });
    c.fillStyle = WHITE; c.font = "400 34px Mukta, 'Noto Sans', sans-serif"; c.fillText(small, W / 2, 316);
    c.font = "400 58px 'Rozha One', 'Noto Serif', serif";
    const lines = wrap(large, 1060, 3); lines.forEach((l, i) => c.fillText(l, W / 2, 392 + i * 68));
    c.font = "400 32px Mukta, 'Noto Sans', sans-serif"; if (note) c.fillText(note, W / 2, 392 + lines.length * 68 + 26);
  }

  // ---- Playing ----
  // turns: [{ clips:[address] }] in order. scenes: from the director. words: { title, by, endSmall, endLarge, endNote }
  function player(canvas, scenes, turns, words, onState) {
    const sound = new (window.AudioContext || window.webkitAudioContext)(), out = sound.createMediaStreamDestination();
    canvas.width = W; canvas.height = H;
    let timeline = [], total = 0, buffers = [], started = null, frame = 0, sources = [], recorder = null;

    cast = [...new Set(scenes.flatMap(s => s.people.map(p => p.name)).filter(Boolean))];

    async function prepare() {
      await document.fonts.load("400 58px 'Rozha One'", words.title); await document.fonts.load("700 28px Mukta");
      const starts = [], lengths = [];
      let from = TITLE;
      const load = async address => {
        const reply = await fetch(address);
        if (!reply.ok) throw new Error("A recording couldn't be loaded.");
        return sound.decodeAudioData(await reply.arrayBuffer());
      };
      const heard = await Promise.all(turns.map(turn => Promise.all(turn.clips.map(load))));
      for (const clips of heard) {
        starts.push(from); let length = 0;
        for (const buffer of clips) {
          buffers.push({ buffer, at:from + length }); length += buffer.duration;
        }
        lengths.push(length || 4); from += (length || 4) + .5;
      }
      timeline = scenes.map(s => ({ scene:s, from:starts[s.turn] + s.start * lengths[s.turn], to:starts[s.turn] + s.end * lengths[s.turn] }));
      timeline.forEach((part, i) => { part.to = timeline[i + 1]?.from ?? from; });
      total = from + END;
      draw(0);
    }
    function draw(t) {
      c = canvas.getContext("2d");
      const body = timeline.findIndex(part => t >= part.from && t < part.to);
      if (t < TITLE && t < (timeline[0]?.from ?? TITLE)) card(words.by, words.title, "", t);
      else if (body < 0) card(words.endSmall, words.endLarge, words.endNote, t - (total - END));
      else {
        const { scene:s, from, to } = timeline[body];
        paint(s, t, (t - from) / (to - from)); caption(s.caption);
      }
      // a soft blink between scenes
      const edges = [...timeline.map(part => part.from), total - END], near = Math.min(...edges.map(e => Math.abs(t - e)));
      if (near < .22) { c.globalAlpha = 1 - near / .22; box(0, 0, W, H, INK); c.globalAlpha = 1; }
    }
    function tick() {
      const t = sound.currentTime - started;
      if (t >= total) return stop(true);
      draw(t); onState("playing", t, total);
      frame = requestAnimationFrame(tick);
    }
    async function play() {
      if (started !== null) { await sound.resume(); tick(); return; }
      await sound.resume();
      started = sound.currentTime + .1;
      sources = buffers.map(({ buffer, at:when }) => { const s = sound.createBufferSource(); s.buffer = buffer; s.connect(out); if (!recorder?.silent) s.connect(sound.destination); s.start(started + when); return s; });
      tick();
    }
    async function pause() { cancelAnimationFrame(frame); await sound.suspend(); onState("paused"); }
    function stop(finished) {
      cancelAnimationFrame(frame); sources.forEach(s => { try { s.stop(); } catch {} }); sources = []; started = null;
      if (recorder) { const r = recorder; recorder = null; if (r.state !== "inactive") r.stop(); }
      if (total) draw(finished ? total - .01 : 0);
      onState("stopped");
    }
    // Saving plays the film once while recording the picture and her voice together.
    async function save() {
      stop();
      const type = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t));
      if (!type || !canvas.captureStream) throw new Error("This browser can't save films. Try Chrome on a computer.");
      const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...out.stream.getAudioTracks()]), pieces = [];
      const mine = recorder = new MediaRecorder(stream, { mimeType:type, videoBitsPerSecond:4000000 });
      let whole = false;
      mine.ondataavailable = e => e.data.size && pieces.push(e.data);
      const done = new Promise(resolve => { mine.onstop = resolve; });
      mine.start(1000);
      const ended = onState; onState = (state, t, all) => { if (state === "playing" && t > all - .3) whole = true; ended(state, t, all); };
      await play(); await done; onState = ended;
      if (!whole) return null;
      return new File([new Blob(pieces, { type })], `${words.file}.${type.includes("mp4") ? "mp4" : "webm"}`, { type:type.split(";")[0] });
    }
    return { prepare, play, pause, stop, save, draw, close:() => { stop(); sound.close(); }, get total() { return total; }, get running() { return started !== null; } };
  }
  return { player, paint:(canvas, s, t, p, names) => { cast = names || s.people.map(q => q.name); c = canvas.getContext("2d"); paint(s, t, p); caption(s.caption); }, PLACES:Object.keys(PLACES), THINGS:[...Object.keys(BIG), ...Object.keys(SMALLER), ...Object.keys(SKYBORNE)] };
})();
