const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

// Global environment state
const env = {
    time: 0,
    baseWind: 1.2,
    windGust: 0,
    get wind() {
        return this.baseWind + this.windGust;
    }
};

// Wind particles for visual atmosphere
const windParticles = Array.from({ length: 45 }, () => ({
    x: Math.random() * GAME_WIDTH,
    y: Math.random() * (GAME_HEIGHT - 120),
    length: 12 + Math.random() * 24,
    speedFactor: 0.6 + Math.random() * 0.8,
    alpha: 0.12 + Math.random() * 0.25
}));

// Wind-powered kinetic sculptures
const sculptures = [
    {
        x: 135,
        y: 320,
        poleHeight: 160,
        blades: 6,
        radius: 58,
        angle: 0,
        direction: 1,
        accent: "#6ec6ff"
    },
    {
        x: 675,
        y: 290,
        poleHeight: 190,
        blades: 8,
        radius: 46,
        angle: 0.5,
        direction: -1,
        accent: "#ffd166"
    }
];

// Mechanical gear & piston structure
const mechanism = {
    x: 250,
    y: 410,
    gears: [
        { ox: 0, oy: 0, radius: 34, teeth: 12, angle: 0, ratio: 1 },
        { ox: 54, oy: -22, radius: 22, teeth: 8, angle: 0.3, ratio: -1.5 },
        { ox: -48, oy: 26, radius: 26, teeth: 10, angle: 0.1, ratio: -1.2 }
    ]
};

// Aeolian vibrating strings stretched between two towers
const stringSystem = {
    x1: 350,
    x2: 560,
    strings: [
        { y1: 185, y2: 195, amplitude: 0, phase: 0, freq: 18, color: "#9bf6ff" },
        { y1: 205, y2: 215, amplitude: 0, phase: 1.2, freq: 22, color: "#a0c4ff" },
        { y1: 225, y2: 235, amplitude: 0, phase: 2.4, freq: 26, color: "#bdb2ff" }
    ]
};

// Movable drawbridge spanning the central chasm
const bridge = {
    pivotX: 310,
    pivotY: 480,
    length: 185,
    angle: 0,          // 0 = closed (horizontal), -0.95 = raised
    targetAngle: 0,
    isOpen: false
};

// Input: Space toggles bridge, ArrowLeft/Right adjusts wind
window.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
        e.preventDefault();
        bridge.isOpen = !bridge.isOpen;
        bridge.targetAngle = bridge.isOpen ? -0.95 : 0;
    } else if (e.code === "ArrowRight") {
        env.baseWind = Math.min(3.5, env.baseWind + 0.3);
    } else if (e.code === "ArrowLeft") {
        env.baseWind = Math.max(-3.5, env.baseWind - 0.3);
    }
});

// Click near strings to pluck them
canvas.addEventListener("click", (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (GAME_WIDTH / rect.width);
    const my = (e.clientY - rect.top) * (GAME_HEIGHT / rect.height);

    if (mx >= stringSystem.x1 && mx <= stringSystem.x2) {
        for (const s of stringSystem.strings) {
            const midY = (s.y1 + s.y2) / 2;
            if (Math.abs(my - midY) < 25) {
                s.amplitude = 14;
            }
        }
    }
});

function update(dt) {
    env.time += dt;
    // Gentle oscillating wind gust
    env.windGust = Math.sin(env.time * 0.7) * 0.45 + Math.sin(env.time * 1.9) * 0.2;

    // Update wind particles
    for (const p of windParticles) {
        p.x += env.wind * 95 * p.speedFactor * dt;
        p.y += Math.sin(env.time * 2 + p.x * 0.02) * 10 * dt;
        if (p.x > GAME_WIDTH + 30) p.x = -30;
        if (p.x < -30) p.x = GAME_WIDTH + 30;
    }

    // Update kinetic sculptures
    for (const sc of sculptures) {
        sc.angle += env.wind * 1.4 * sc.direction * dt;
    }

    // Update mechanical gears
    const baseGearSpeed = 0.8 + Math.abs(env.wind) * 0.35;
    for (const g of mechanism.gears) {
        g.angle += baseGearSpeed * g.ratio * dt;
    }

    // Update vibrating strings (wind excites them slightly, plus decay)
    const windExcitation = Math.abs(env.wind) * 0.9;
    for (const s of stringSystem.strings) {
        s.phase += s.freq * dt;
        if (s.amplitude < windExcitation) {
            s.amplitude += (windExcitation - s.amplitude) * 2 * dt;
        } else {
            s.amplitude *= Math.pow(0.25, dt);
        }
    }

    // Smoothly animate movable bridge
    bridge.angle += (bridge.targetAngle - bridge.angle) * Math.min(1, dt * 4);
}

function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    sky.addColorStop(0, "#141829");
    sky.addColorStop(0.6, "#232946");
    sky.addColorStop(1, "#333b5c");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Distant hills silhouette
    ctx.fillStyle = "#1b2036";
    ctx.beginPath();
    ctx.moveTo(0, 460);
    ctx.quadraticCurveTo(180, 370, 360, 440);
    ctx.quadraticCurveTo(560, 350, 800, 430);
    ctx.lineTo(800, GAME_HEIGHT);
    ctx.lineTo(0, GAME_HEIGHT);
    ctx.closePath();
    ctx.fill();
}

