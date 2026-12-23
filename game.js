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

// Platforms
const platforms = [
    { x: 0, y: 480, w: 315, h: 120, trim: "#4a4e69", body: "#2b2d42" },
    { x: 495, y: 480, w: 305, h: 120, trim: "#4a4e69", body: "#2b2d42" },
    { x: 80, y: 340, w: 150, h: 18, trim: "#6c757d", body: "#343a40" },
    { x: 560, y: 320, w: 160, h: 18, trim: "#6c757d", body: "#343a40" }
];

// Monochord mechanisms (soundboxes + tuning pegs + bridges)
const monochords = [
    {
        x: 345,
        y: 160,
        w: 220,
        h: 22,
        pegCount: 3,
        label: "MONOCHORD-A"
    },
    {
        x: 575,
        y: 298,
        w: 130,
        h: 20,
        pegCount: 2,
        label: "MONOCHORD-B"
    }
];

// Vibrating strings attached to monochords / anchor posts
const stringSystem = {
    strings: [
        { x1: 355, y1: 185, x2: 555, y2: 185, bridgeT: 0.35, amplitude: 0, phase: 0, freq: 18, color: "#9bf6ff" },
        { x1: 355, y1: 205, x2: 555, y2: 205, bridgeT: 0.55, amplitude: 0, phase: 1.2, freq: 22, color: "#a0c4ff" },
        { x1: 355, y1: 225, x2: 555, y2: 225, bridgeT: 0.72, amplitude: 0, phase: 2.4, freq: 26, color: "#bdb2ff" },
        { x1: 585, y1: 278, x2: 695, y2: 278, bridgeT: 0.5, amplitude: 0, phase: 0.6, freq: 20, color: "#ffd6a5" }
    ]
};

// Interactive switches (lever / pressure pad)
const switches = [
    { x: 265, y: 480, w: 32, h: 10, active: false, type: "pad", color: "#06d6a0" },
    { x: 525, y: 480, w: 24, h: 28, active: true, type: "lever", color: "#ffd166" }
];

// Reflective mirrors
const mirrors = [
    { x: 155, y: 315, length: 48, angle: -Math.PI / 4, tint: "#a8dadc" },
    { x: 640, y: 445, length: 52, angle: Math.PI / 5, tint: "#a8dadc" }
];

// Wind-powered kinetic sculptures
const sculptures = [
    {
        x: 115,
        y: 220,
        poleHeight: 120,
        blades: 6,
        radius: 48,
        angle: 0,
        direction: 1,
        accent: "#6ec6ff"
    },
    {
        x: 715,
        y: 250,
        poleHeight: 230,
        blades: 8,
        radius: 44,
        angle: 0.5,
        direction: -1,
        accent: "#ffd166"
    }
];

// Mechanical gear & momentum-crank structure
const mechanism = {
    x: 210,
    y: 415,
    momentum: 0,
    maxMomentum: 6,
    gears: [
        { ox: 0, oy: 0, radius: 30, teeth: 12, angle: 0, ratio: 1 },
        { ox: 48, oy: -20, radius: 20, teeth: 8, angle: 0.3, ratio: -1.5 },
        { ox: -42, oy: 22, radius: 24, teeth: 10, angle: 0.1, ratio: -1.2 }
    ]
};

// Movable drawbridge spanning the central chasm
const bridge = {
    pivotX: 310,
    pivotY: 480,
    length: 185,
    angle: 0,
    targetAngle: 0,
    isOpen: false
};

// Player character
const player = {
    startX: 60,
    startY: 438,
    x: 60,
    y: 438,
    width: 26,
    height: 42,
    vx: 0,
    vy: 0,
    speed: 220,
    jumpForce: -470,
    gravity: 1150,
    onGround: false,
    facing: 1,
    state: "idle", // "idle" | "run" | "jump"
    animTime: 0
};

const keys = {};
let dropThroughTimer = 0;

// Mouse drag state for mechanical components
let selectedComponent = null;
let hoveredComponent = null;
let dragOffsetX = 0;
let dragOffsetY = 0;

function getCanvasMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (e.clientX - rect.left) * (GAME_WIDTH / rect.width),
        y: (e.clientY - rect.top) * (GAME_HEIGHT / rect.height)
    };
}

