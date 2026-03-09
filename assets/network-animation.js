/**
 * Network Animation
 * Creates an animated network of nodes with connecting lines
 *
 * CONFIGURATION - Adjust these values to customize the animation:
 */

const BASE_DENSITY = 150 / (1920 * 1080);  // Node density (higher = more nodes)
const MAX_DIST = 170;                       // Maximum distance for connections between nodes
const NODE_COLOR = '180, 255, 220';         // RGB values for node dots
const LINE_COLOR = '120, 255, 200';         // RGB values for connection lines

/* ========================================== */
/* DO NOT EDIT BELOW THIS LINE               */
/* ========================================== */

document.addEventListener('DOMContentLoaded', function () {
    const canvas = document.getElementById('bg');
    if (!canvas) {
        console.error('Canvas element with id "bg" not found');
        return;
    }
    const ctx = canvas.getContext('2d');

    let w, h, dpr;

    /* ---------- Spatial grid ----------
     * The canvas is divided into cells of size CELL_SIZE.
     * Each node is placed into the cell matching its position.
     * When drawing connections, each node only checks nodes in its
     * own cell and the 8 surrounding cells — instead of every other node.
     * This reduces connection checks from O(n²) to roughly O(n).
     */
    const CELL_SIZE = MAX_DIST; // one cell = one max-connection-distance
    let gridCols, gridRows, grid;

    function buildGrid() {
        gridCols = Math.ceil(w / CELL_SIZE) + 1;
        gridRows = Math.ceil(h / CELL_SIZE) + 1;
        grid = new Array(gridCols * gridRows);
        for (let i = 0; i < grid.length; i++) grid[i] = [];
    }

    function clearGrid() {
        for (let i = 0; i < grid.length; i++) grid[i].length = 0;
    }

    function populateGrid() {
        for (const n of nodes) {
            const col = Math.floor((n.x * w) / CELL_SIZE);
            const row = Math.floor((n.y * h) / CELL_SIZE);
            // clamp to grid bounds
            const c = Math.max(0, Math.min(gridCols - 1, col));
            const r = Math.max(0, Math.min(gridRows - 1, row));
            grid[r * gridCols + c].push(n);
        }
    }

    function resize() {
        dpr = window.devicePixelRatio || 1;
        w = window.innerWidth;
        h = window.innerHeight;

        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        buildGrid();
    }

    window.addEventListener('resize', resize);
    resize();

    /* ---------- Frame rate cap ----------
     * Targeting 30fps. requestAnimationFrame fires at the display
     * refresh rate (often 60fps or higher); we skip frames to stay
     * near the target, halving CPU/GPU work with no visible quality loss
     * for a slow-moving ambient animation like this one.
     */
    const TARGET_FPS = 30;
    const FRAME_INTERVAL = 1000 / TARGET_FPS;
    let lastFrameTime = 0;

    /* ---------- Density control ---------- */

    const ADD_RATE = 1;
    const REMOVE_RATE = 1;

    function targetNodeCount() {
        return Math.round(w * h * BASE_DENSITY);
    }

    /* ---------- Simulation parameters ---------- */

    const nodes = [];

    /* ---------- Easing ---------- */

    function easeInOutSine(x) {
        return -(Math.cos(Math.PI * x) - 1) / 2;
    }

    /* ---------- Node ---------- */

    class Node {
        constructor() {
            this.x = Math.random();
            this.y = Math.random();
            this.vx = (Math.random() - 0.5) * 0.0008;
            this.vy = (Math.random() - 0.5) * 0.0008;
            this.r = 2 + Math.random() * 1.5;

            this.life = 0;      // 0 → 1
            this.retiring = false;
        }

        step(tf) {
            this.x += this.vx * tf;
            this.y += this.vy * tf;

            if (this.x < 0 || this.x > 1) this.vx *= -1;
            if (this.y < 0 || this.y > 1) this.vy *= -1;

            if (!this.retiring && this.life < 1) {
                this.life = Math.min(1, this.life + 0.015);
            }

            if (this.retiring) {
                this.life -= 0.03;
            }
        }

        get alpha() {
            return easeInOutSine(Math.max(0, Math.min(1, this.life)));
        }
    }

    /* ---------- Initial population ---------- */

    for (let i = 0; i < targetNodeCount(); i++) {
        const n = new Node();
        n.life = 1;
        nodes.push(n);
    }

    /* ---------- Timing ---------- */

    let t = 0;

    /* ---------- Animation ---------- */

    function animate(timestamp) {
        requestAnimationFrame(animate);

        // Skip this frame if not enough time has elapsed (30fps cap)
        const elapsed = timestamp - lastFrameTime;
        if (elapsed < FRAME_INTERVAL) return;
        // Snap lastFrameTime forward by the interval (keeps cadence stable)
        lastFrameTime = timestamp - (elapsed % FRAME_INTERVAL);

        ctx.clearRect(0, 0, w, h);

        t += 0.002;
        const phase = (Math.sin(t) + 1) / 2;
        const timeFactor = easeInOutSine(phase) * 2 - 1;

        /* ----- Density management ----- */

        const desired = targetNodeCount();

        if (nodes.length < desired) {
            for (let i = 0; i < ADD_RATE; i++) {
                nodes.push(new Node());
            }
        }

        if (nodes.length > desired) {
            let marked = 0;
            for (const n of nodes) {
                if (!n.retiring && marked < REMOVE_RATE) {
                    n.retiring = true;
                    marked++;
                }
            }
        }

        /* ----- Step nodes & remove dead ones ----- */

        for (let i = nodes.length - 1; i >= 0; i--) {
            const n = nodes[i];
            n.step(timeFactor);
            if (n.life <= 0) {
                nodes.splice(i, 1);
            }
        }

        /* ----- Rebuild spatial grid each frame ----- */

        clearGrid();
        populateGrid();

        /* ----- Connections via spatial grid ----- */
        // For each node, only check nodes in its own cell and the 8 neighbours.
        // We track pairs with a Set so each pair is only drawn once.
        const drawn = new Set();

        for (const n1 of nodes) {
            const a1 = n1.alpha;
            if (a1 < 0.3) continue;

            const col = Math.max(0, Math.min(gridCols - 1, Math.floor((n1.x * w) / CELL_SIZE)));
            const row = Math.max(0, Math.min(gridRows - 1, Math.floor((n1.y * h) / CELL_SIZE)));

            for (let dr = -1; dr <= 1; dr++) {
                const nr = row + dr;
                if (nr < 0 || nr >= gridRows) continue;

                for (let dc = -1; dc <= 1; dc++) {
                    const nc = col + dc;
                    if (nc < 0 || nc >= gridCols) continue;

                    const cell = grid[nr * gridCols + nc];

                    for (const n2 of cell) {
                        if (n2 === n1) continue;

                        // Use pointer comparison via indexOf to build a unique pair key.
                        // Since nodes is a stable array, indexOf gives a reliable index.
                        const i1 = nodes.indexOf(n1);
                        const i2 = nodes.indexOf(n2);
                        const key = i1 < i2 ? (i1 << 16 | i2) : (i2 << 16 | i1);
                        if (drawn.has(key)) continue;
                        drawn.add(key);

                        const a2 = n2.alpha;
                        if (a2 < 0.3) continue;

                        const dx = (n1.x - n2.x) * w;
                        const dy = (n1.y - n2.y) * h;
                        const dist = Math.hypot(dx, dy);

                        if (dist < MAX_DIST) {
                            const a = (1 - dist / MAX_DIST) * a1 * a2;
                            ctx.strokeStyle = `rgba(${LINE_COLOR}, ${a * 0.25})`;
                            ctx.beginPath();
                            ctx.moveTo(n1.x * w, n1.y * h);
                            ctx.lineTo(n2.x * w, n2.y * h);
                            ctx.stroke();
                        }
                    }
                }
            }
        }

        /* ----- Draw nodes ----- */

        for (const n of nodes) {
            ctx.fillStyle = `rgba(${NODE_COLOR}, ${0.9 * n.alpha})`;
            ctx.beginPath();
            ctx.arc(n.x * w, n.y * h, n.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    requestAnimationFrame(animate);
});