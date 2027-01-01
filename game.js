(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const startScreen = document.getElementById("start-screen");
  const startButton = document.getElementById("start-button");
  const hud = document.getElementById("race-hud");
  const stageLabel = document.getElementById("stage-label");
  const raceStatus = document.getElementById("race-status");
  const progressBar = document.getElementById("progress-bar");
  const resultScreen = document.getElementById("result-screen");
  const resultTitle = document.getElementById("result-title");
  const resultKicker = document.getElementById("result-kicker");
  const podium = document.getElementById("podium");
  const nextButton = document.getElementById("next-button");
  const replayButton = document.getElementById("replay-button");

  const W = 1200, H = 760;
  const colors = [
    { name: "Amarelo", color: "#ffd83d", dark: "#d89f18" },
    { name: "Vermelho", color: "#ff4b57", dark: "#c92b3c" },
    { name: "Verde", color: "#55e18b", dark: "#219e5b" },
    { name: "Azul", color: "#48b9ff", dark: "#2479c3" }
  ];
  const basePath = [
    [-55, 130], [180, 130], [180, 265], [390, 265], [390, 105],
    [600, 105], [600, 355], [820, 355], [820, 190], [1040, 190],
    [1040, 560], [875, 560], [875, 470], [660, 470], [660, 650],
    [440, 650], [440, 515], [230, 515], [230, 650], [80, 650],
    [80, 585], [1140, 585]
  ];
  const stages = [
    { name: "O LABIRINTO ORIGINAL", path: basePath, width: 92, speed: 1 },
    { name: "CURVAS CRUZADAS", path: [[-60,170],[190,170],[190,430],[400,430],[400,150],[620,150],[620,500],[840,500],[840,260],[1040,260],[1040,610],[1140,610]], width: 86, speed: 1.08 },
    { name: "CORREDOR DUPLO", path: [[-60,120],[250,120],[250,300],[500,300],[500,120],[760,120],[760,520],[990,520],[990,300],[1140,300]], width: 82, speed: 1.15 },
    { name: "ZIGUE-ZAGUE", path: [[-60,140],[220,140],[220,570],[430,570],[430,190],[650,190],[650,570],[870,570],[870,140],[1140,140]], width: 78, speed: 1.22 },
    { name: "A GRANDE VOLTA", path: [[-60,210],[170,210],[170,90],[440,90],[440,390],[700,390],[700,90],[980,90],[980,650],[740,650],[740,520],[470,520],[470,650],[220,650],[220,500],[1140,500]], width: 74, speed: 1.3 },
    { name: "DESAFIO FINAL", path: [[-60,100],[180,100],[180,340],[370,340],[370,100],[570,100],[570,590],[770,590],[770,250],[960,250],[960,650],[1140,650]], width: 70, speed: 1.38 }
  ];

  let stageIndex = 0;
  let state = "menu";
  let racers = [];
  let obstacles = [];
  let pathPoints = [];
  let pathLength = 0;
  let lastTime = 0;
  let elapsed = 0;
  let finishOrder = [];
  let confetti = [];
  let viewScale = 1, offsetX = 0, offsetY = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    viewScale = Math.min(canvas.width / W, canvas.height / H);
    offsetX = (canvas.width - W * viewScale) / 2;
    offsetY = (canvas.height - H * viewScale) / 2;
  }
  window.addEventListener("resize", resize, { passive: true });
  resize();

  function preparePath() {
    const raw = stages[stageIndex].path;
    pathPoints = raw.map(([x, y]) => ({ x, y }));
    pathLength = 0;
    for (let i = 1; i < pathPoints.length; i++) {
      const a = pathPoints[i - 1], b = pathPoints[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      pathLength += length;
      b.start = pathLength - length;
      b.length = length;
      b.angle = Math.atan2(dy, dx);
    }
    pathPoints[0].start = 0;
  }

  function pointAt(distance, lane = 0) {
    const d = Math.max(0, Math.min(distance, pathLength));
    let i = 1;
    while (i < pathPoints.length - 1 && pathPoints[i].start + pathPoints[i].length < d) i++;
    const a = pathPoints[i - 1], b = pathPoints[i];
    const t = b.length ? Math.max(0, Math.min(1, (d - b.start) / b.length)) : 0;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const angle = b.angle || 0;
    return { x: x - Math.sin(angle) * lane, y: y + Math.cos(angle) * lane, angle };
  }

  function setupRace() {
    preparePath();
    elapsed = 0;
    finishOrder = [];
    const stage = stages[stageIndex];
    racers = colors.map((c, i) => ({
      ...c, id: i, distance: -i * 31, lane: (i - 1.5) * Math.min(15, stage.width * .16),
      baseSpeed: (94 + [4, -2, 1, -5][i]) * stage.speed,
      wobble: Math.random() * Math.PI * 2, boost: 0, finished: false, finishTime: 0
    }));
    obstacles = [];
    const obstacleCount = 7 + stageIndex * 2;
    for (let i = 0; i < obstacleCount; i++) {
      const d = pathLength * (.16 + i * (.68 / obstacleCount));
      const p = pointAt(d);
      obstacles.push({ distance: d, x: p.x, y: p.y, angle: p.angle, size: 13 + (i % 3) * 3, phase: i * 1.7 });
    }
    confetti = [];
    progressBar.style.width = "0%";
    stageLabel.textContent = "ETAPA " + (stageIndex + 1);
    raceStatus.textContent = "CORRIDA";
    startScreen.classList.add("hidden");
    resultScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    state = "racing";
  }

  function drawBackground() {
    ctx.fillStyle = "#c9cbd0";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = .16;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 34) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 34) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.restore();

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    pathPoints.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = "#a8aab2";
    ctx.lineWidth = stages[stageIndex].width + 22;
    ctx.stroke();
    ctx.strokeStyle = "#ececf0";
    ctx.lineWidth = stages[stageIndex].width + 10;
    ctx.stroke();
    ctx.strokeStyle = "#302344";
    ctx.lineWidth = stages[stageIndex].width;
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([13, 15]);
    ctx.strokeStyle = "#ffffff20";
    ctx.lineWidth = 2;
    ctx.beginPath();
    pathPoints.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
    ctx.restore();

    const start = pointAt(5);
    drawGate(start, true);
    const finish = pointAt(pathLength - 4);
    drawGate(finish, false);
  }

  function drawGate(p, isStart) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const width = stages[stageIndex].width - 8;
    if (!isStart) {
      const tile = 13;
      for (let x = -12; x < 14; x += tile) for (let y = -width / 2; y < width / 2; y += tile) {
        ctx.fillStyle = ((Math.round((x + 12) / tile) + Math.round((y + width / 2) / tile)) % 2) ? "#fff" : "#27212f";
        ctx.fillRect(x, y, tile, tile);
      }
    } else {
      ctx.fillStyle = "#fff";
      ctx.fillRect(-4, -width / 2, 8, width);
      ctx.fillStyle = "#302344";
      for (let y = -width / 2; y < width / 2; y += 17) ctx.fillRect(-4, y, 8, 8);
    }
    ctx.restore();
  }

  function drawObstacle(o, time) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle);
    const pulse = 1 + Math.sin(time * 3 + o.phase) * .08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "#171322";
    ctx.beginPath(); ctx.roundRect(-o.size, -o.size * .72, o.size * 2, o.size * 1.44, 5); ctx.fill();
    ctx.fillStyle = "#f5a94d";
    ctx.beginPath(); ctx.moveTo(-o.size * .55, -o.size * .42); ctx.lineTo(0, o.size * .42); ctx.lineTo(o.size * .55, -o.size * .42); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawRacer(r, time) {
    const p = pointAt(r.distance, r.lane);
    const bob = Math.sin(time * 8 + r.wobble) * 1.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(p.angle);
    ctx.fillStyle = "#0c0914";
    ctx.globalAlpha = .35;
    ctx.beginPath(); ctx.ellipse(2, 5, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = r.dark;
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(-1, -2, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffffa8";
    ctx.beginPath(); ctx.arc(-4, -6, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawScene(time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#c9cbd0";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(viewScale, 0, 0, viewScale, offsetX, offsetY);
    drawBackground();
    obstacles.forEach(o => drawObstacle(o, time));
    racers.slice().sort((a, b) => a.distance - b.distance).forEach(r => drawRacer(r, time));
    if (state === "result") drawConfetti();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function update(dt) {
    elapsed += dt;
    const stage = stages[stageIndex];
    racers.forEach(r => {
      if (r.finished) return;
      let speed = r.baseSpeed + Math.sin(elapsed * 2.3 + r.wobble) * 5;
      const obstacle = obstacles.find(o => Math.abs(o.distance - r.distance) < 23);
      if (obstacle) speed *= .48;
      if (Math.random() < dt * .035) r.boost = .45;
      if (r.boost > 0) { speed *= 1.48; r.boost -= dt; }
      r.distance += speed * dt;
      if (r.distance >= pathLength) {
        r.distance = pathLength;
        r.finished = true;
        r.finishTime = elapsed;
        finishOrder.push(r);
      }
    });
    const leader = Math.max(...racers.map(r => r.distance));
    progressBar.style.width = Math.min(100, leader / pathLength * 100) + "%";
    if (finishOrder.length === racers.length) finishRace();
  }

  function finishRace() {
    state = "result";
    hud.classList.add("hidden");
    resultScreen.classList.remove("hidden");
    const winner = finishOrder[0];
    resultTitle.textContent = winner.id === 0 ? "VITÓRIA!" : "CHEGADA!";
    resultKicker.textContent = "ETAPA " + (stageIndex + 1) + " CONCLUÍDA";
    podium.innerHTML = "";
    finishOrder.slice(0, 3).forEach((r, i) => {
      const item = document.createElement("div");
      item.className = "podium-item";
      const dot = document.createElement("div");
      dot.className = "podium-dot";
      dot.style.background = r.color;
      const place = document.createElement("span");
      place.className = "podium-place";
      place.textContent = ["1º LUGAR", "2º LUGAR", "3º LUGAR"][i];
      const time = document.createElement("span");
      time.className = "podium-time";
      time.textContent = r.name;
      item.append(dot, place, time);
      podium.append(item);
    });
    nextButton.textContent = stageIndex === stages.length - 1 ? "JOGAR DO INÍCIO" : "PRÓXIMA ETAPA";
    nextButton.focus({ preventScroll: true });
    for (let i = 0; i < 100; i++) confetti.push({
      x: Math.random() * W, y: -Math.random() * H * .6,
      vx: (Math.random() - .5) * 90, vy: 90 + Math.random() * 180,
      size: 3 + Math.random() * 5, color: colors[i % colors.length].color,
      spin: Math.random() * 6
    });
  }

  function drawConfetti() {
    confetti.forEach(c => {
      c.x += c.vx * .016; c.y += c.vy * .016; c.spin += .05;
      if (c.y > H + 10) { c.y = -10; c.x = Math.random() * W; }
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.spin);
      ctx.fillStyle = c.color; ctx.fillRect(-c.size, -c.size / 2, c.size * 2, c.size);
      ctx.restore();
    });
  }

  function frame(timestamp) {
    const now = timestamp / 1000;
    const dt = Math.min(.04, lastTime ? now - lastTime : 0);
    lastTime = now;
    if (state === "racing") update(dt);
    drawScene(now);
    requestAnimationFrame(frame);
  }
  preparePath();
  requestAnimationFrame(frame);

  startButton.addEventListener("click", setupRace);
  replayButton.addEventListener("click", setupRace);
  nextButton.addEventListener("click", () => {
    stageIndex = stageIndex >= stages.length - 1 ? 0 : stageIndex + 1;
    setupRace();
  });
  document.addEventListener("visibilitychange", () => { lastTime = 0; });
  canvas.addEventListener("contextmenu", event => event.preventDefault());
})();