function drawWindParticles() {
    ctx.save();
    ctx.lineCap = "round";
    for (const p of windParticles) {
        ctx.strokeStyle = `rgba(200, 225, 255, ${p.alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.length * Math.sign(env.wind || 1), p.y);
        ctx.stroke();
    }
    ctx.restore();
}

function drawTerrain() {
    // Left cliff & platform
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(0, 480, 315, 120);
    ctx.fillStyle = "#4a4e69";
    ctx.fillRect(0, 480, 315, 8);

    // Right cliff & platform
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(495, 480, 305, 120);
    ctx.fillStyle = "#4a4e69";
    ctx.fillRect(495, 480, 305, 8);

    // Chasm water/mist at bottom
    ctx.fillStyle = "#121624";
    ctx.fillRect(315, 565, 180, 35);
}

function drawKineticSculpture(sc) {
    // Support pole
    ctx.strokeStyle = "#8d99ae";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sc.x, sc.y);
    ctx.lineTo(sc.x, sc.y + sc.poleHeight);
    ctx.stroke();

    // Rotating kinetic blades
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.rotate(sc.angle);

    for (let i = 0; i < sc.blades; i++) {
        const a = (i * Math.PI * 2) / sc.blades;
        ctx.save();
        ctx.rotate(a);

        // Arm
        ctx.strokeStyle = "#edf2f4";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(sc.radius, 0);
        ctx.stroke();

        // Wind cup / vane
        ctx.fillStyle = sc.accent;
        ctx.beginPath();
        ctx.arc(sc.radius, 0, 8, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.fill();

        ctx.restore();
    }

    // Center hub
    ctx.fillStyle = "#edf2f4";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawGear(cx, cy, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.fillStyle = color;
    ctx.strokeStyle = "#1a1d2e";
    ctx.lineWidth = 2;

    const innerR = radius * 0.78;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
        const a1 = (i * Math.PI * 2) / teeth;
        const a2 = ((i + 0.4) * Math.PI * 2) / teeth;
        const a3 = ((i + 0.5) * Math.PI * 2) / teeth;
        const a4 = ((i + 0.9) * Math.PI * 2) / teeth;

        if (i === 0) ctx.moveTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
        else ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);

        ctx.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
        ctx.lineTo(Math.cos(a3) * radius, Math.sin(a3) * radius);
        ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Axle hole
    ctx.fillStyle = "#1e1e2a";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawMechanism() {
    // Housing frame
    ctx.fillStyle = "#3a3f58";
    ctx.fillRect(mechanism.x - 75, mechanism.y - 45, 155, 115);
    ctx.strokeStyle = "#5c6382";
    ctx.lineWidth = 2;
    ctx.strokeRect(mechanism.x - 75, mechanism.y - 45, 155, 115);

    const colors = ["#9a8c98", "#c9ada7", "#8d99ae"];
    mechanism.gears.forEach((g, idx) => {
        drawGear(
            mechanism.x + g.ox,
            mechanism.y + g.oy,
            g.radius,
            g.teeth,
            g.angle,
            colors[idx % colors.length]
        );
    });

    // Oscillating piston rod attached to primary gear
    const mainGear = mechanism.gears[0];
    const pinX = mechanism.x + Math.cos(mainGear.angle) * 20;
    const pinY = mechanism.y + Math.sin(mainGear.angle) * 20;
    ctx.strokeStyle = "#f2e9e4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(mechanism.x + 95, mechanism.y);
    ctx.stroke();
}

function drawVibratingStrings() {
    // Left and right anchor posts
    ctx.fillStyle = "#5c6382";
    ctx.fillRect(stringSystem.x1 - 6, 165, 12, 315);
    ctx.fillRect(stringSystem.x2 - 6, 175, 12, 305);

    for (const s of stringSystem.strings) {
        const midX = (stringSystem.x1 + stringSystem.x2) / 2;
        const midY = (s.y1 + s.y2) / 2 + Math.sin(s.phase) * s.amplitude;

        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(stringSystem.x1, s.y1);
        ctx.quadraticCurveTo(midX, midY, stringSystem.x2, s.y2);
        ctx.stroke();
    }
}

function drawMovableBridge() {
    ctx.save();
    ctx.translate(bridge.pivotX, bridge.pivotY);
    ctx.rotate(bridge.angle);

    // Bridge deck
    ctx.fillStyle = "#b5838d";
    ctx.fillRect(0, -10, bridge.length, 14);
    ctx.strokeStyle = "#6d6875";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -10, bridge.length, 14);

    // Guardrail posts
    ctx.strokeStyle = "#e5989b";
    ctx.lineWidth = 2;
    for (let x = 20; x < bridge.length; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x, -24);
        ctx.stroke();
    }

    ctx.restore();

    // Suspension cable from left post to bridge tip
    const tipX = bridge.pivotX + Math.cos(bridge.angle) * (bridge.length - 12);
    const tipY = bridge.pivotY + Math.sin(bridge.angle) * (bridge.length - 12) - 10;
    ctx.strokeStyle = "rgba(229, 152, 155, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bridge.pivotX, bridge.pivotY - 95);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
}

function drawHUD() {
    ctx.fillStyle = "rgba(237, 242, 244, 0.75)";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`Wind: ${env.wind.toFixed(1)}  |  [←/→] Wind  |  [Space] Bridge  |  Click strings to pluck`, 16, 26);
}

function render() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    drawBackground();
    drawWindParticles();
    drawVibratingStrings();
    drawTerrain();
    drawMechanism();
    sculptures.forEach(drawKineticSculpture);
    drawMovableBridge();
    drawHUD();
}

function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
}

let lastTime = 0;
function init() {
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

init();
