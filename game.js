const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

let lastTime = 0;

/**
 * Update game state.
 * @param {number} dt - Delta time in seconds since the last frame.
 */
function update(dt) {
    // Game logic will go here
}

/**
 * Render the current frame to the canvas.
 */
function render() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Background
    ctx.fillStyle = "#1e1e2a";
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Placeholder status text
    ctx.fillStyle = "#8a8aa8";
    ctx.font = "20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Canvas Initialized — Ready", GAME_WIDTH / 2, GAME_HEIGHT / 2);
}

/**
 * Main game loop driven by requestAnimationFrame.
 * @param {number} timestamp - High-resolution timestamp from requestAnimationFrame.
 */
function gameLoop(timestamp) {
    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
}

function init() {
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

init();
