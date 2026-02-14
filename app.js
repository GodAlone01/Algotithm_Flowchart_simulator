// APP VERSION: Mall/School (no OUTPUT) + Road labels — 2026-02-13

// -------------------- Setup --------------------
const flow = document.getElementById("flow");
const world = document.getElementById("world");
const fctx = flow.getContext("2d");
const wctx = world.getContext("2d");
const statusEl = document.getElementById("status");
const setStatus = (t) => (statusEl.textContent = t);

// -------------------- Timing / Motion --------------------
const SPEED = 220; // px/s
const EPS = 2;

// -------------------- Canvas sizes --------------------
let FLOW_W = 360,
  FLOW_H = 520;
let WORLD_W = 900,
  WORLD_H = 520;

function scaleCanvas(c, ctx, w, h) {
  // Keep it simple + fast (good for older machines)
  c.style.width = w + "px";
  c.style.height = h + "px";
  c.width = w;
  c.height = h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// -------------------- World geometry --------------------
let MAIN_X, LEFT_X, RIGHT_X, wp;

function computeWorld() {
  MAIN_X = WORLD_W / 2;
  LEFT_X = MAIN_X - 160;
  RIGHT_X = MAIN_X + 160;

  wp = {
    A: { x: MAIN_X, y: 60 },
    B: { x: MAIN_X, y: 140 },
    C: { x: MAIN_X, y: 240 },
    D: { x: RIGHT_X, y: 320 }, // right-process waypoint
    E: { x: LEFT_X, y: 320 }, // left-process waypoint
    GS: { x: RIGHT_X, y: 480 }, // School end
    GT: { x: LEFT_X, y: 480 }, // Mall end
  };
}

function resizeAll() {
  scaleCanvas(flow, fctx, FLOW_W, FLOW_H);
  scaleCanvas(world, wctx, WORLD_W, WORLD_H);
  computeWorld();
}
resizeAll();

// -------------------- Flowchart nodes --------------------
// ✅ No OUTPUT nodes.
// ✅ End labels are Mall/School (under END blocks).
// ✅ Process box text updates based on choice.
const FX = 180;

const nodes = {
  A: { kind: "start", text: "START", x: FX, y: 70, next: "B" },
  B: { kind: "io", text: "INPUT: LEFT or RIGHT", x: FX, y: 155, next: "C" },
  C: { kind: "decision", text: "Decision: RIGHT?", x: FX, y: 245, yes: "D", no: "E" },

  // Process is a single visual block; we update its text dynamically
  P: { kind: "process", text: "Process: (waiting)", x: FX, y: 330, next: null },

  GT: { kind: "end", text: "END", x: FX - 70, y: 430, label: "Mall", next: null },
  GS: { kind: "end", text: "END", x: FX + 70, y: 430, label: "School", next: null },
};

const order = ["A", "B", "C", "P", "GT", "GS"];

// -------------------- State --------------------
let current = "A";
let completed = new Set();
let waitingForChoice = false;
let choice = null; // "LEFT" | "RIGHT"

// Car
let car = { x: 0, y: 0, tx: 0, ty: 0, moving: false };

function gotoWorldPoint(id) {
  car.tx = wp[id].x;
  car.ty = wp[id].y;
  car.moving = true;
}

// Flow step navigation (world + chart)
function reset() {
  current = "A";
  completed.clear();
  waitingForChoice = false;
  choice = null;

  // Reset process text
  nodes.P.text = "Process: (waiting)";

  // Reset car
  car.x = wp.A.x;
  car.y = wp.A.y;
  car.tx = wp.A.x;
  car.ty = wp.A.y;
  car.moving = false;

  setStatus("Ready. Press Space to step.");
}

reset();

function step() {
  if (car.moving) return;

  if (current === "A") {
    completed.add("A");
    current = "B";
    gotoWorldPoint("B");
    setStatus("Moved to INPUT. Press Space to continue.");
    return;
  }

  if (current === "B") {
    // Wait for LEFT/RIGHT
    waitingForChoice = true;
    setStatus("Choose LEFT or RIGHT (Arrow keys or A/D).");
    return;
  }

  if (current === "C") {
    // At decision point; if no choice, stay waiting
    if (!choice) {
      waitingForChoice = true;
      setStatus("Choose LEFT or RIGHT first.");
      return;
    }

    completed.add("C");

    // Update process text based on decision
    if (choice === "RIGHT") {
      nodes.P.text = "Process: Go RIGHT path";
    } else {
      nodes.P.text = "Process: Go LEFT path";
    }

    // Move to the corresponding world waypoint (D/E) but show single Process block
    completed.add("B"); // input is done once decision is made
    current = "P";

    gotoWorldPoint(choice === "RIGHT" ? "D" : "E");
    setStatus(`Decision made: ${choice}. Moving through PROCESS...`);
    return;
  }

  if (current === "P") {
    completed.add("P");
    // Go to the matching END node
    current = choice === "RIGHT" ? "GS" : "GT";
    gotoWorldPoint(current);
    setStatus(`Arriving at END: ${choice === "RIGHT" ? "School" : "Mall"}.`);
    return;
  }

  if (current === "GT" || current === "GS") {
    setStatus("Reached END. Press R to reset.");
    return;
  }
}

function applyChoice(dir) {
  if (!waitingForChoice) return;

  choice = dir;
  waitingForChoice = false;

  // Move to decision node on the chart + world
  completed.add("B");
  current = "C";
  gotoWorldPoint("C");

  setStatus(`INPUT captured: ${choice}. Moving to Decision...`);
}

// -------------------- Input --------------------
window.addEventListener("keydown", (e) => {
  if (e.key === "r" || e.key === "R") return reset();

  if (e.key === " ") return step();

  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") return applyChoice("LEFT");
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") return applyChoice("RIGHT");
});

// -------------------- Update movement --------------------
let lastT = performance.now();

function update(now) {
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;

  if (car.moving) {
    const dx = car.tx - car.x;
    const dy = car.ty - car.y;
    const d = Math.hypot(dx, dy);

    if (d <= EPS) {
      car.x = car.tx;
      car.y = car.ty;
      car.moving = false;
    } else {
      car.x += (dx / d) * SPEED * dt;
      car.y += (dy / d) * SPEED * dt;
    }
  }
}

// -------------------- Drawing helpers --------------------
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function arrow(x1, y1, x2, y2, color) {
  const head = 8;
  const dx = x2 - x1,
    dy = y2 - y1;
  const ang = Math.atan2(dy, dx);

  fctx.save();
  fctx.strokeStyle = color;
  fctx.fillStyle = color;
  fctx.lineWidth = 2.5;

  fctx.beginPath();
  fctx.moveTo(x1, y1);
  fctx.lineTo(x2, y2);
  fctx.stroke();

  fctx.beginPath();
  fctx.moveTo(x2, y2);
  fctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
  fctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
  fctx.closePath();
  fctx.fill();

  fctx.restore();
}

function nodeFill(id) {
  if (id === current) return "#ffd966"; // current
  if (completed.has(id)) return "#7fe98b"; // done
  return "#eeeeee"; // pending
}

function drawNode(id) {
  const n = nodes[id];

  const W = 210,
    H = 44;

  fctx.save();
  fctx.fillStyle = nodeFill(id);
  fctx.strokeStyle = "#222";
  fctx.lineWidth = 2;

  if (n.kind === "start" || n.kind === "end") {
    roundRect(fctx, n.x - W / 2, n.y - H / 2, W, H, 22);
    fctx.fill();
    fctx.stroke();
  } else if (n.kind === "process") {
    fctx.fillRect(n.x - W / 2, n.y - H / 2, W, H);
    fctx.strokeRect(n.x - W / 2, n.y - H / 2, W, H);
  } else if (n.kind === "io") {
    // Parallelogram
    fctx.beginPath();
    fctx.moveTo(n.x - 85, n.y - H / 2);
    fctx.lineTo(n.x + 115, n.y - H / 2);
    fctx.lineTo(n.x + 85, n.y + H / 2);
    fctx.lineTo(n.x - 115, n.y + H / 2);
    fctx.closePath();
    fctx.fill();
    fctx.stroke();
  } else if (n.kind === "decision") {
    // Diamond
    fctx.beginPath();
    fctx.moveTo(n.x, n.y - 30);
    fctx.lineTo(n.x + 105, n.y);
    fctx.lineTo(n.x, n.y + 30);
    fctx.lineTo(n.x - 105, n.y);
    fctx.closePath();
    fctx.fill();
    fctx.stroke();
  }

  // Text
  fctx.fillStyle = "#111";
  fctx.font = "12px system-ui";
  fctx.textAlign = "center";
  fctx.textBaseline = "middle";
  fctx.fillText(n.text, n.x, n.y);

  // Label under END blocks
  if (n.kind === "end" && n.label) {
    fctx.fillText(n.label, n.x, n.y + 34);
  }

  // Current pointer dot
  if (id === current) {
    fctx.fillStyle = "#ff9900";
    fctx.beginPath();
    fctx.arc(n.x - 128, n.y, 6, 0, Math.PI * 2);
    fctx.fill();
  }

  fctx.restore();
}

function drawFlow() {
  fctx.clearRect(0, 0, FLOW_W, FLOW_H);

  // Arrows (color indicates progress)
  const done = "#7fe98b";
  const pending = "#bdbdbd";
  const active = "#ffd966";

  const cA = completed.has("A") ? done : current === "A" ? active : pending;
  const cB = completed.has("B") ? done : current === "B" ? active : pending;
  const cC = completed.has("C") ? done : current === "C" ? active : pending;
  const cP = completed.has("P") ? done : current === "P" ? active : pending;

  arrow(nodes.A.x, nodes.A.y + 28, nodes.B.x, nodes.B.y - 28, cA);
  arrow(nodes.B.x, nodes.B.y + 28, nodes.C.x, nodes.C.y - 34, cB);

  // Branch arrows from decision -> process (both shown)
  arrow(nodes.C.x - 40, nodes.C.y + 26, nodes.P.x - 70, nodes.P.y - 26, cC);
  arrow(nodes.C.x + 40, nodes.C.y + 26, nodes.P.x + 70, nodes.P.y - 26, cC);

  // Process -> both ends
  arrow(nodes.P.x - 70, nodes.P.y + 26, nodes.GT.x, nodes.GT.y - 26, cP);
  arrow(nodes.P.x + 70, nodes.P.y + 26, nodes.GS.x, nodes.GS.y - 26, cP);

  // Nodes
  for (const id of order) drawNode(id);
}

// -------------------- World drawing --------------------
function drawRoad() {
  // Background
  wctx.fillStyle = "#e6ffe6";
  wctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Road
  wctx.fillStyle = "#777";

  // Main vertical
  wctx.fillRect(MAIN_X - 40, 20, 80, 220);

  // Fork shapes
  wctx.beginPath();
  wctx.moveTo(MAIN_X - 40, 240);
  wctx.lineTo(MAIN_X + 40, 240);
  wctx.lineTo(LEFT_X + 40, 320);
  wctx.lineTo(LEFT_X - 40, 320);
  wctx.closePath();
  wctx.fill();

  wctx.beginPath();
  wctx.moveTo(MAIN_X - 40, 240);
  wctx.lineTo(MAIN_X + 40, 240);
  wctx.lineTo(RIGHT_X + 40, 320);
  wctx.lineTo(RIGHT_X - 40, 320);
  wctx.closePath();
  wctx.fill();

  // Branches
  wctx.fillRect(LEFT_X - 40, 320, 80, 210);
  wctx.fillRect(RIGHT_X - 40, 320, 80, 210);

  // Lane markers
  wctx.fillStyle = "#f0f0f0";
  for (let y = 45; y < 230; y += 40) wctx.fillRect(MAIN_X - 3, y, 6, 18);
  for (let y = 350; y < WORLD_H - 10; y += 40) {
    wctx.fillRect(LEFT_X - 3, y, 6, 18);
    wctx.fillRect(RIGHT_X - 3, y, 6, 18);
  }

  // ✅ NEW: Road destination labels at the bottom of each branch
  // Keep them simple + clear (no images)
  wctx.save();
  wctx.fillStyle = "#111";
  wctx.font = "bold 18px system-ui";
  wctx.textAlign = "center";
  wctx.textBaseline = "middle";
  wctx.fillText("MALL", LEFT_X, WORLD_H - 22);
  wctx.fillText("SCHOOL", RIGHT_X, WORLD_H - 22);
  wctx.restore();
}

function drawCar() {
  wctx.save();
  wctx.translate(car.x, car.y);

  // Body
  wctx.fillStyle = "#c80000";
  roundRect(wctx, -22, -12, 44, 24, 6);
  wctx.fill();

  // Wheels
  wctx.fillStyle = "#111";
  wctx.beginPath();
  wctx.arc(-12, 12, 5, 0, Math.PI * 2);
  wctx.fill();
  wctx.beginPath();
  wctx.arc(12, 12, 5, 0, Math.PI * 2);
  wctx.fill();

  wctx.restore();
}

function drawWorld() {
  wctx.clearRect(0, 0, WORLD_W, WORLD_H);
  drawRoad();
  drawCar();
}

// -------------------- Main loop --------------------
function loop(now) {
  update(now);
  drawFlow();
  drawWorld();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
