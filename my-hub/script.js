/* ============================================================
   My Hub — configuration
   Change the username and password below.
   passwordHash must be the SHA-256 hex of your password.
   Generate one with:  printf '%s' 'yourpassword' | sha256sum
   ============================================================ */
const CONFIG = {
  username: "admin",
  passwordHash: "057ba03d6c44104863dc7361fe4578965d1887360f90a0895882e58a6248fc86" // "changeme"
};

const SESSION_KEY = "myhub_session";

/* ---------- Appearance settings ---------- */
const THEME_KEY = "myhub_theme";
const FONT_STACKS = {
  sans: '"Segoe UI", system-ui, -apple-system, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"Consolas", "Menlo", monospace',
  cursive: '"Segoe Script", "Comic Sans MS", cursive'
};
const BG_CLASSES = ["bg-sunset", "bg-ocean", "bg-forest", "bg-custom"];

function defaultTheme() {
  return { dark: false, font: "sans", bg: "default", bgCustom: null };
}

function loadTheme() {
  try {
    return Object.assign(defaultTheme(), JSON.parse(localStorage.getItem(THEME_KEY)) || {});
  } catch {
    return defaultTheme();
  }
}

function applyTheme(t) {
  document.body.classList.toggle("dark", !!t.dark);
  document.body.style.setProperty("--font", FONT_STACKS[t.font] || FONT_STACKS.sans);
  BG_CLASSES.forEach((c) => document.body.classList.remove(c));
  document.body.style.backgroundImage = "";
  if (t.bg === "custom" && t.bgCustom) {
    document.body.classList.add("bg-custom");
    document.body.style.backgroundImage = "url(" + t.bgCustom + ")";
  } else if (t.bg && t.bg !== "default" && t.bg !== "custom") {
    document.body.classList.add("bg-" + t.bg);
  }
}

function saveTheme(t) {
  localStorage.setItem(THEME_KEY, JSON.stringify(t));
}

function initSettings() {
  const t = loadTheme();
  applyTheme(t);
  $("dark-toggle").checked = !!t.dark;
  $("font-select").value = t.font in FONT_STACKS ? t.font : "sans";
  $("bg-select").value = ["default", "sunset", "ocean", "forest", "custom"].includes(t.bg) ? t.bg : "default";
  $("settings-btn").addEventListener("click", () => $("settings-panel").classList.toggle("hidden"));
  $("settings-close").addEventListener("click", () => $("settings-panel").classList.add("hidden"));
  $("dark-toggle").addEventListener("change", (e) => { t.dark = e.target.checked; applyTheme(t); saveTheme(t); });
  $("font-select").addEventListener("change", (e) => { t.font = e.target.value; applyTheme(t); saveTheme(t); });
  $("bg-select").addEventListener("change", (e) => {
    t.bg = e.target.value;
    if (t.bg === "custom") $("bg-file").click();
    applyTheme(t);
    saveTheme(t);
  });
  $("bg-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      t.bgCustom = reader.result;
      t.bg = "custom";
      $("bg-select").value = "custom";
      applyTheme(t);
      saveTheme(t);
    };
    reader.readAsDataURL(file);
  });
}