function findComponentAt(mx, my) {
    // Check string mechanical bridges first
    for (const s of stringSystem.strings) {
        const bx = s.x1 + (s.x2 - s.x1) * s.bridgeT;
        const by = s.y1 + (s.y2 - s.y1) * s.bridgeT;
        if (Math.hypot(mx - bx, my - by) < 12) {
            return { type: "stringBridge", ref: s };
        }
    }
    // Check mirrors
    for (const mir of mirrors) {
        if (Math.hypot(mx - mir.x, my - mir.y) < 30) {
            return { type: "mirror", ref: mir };
        }
    }
    // Check kinetic sculptures (hub)
    for (const sc of sculptures) {
        if (Math.hypot(mx - sc.x, my - sc.y) < sc.radius) {
            return { type: "sculpture", ref: sc };
        }
    }
    // Check mechanical gear housing
    if (
        mx >= mechanism.x - 68 &&
        mx <= mechanism.x + 72 &&
        my >= mechanism.y - 42 &&
        my <= mechanism.y + 64
    ) {
        return { type: "mechanism", ref: mechanism };
    }
    return null;
}

// Input handlers
window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "Space") {
        e.preventDefault();
        bridge.isOpen = !bridge.isOpen;
        bridge.targetAngle = bridge.isOpen ? -0.95 : 0;
        switches[0].active = bridge.isOpen;
    } else if (e.code === "ArrowRight") {
        env.baseWind = Math.min(3.5, env.baseWind + 0.3);
    } else if (e.code === "ArrowLeft") {
        env.baseWind = Math.max(-3.5, env.baseWind - 0.3);
    } else if (e.code === "KeyE") {
        switches[1].active = !switches[1].active;
    }
});

window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
});

canvas.addEventListener("mousedown", (e) => {
    const { x: mx, y: my } = getCanvasMousePos(e);
    const hit = findComponentAt(mx, my);
    if (hit) {
        selectedComponent = hit;
        dragOffsetX = mx - hit.ref.x;
        dragOffsetY = my - hit.ref.y;
        canvas.style.cursor = "grabbing";
        return;
    }

    // Pluck strings if not dragging a component
    for (const s of stringSystem.strings) {
        if (mx >= s.x1 && mx <= s.x2) {
            const midY = (s.y1 + s.y2) / 2;
            if (Math.abs(my - midY) < 18) {
                s.amplitude = 14;
            }
        }
    }
});

canvas.addEventListener("mousemove", (e) => {
    const { x: mx, y: my } = getCanvasMousePos(e);
    if (selectedComponent) {
        if (selectedComponent.type === "stringBridge") {
            const s = selectedComponent.ref;
            const t = (mx - s.x1) / (s.x2 - s.x1);
            s.bridgeT = Math.max(0.15, Math.min(0.85, t));
            s.amplitude = Math.max(s.amplitude, 6);
        } else {
            selectedComponent.ref.x = Math.max(40, Math.min(GAME_WIDTH - 40, mx - dragOffsetX));
            selectedComponent.ref.y = Math.max(40, Math.min(GAME_HEIGHT - 40, my - dragOffsetY));
        }
    } else {
        hoveredComponent = findComponentAt(mx, my);
        canvas.style.cursor = hoveredComponent ? "grab" : "default";
    }
});

window.addEventListener("mouseup", () => {
    if (selectedComponent) {
        selectedComponent = null;
        canvas.style.cursor = hoveredComponent ? "grab" : "default";
    }
});

function update(dt) {
    env.time += dt;
    env.windGust = Math.sin(env.time * 0.7) * 0.45 + Math.sin(env.time * 1.9) * 0.2;

    for (const p of windParticles) {
        p.x += env.wind * 95 * p.speedFactor * dt;
        p.y += Math.sin(env.time * 2 + p.x * 0.02) * 10 * dt;
        if (p.x > GAME_WIDTH + 30) p.x = -30;
        if (p.x < -30) p.x = GAME_WIDTH + 30;
    }

    for (const sc of sculptures) {
        sc.angle += env.wind * 1.4 * sc.direction * dt;
    }

    // Momentum-crank mechanism: hold C to crank and build momentum
    if (keys["KeyC"]) {
        mechanism.momentum = Math.min(mechanism.maxMomentum, mechanism.momentum + 4.5 * dt);
    } else {
        mechanism.momentum = Math.max(0, mechanism.momentum - 1.4 * dt);
    }

    const baseGearSpeed = 0.8 + Math.abs(env.wind) * 0.35 + mechanism.momentum * 1.1;
    for (const g of mechanism.gears) {
        g.angle += baseGearSpeed * g.ratio * dt;
    }

    const windExcitation = Math.abs(env.wind) * 0.9 + mechanism.momentum * 1.3;
    for (const s of stringSystem.strings) {
        s.phase += s.freq * dt;
        if (s.amplitude < windExcitation) {
            s.amplitude += (windExcitation - s.amplitude) * 2 * dt;
        } else {
            s.amplitude *= Math.pow(0.25, dt);
        }
    }

    bridge.angle += (bridge.targetAngle - bridge.angle) * Math.min(1, dt * 4);

    updatePlayer(dt);
}