/* ---------- SHA-256 (pure JS, works even from file://) ---------- */
function sha256(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const maxWord = Math.pow(2, 32);
  const words = [];
  const asciiBitLength = ascii.length * 8;
  const k = [];
  const isComposite = {};
  let primeCounter = 0;
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  ascii += "\x80";
  while (ascii.length % 64 - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    if (j >> 8) return "";
    words[i >> 2] = (words[i >> 2] || 0) | (j << (((3 - i) % 4) * 8));
  }
  words[words.length] = Math.floor(asciiBitLength / maxWord);
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length; j += 16) {
    const w = words.slice(j, j + 16);
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      if (i >= 16) {
        w[i] =
          (w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0;
      }
      const temp1 =
        (h +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & f) ^ (~e & g)) +
          k[i] +
          w[i]) | 0;
      const temp2 =
        ((rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e;
      e = (d + temp1) | 0;
      d = c; c = b; b = a;
      a = (temp1 + temp2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  const hexOf = (x) => ("00000000" + (x >>> 0).toString(16)).slice(-8);
  return hexOf(h0) + hexOf(h1) + hexOf(h2) + hexOf(h3) + hexOf(h4) + hexOf(h5) + hexOf(h6) + hexOf(h7);
}

function hashPassword(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return sha256(binary);
}

/* ---------- DOM helpers ---------- */
const $ = (id) => document.getElementById(id);

/* ---------- Storage ---------- */
let storePrefix = "";

function save(key, value) {
  localStorage.setItem(storePrefix + key, JSON.stringify(value));
  const now = new Date();
  $("save-status").textContent =
    "Saved " + now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function load(key, fallback) {
  const raw = localStorage.getItem(storePrefix + key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

/* ---------- Auth ---------- */
function showLogin() {
  $("login-screen").classList.remove("hidden");
  $("dashboard").classList.add("hidden");
}

function showDashboard(username) {
  storePrefix = "myhub_" + username + "_";
  $("login-screen").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
  $("account-username").textContent = username;
  $("avatar").textContent = username.charAt(0).toUpperCase();
  initTimer();
  initWheel();
  initTasks();
}

$("login-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const user = $("login-username").value.trim();
  const pass = $("login-password").value;
  if (user === CONFIG.username && hashPassword(pass) === CONFIG.passwordHash) {
    sessionStorage.setItem(SESSION_KEY, user);
    $("login-error").classList.add("hidden");
    $("login-password").value = "";
    showDashboard(user);
  } else {
    $("login-error").classList.remove("hidden");
  }
});

$("logout-btn").addEventListener("click", () => {
  sessionStorage.removeItem(SESSION_KEY);
  location.reload();
});

/* ---------- Export / Import ---------- */
$("export-btn").addEventListener("click", () => {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith(storePrefix)) data[key.slice(storePrefix.length)] = localStorage.getItem(key);
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "myhub-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

$("import-btn").addEventListener("click", () => $("import-file").click());

$("import-file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      for (const [k, v] of Object.entries(data)) {
        localStorage.setItem(storePrefix + k, v);
      }
      location.reload();
    } catch {
      alert("That file is not valid JSON.");
    }
  };
  reader.readAsText(file);
});

/* ---------- Timer ---------- */
const timer = { running: false, endTime: 0, remainingMs: 0, interval: null };

function timerInputs() {
  const h = Math.min(99, Math.max(0, parseInt($("timer-h").value) || 0));
  const m = Math.min(59, Math.max(0, parseInt($("timer-m").value) || 0));
  const s = Math.min(59, Math.max(0, parseInt($("timer-s").value) || 0));
  return { h, m, s };
}

function fmt(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return pad(h) + ":" + pad(m) + ":" + pad(s);
}

function renderTimer() {
  const ms = timer.running ? timer.endTime - Date.now() : timer.remainingMs;
  $("timer-display").textContent = fmt(ms);
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    osc.start();
    osc.stop(ctx.currentTime + 0.7);
  } catch { /* audio unavailable */ }
}

function initTimer() {
  const saved = load("timer", { h: 0, m: 5, s: 0 });
  $("timer-h").value = saved.h;
  $("timer-m").value = saved.m;
  $("timer-s").value = saved.s;
  timer.remainingMs = (saved.h * 3600 + saved.m * 60 + saved.s) * 1000;
  renderTimer();

  const inputs = [$("timer-h"), $("timer-m"), $("timer-s")];
  inputs.forEach((el) => el.addEventListener("change", () => {
    if (timer.running) return;
    const t = timerInputs();
    timer.remainingMs = (t.h * 3600 + t.m * 60 + t.s) * 1000;
    renderTimer();
    save("timer", t);
  }));

  $("timer-toggle").addEventListener("click", () => {
    if (timer.running) {
      timer.remainingMs = timer.endTime - Date.now();
      clearInterval(timer.interval);
      timer.running = false;
      $("timer-toggle").textContent = "Resume";
      $("timer-status").textContent = "Paused.";
    } else {
      if (timer.remainingMs <= 0) {
        const t = timerInputs();
        timer.remainingMs = (t.h * 3600 + t.m * 60 + t.s) * 1000;
        if (timer.remainingMs <= 0) {
          $("timer-status").textContent = "Set a time first.";
          return;
        }
      }
      timer.endTime = Date.now() + timer.remainingMs;
      timer.running = true;
      $("timer-toggle").textContent = "Pause";
      $("timer-status").textContent = "Running…";
      $("timer-display").classList.remove("done");
      timer.interval = setInterval(() => {
        if (timer.endTime - Date.now() <= 0) {
          clearInterval(timer.interval);
          timer.running = false;
          timer.remainingMs = 0;
          renderTimer();
          $("timer-toggle").textContent = "Start";
          $("timer-status").textContent = "Time's up!";
          $("timer-display").classList.add("done");
          beep();
          return;
        }
        renderTimer();
      }, 200);
    }
    renderTimer();
  });

  $("timer-reset").addEventListener("click", () => {
    clearInterval(timer.interval);
    timer.running = false;
    timer.remainingMs = (() => { const t = timerInputs(); return (t.h * 3600 + t.m * 60 + t.s) * 1000; })();
    $("timer-toggle").textContent = "Start";
    $("timer-status").textContent = "";
    $("timer-display").classList.remove("done");
    renderTimer();
  });
}

/* ---------- Wheel of Fortune ---------- */
const wheel = { segments: [], rotation: 0, spinning: false };
const PALETTE = ["#4f6df5", "#e2557a", "#f2a541", "#3aa76d", "#8b5cf6", "#e2703a", "#2aa8c4", "#c9d43b"];