function updatePlayer(dt) {
    // Horizontal movement
    let moveDir = 0;
    if (keys["KeyA"]) moveDir -= 1;
    if (keys["KeyD"]) moveDir += 1;

    player.vx = moveDir * player.speed;
    if (moveDir !== 0) {
        player.facing = moveDir;
    }

    // Up (Jump)
    if (keys["KeyW"] && player.onGround) {
        player.vy = player.jumpForce;
        player.onGround = false;
    }

    // Down (drop through thin platforms or fast-fall)
    if (dropThroughTimer > 0) dropThroughTimer -= dt;
    if (keys["KeyS"]) {
        if (player.onGround) {
            dropThroughTimer = 0.2;
        } else {
            player.vy += player.gravity * 0.6 * dt;
        }
    }

    // Apply gravity
    player.vy += player.gravity * dt;

    // Move X and clamp to canvas bounds
    player.x += player.vx * dt;
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > GAME_WIDTH) player.x = GAME_WIDTH - player.width;

    // Move Y and resolve platform collisions
    const prevBottom = player.y + player.height;
    player.y += player.vy * dt;
    player.onGround = false;

    // Collect solid surfaces (platforms + closed bridge)
    const colliders = [...platforms];
    if (Math.abs(bridge.angle) < 0.12) {
        colliders.push({ x: bridge.pivotX, y: bridge.pivotY - 10, w: bridge.length, h: 14 });
    }

    for (const col of colliders) {
        // Allow dropping through thin elevated platforms when pressing S
        if (dropThroughTimer > 0 && col.h <= 20) continue;

        const withinX = player.x + player.width > col.x && player.x < col.x + col.w;
        const fallingOnto = player.vy >= 0 && prevBottom <= col.y + 6 && player.y + player.height >= col.y;
        if (withinX && fallingOnto) {
            player.y = col.y - player.height;
            player.vy = 0;
            player.onGround = true;
        }
    }

    // Respawn if fallen into chasm
    if (player.y > GAME_HEIGHT + 40) {
        player.x = player.startX;
        player.y = player.startY;
        player.vx = 0;
        player.vy = 0;
    }

    // Update animation state
    if (!player.onGround) {
        player.state = "jump";
    } else if (Math.abs(player.vx) > 5) {
        player.state = "run";
    } else {
        player.state = "idle";
    }
    player.animTime += dt * (player.state === "run" ? 10 : 3);
}

/* ========================
   CANVAS RENDERING SYSTEM
   ======================== */

function renderBackground() {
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

    // Wind particles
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

function renderPlatforms() {
    for (const plat of platforms) {
        ctx.fillStyle = plat.body;
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        ctx.fillStyle = plat.trim;
        ctx.fillRect(plat.x, plat.y, plat.w, 6);
    }

    // Chasm water/mist at bottom
    ctx.fillStyle = "#121624";
    ctx.fillRect(315, 565, 180, 35);
}

function renderMonochords() {
    for (const m of monochords) {
        // Soundbox body
        ctx.fillStyle = "#5c4d42";
        ctx.fillRect(m.x, m.y, m.w, m.h);
        ctx.strokeStyle = "#8d7b68";
        ctx.lineWidth = 2;
        ctx.strokeRect(m.x, m.y, m.w, m.h);

        // Acoustic sound hole
        ctx.fillStyle = "#2b211b";
        ctx.beginPath();
        ctx.arc(m.x + m.w / 2, m.y + m.h / 2, 6, 0, Math.PI * 2);
        ctx.fill();

        // Tuning pegs on left
        ctx.fillStyle = "#d4a373";
        for (let i = 0; i < m.pegCount; i++) {
            ctx.beginPath();
            ctx.arc(m.x + 10 + i * 10, m.y + m.h / 2, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Bridge nut on right
        ctx.fillStyle = "#e9ecef";
        ctx.fillRect(m.x + m.w - 14, m.y - 3, 4, m.h + 6);
    }

    // Support posts for main monochord
    ctx.fillStyle = "#5c6382";
    ctx.fillRect(348, 182, 8, 298);
    ctx.fillRect(554, 182, 8, 298);
}

function renderStrings() {
    for (const s of stringSystem.strings) {
        const bx = s.x1 + (s.x2 - s.x1) * s.bridgeT;
        const by = s.y1 + (s.y2 - s.y1) * s.bridgeT;

        // Left segment (frequency scales inversely with length)
        const leftMidX = (s.x1 + bx) / 2;
        const leftMidY = (s.y1 + by) / 2 + Math.sin(s.phase / Math.max(0.2, s.bridgeT)) * s.amplitude * s.bridgeT;

        // Right segment
        const rightMidX = (bx + s.x2) / 2;
        const rightMidY = (by + s.y2) / 2 - Math.sin(s.phase / Math.max(0.2, 1 - s.bridgeT)) * s.amplitude * (1 - s.bridgeT);

        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.quadraticCurveTo(leftMidX, leftMidY, bx, by);
        ctx.quadraticCurveTo(rightMidX, rightMidY, s.x2, s.y2);
        ctx.stroke();

        // Anchor nodes
        ctx.fillStyle = "#edf2f4";
        ctx.beginPath();
        ctx.arc(s.x1, s.y1, 2.5, 0, Math.PI * 2);
        ctx.arc(s.x2, s.y2, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Movable mechanical bridge saddle
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#1d3557";
        ctx.lineWidth = 1.5;
        ctx.fillRect(bx - 4, by - 7, 8, 14);
        ctx.strokeRect(bx - 4, by - 7, 8, 14);
    }
}

function renderSwitches() {
    for (const sw of switches) {
        if (sw.type === "pad") {
            ctx.fillStyle = "#495057";
            ctx.fillRect(sw.x - sw.w / 2, sw.y - 6, sw.w, 6);
            ctx.fillStyle = sw.active ? sw.color : "#e63946";
            ctx.fillRect(sw.x - sw.w / 2 + 4, sw.y - (sw.active ? 8 : 11), sw.w - 8, 4);
        } else if (sw.type === "lever") {
            // Base
            ctx.fillStyle = "#495057";
            ctx.fillRect(sw.x - 10, sw.y - 8, 20, 8);

            // Lever arm
            const tilt = sw.active ? 0.45 : -0.45;
            ctx.save();
            ctx.translate(sw.x, sw.y - 8);
            ctx.rotate(tilt);
            ctx.strokeStyle = "#adb5bd";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -22);
            ctx.stroke();

            ctx.fillStyle = sw.active ? sw.color : "#e63946";
            ctx.beginPath();
            ctx.arc(0, -22, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }
}

function renderMirrors() {
    for (const mir of mirrors) {
        // Pedestal mount
        ctx.strokeStyle = "#6c757d";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mir.x, mir.y);
        ctx.lineTo(mir.x, mir.y + 25);
        ctx.stroke();

        // Mirror surface
        ctx.save();
        ctx.translate(mir.x, mir.y);
        ctx.rotate(mir.angle);

        // Backing
        ctx.fillStyle = "#343a40";
        ctx.fillRect(-mir.length / 2, -4, mir.length, 8);

        // Reflective glass face
        ctx.fillStyle = mir.tint;
        ctx.fillRect(-mir.length / 2, -4, mir.length, 3);

        // Specular highlight
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-mir.length / 3, -2.5);
        ctx.lineTo(mir.length / 4, -2.5);
        ctx.stroke();

        ctx.restore();
    }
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

    ctx.fillStyle = "#1e1e2a";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function renderMechanisms() {
    ctx.fillStyle = "#3a3f58";
    ctx.fillRect(mechanism.x - 68, mechanism.y - 42, 140, 106);
    ctx.strokeStyle = "#5c6382";
    ctx.lineWidth = 2;
    ctx.strokeRect(mechanism.x - 68, mechanism.y - 42, 140, 106);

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

    const mainGear = mechanism.gears[0];
    const pinX = mechanism.x + Math.cos(mainGear.angle) * 18;
    const pinY = mechanism.y + Math.sin(mainGear.angle) * 18;
    ctx.strokeStyle = "#f2e9e4";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(mechanism.x + 86, mechanism.y);
    ctx.stroke();
}

function renderSculptures() {
    for (const sc of sculptures) {
        ctx.strokeStyle = "#8d99ae";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(sc.x, sc.y + sc.poleHeight);
        ctx.stroke();

        ctx.save();
        ctx.translate(sc.x, sc.y);
        ctx.rotate(sc.angle);

        for (let i = 0; i < sc.blades; i++) {
            const a = (i * Math.PI * 2) / sc.blades;
            ctx.save();
            ctx.rotate(a);

            ctx.strokeStyle = "#edf2f4";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(sc.radius, 0);
            ctx.stroke();

            ctx.fillStyle = sc.accent;
            ctx.beginPath();
            ctx.arc(sc.radius, 0, 7, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.fill();

            ctx.restore();
        }

        ctx.fillStyle = "#edf2f4";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

function renderBridge() {
    ctx.save();
    ctx.translate(bridge.pivotX, bridge.pivotY);
    ctx.rotate(bridge.angle);

    ctx.fillStyle = "#b5838d";
    ctx.fillRect(0, -10, bridge.length, 14);
    ctx.strokeStyle = "#6d6875";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -10, bridge.length, 14);

    ctx.strokeStyle = "#e5989b";
    ctx.lineWidth = 2;
    for (let x = 20; x < bridge.length; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x, -24);
        ctx.stroke();
    }

    ctx.restore();

    const tipX = bridge.pivotX + Math.cos(bridge.angle) * (bridge.length - 12);
    const tipY = bridge.pivotY + Math.sin(bridge.angle) * (bridge.length - 12) - 10;
    ctx.strokeStyle = "rgba(229, 152, 155, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bridge.pivotX, bridge.pivotY - 95);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
}

function renderPlayer() {
    const cx = player.x + player.width / 2;
    const bottomY = player.y + player.height;
    const bob = player.state === "idle" ? Math.sin(player.animTime) * 1.5 : 0;
    const legSwing = player.state === "run" ? Math.sin(player.animTime) * 7 : 0;

    ctx.save();

    // Wind-reactive scarf
    ctx.strokeStyle = "#e63946";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, player.y + 15 + bob);
    const scarfTipX = cx - player.facing * 12 + env.wind * 5;
    const scarfTipY = player.y + 18 + bob + Math.sin(env.time * 8) * 2;
    ctx.lineTo(scarfTipX, scarfTipY);
    ctx.stroke();

    // Legs
    ctx.strokeStyle = "#edf2f4";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 3, player.y + 28 + bob);
    ctx.lineTo(cx - 4 + legSwing, bottomY);
    ctx.moveTo(cx + 3, player.y + 28 + bob);
    ctx.lineTo(cx + 4 - legSwing, bottomY);
    ctx.stroke();

    // Torso
    ctx.fillStyle = "#457b9d";
    ctx.fillRect(cx - 7, player.y + 13 + bob, 14, 16);

    // Head
    ctx.fillStyle = "#f1faee";
    ctx.beginPath();
    ctx.arc(cx, player.y + 8 + bob, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Eye facing direction
    ctx.fillStyle = "#1d3557";
    ctx.beginPath();
    ctx.arc(cx + player.facing * 3.5, player.y + 7 + bob, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function renderSelectionHighlight() {
    const active = selectedComponent || hoveredComponent;
    if (!active) return;

    ctx.save();
    ctx.strokeStyle = selectedComponent ? "#ffd166" : "rgba(255, 209, 102, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);

    if (active.type === "mirror") {
        ctx.beginPath();
        ctx.arc(active.ref.x, active.ref.y, 32, 0, Math.PI * 2);
        ctx.stroke();
    } else if (active.type === "sculpture") {
        ctx.beginPath();
        ctx.arc(active.ref.x, active.ref.y, active.ref.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
    } else if (active.type === "mechanism") {
        ctx.strokeRect(active.ref.x - 72, active.ref.y - 46, 148, 114);
    } else if (active.type === "stringBridge") {
        const s = active.ref;
        const bx = s.x1 + (s.x2 - s.x1) * s.bridgeT;
        const by = s.y1 + (s.y2 - s.y1) * s.bridgeT;
        ctx.beginPath();
        ctx.arc(bx, by, 12, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
}

function renderHUD() {
    ctx.fillStyle = "rgba(237, 242, 244, 0.78)";
    ctx.font = "13px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
        `Wind: ${env.wind.toFixed(1)}  |  Crank: ${mechanism.momentum.toFixed(1)} [Hold C]  |  [W/A/S/D] Move  |  [Space] Bridge  |  Drag bridges/gears/mirrors`,
        16,
        26
    );
}

function render() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    renderBackground();
    renderPlatforms();
    renderMonochords();
    renderStrings();
    renderMechanisms();
    renderSculptures();
    renderMirrors();
    renderSwitches();
    renderBridge();
    renderSelectionHighlight();
    renderPlayer();
    renderHUD();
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