function initWheel() {
  wheel.segments = load("wheel", [
    { label: "Coffee", color: PALETTE[0] },
    { label: "Stretch", color: PALETTE[1] },
    { label: "5 min break", color: PALETTE[2] },
    { label: "Deep work", color: PALETTE[3] },
    { label: "Snack", color: PALETTE[4] },
    { label: "Walk", color: PALETTE[5] }
  ]);
  renderSegmentList();
  drawWheel();

  $("add-segment").addEventListener("click", () => {
    const input = $("new-segment");
    const label = input.value.trim();
    if (!label) return;
    if (wheel.segments.length >= 24) { $("wheel-result").textContent = "Max 24 segments."; return; }
    wheel.segments.push({ label, color: PALETTE[wheel.segments.length % PALETTE.length] });
    input.value = "";
    renderSegmentList();
    drawWheel();
    save("wheel", wheel.segments);
  });

  $("new-segment").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $("add-segment").click(); }
  });

  $("spin-btn").addEventListener("click", spinWheel);
}

function renderSegmentList() {
  const ul = $("segment-list");
  ul.innerHTML = "";
  wheel.segments.forEach((seg, i) => {
    const li = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = seg.color;
    const label = document.createElement("span");
    label.className = "seg-label";
    label.textContent = seg.label;
    const del = document.createElement("button");
    del.className = "seg-del";
    del.textContent = "×";
    del.title = "Remove segment";
    del.addEventListener("click", () => {
      wheel.segments.splice(i, 1);
      renderSegmentList();
      drawWheel();
      save("wheel", wheel.segments);
    });
    li.append(swatch, label, del);
    ul.appendChild(li);
  });
}

function drawWheel() {
  const canvas = $("wheel");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = 300 * dpr;
  canvas.height = 300 * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, 300, 300);
  ctx.save();
  ctx.translate(150, 150);
  ctx.rotate(wheel.rotation);
  const n = wheel.segments.length;
  if (n === 0) {
    ctx.restore();
    ctx.fillStyle = "#e2e6ef";
    ctx.beginPath(); ctx.arc(150, 150, 140, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const segSize = (Math.PI * 2) / n;
  wheel.segments.forEach((seg, i) => {
    const start = i * segSize;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 145, start, start + segSize);
    ctx.closePath();
    ctx.fillStyle = seg.color;
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.rotate(start + segSize / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillText(seg.label, 138, 5);
    ctx.restore();
  });
  ctx.beginPath();
  ctx.arc(0, 0, 145, 0, Math.PI * 2);
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue("--text").trim() || "#1c2333";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
}

function spinWheel() {
  if (wheel.spinning) return;
  const n = wheel.segments.length;
  if (n === 0) { $("wheel-result").textContent = "Add at least one segment first."; return; }
  wheel.spinning = true;
  $("spin-btn").disabled = true;
  $("wheel-result").textContent = "Spinning…";

  const k = Math.floor(Math.random() * n);
  const segSize = (Math.PI * 2) / n;
  const desiredLocal = k * segSize + segSize * (0.2 + Math.random() * 0.6);
  const mod = (a) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const base = mod(wheel.rotation);
  const targetMod = mod(Math.PI * 1.5 - desiredLocal);
  const delta = mod(targetMod - base) + Math.PI * 2 * (6 + Math.floor(Math.random() * 3));
  const startRot = wheel.rotation;
  const endRot = startRot + delta;
  const duration = 4200;
  const t0 = performance.now();

  function frame(t) {
    const p = Math.min(1, (t - t0) / duration);
    const ease = 1 - Math.pow(1 - p, 3);
    wheel.rotation = startRot + (endRot - startRot) * ease;
    drawWheel();
    if (p < 1) {
      requestAnimationFrame(frame);
    } else {
      wheel.spinning = false;
      $("spin-btn").disabled = false;
      $("wheel-result").textContent = "🎉 " + wheel.segments[k].label + "!";
    }
  }
  requestAnimationFrame(frame);
}

/* ---------- Tasks ---------- */
let tasks = [];

function initTasks() {
  tasks = load("tasks", []);
  renderTasks();

  $("task-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("task-input");
    const label = input.value.trim();
    if (!label) return;
    tasks.push({ id: Date.now() + Math.random().toString(36).slice(2), label, done: false });
    input.value = "";
    renderTasks();
    save("tasks", tasks);
  });
}

function renderTasks() {
  const ul = $("task-list");
  ul.innerHTML = "";
  if (tasks.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No tasks yet.";
    ul.appendChild(li);
  }
  tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = task.done ? "done" : "";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = task.done;
    cb.addEventListener("change", () => {
      task.done = cb.checked;
      renderTasks();
      save("tasks", tasks);
    });
    const label = document.createElement("span");
    label.className = "task-label";
    label.textContent = task.label;
    const del = document.createElement("button");
    del.className = "task-del";
    del.textContent = "×";
    del.title = "Delete task";
    del.addEventListener("click", () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      renderTasks();
      save("tasks", tasks);
    });
    li.append(cb, label, del);
    ul.appendChild(li);
  });
  const done = tasks.filter((t) => t.done).length;
  $("task-count").textContent = tasks.length
    ? done + " of " + tasks.length + " done"
    : "";
}

/* ---------- Boot ---------- */
initSettings();
const sessionUser = sessionStorage.getItem(SESSION_KEY);
if (sessionUser) {
  showDashboard(sessionUser);
} else {
  showLogin();
}
