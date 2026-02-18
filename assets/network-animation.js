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

document.addEventListener('DOMContentLoaded', function() {
    const canvas = document.getElementById('bg');
    if (!canvas) {
        console.error('Canvas element with id "bg" not found');
        return;
    }
    const ctx = canvas.getContext('2d');

    let w, h, dpr;

    function resize() {
        dpr = window.devicePixelRatio || 1;
        w = window.innerWidth;
        h = window.innerHeight;

        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    window.addEventListener('resize', resize);
    resize();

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

            this.life = 0;          // 0 → 1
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

    function animate() {
        requestAnimationFrame(animate);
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

        /* ----- Connections ----- */

        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {

                const a1 = nodes[i].alpha;
                const a2 = nodes[j].alpha;

                if (a1 < 0.3 || a2 < 0.3) continue;

                const dx = (nodes[i].x - nodes[j].x) * w;
                const dy = (nodes[i].y - nodes[j].y) * h;
                const dist = Math.hypot(dx, dy);

                if (dist < MAX_DIST) {
                    const a = (1 - dist / MAX_DIST) * a1 * a2;
                    ctx.strokeStyle = `rgba(${LINE_COLOR}, ${a * 0.25})`;
                    ctx.beginPath();
                    ctx.moveTo(nodes[i].x * w, nodes[i].y * h);
                    ctx.lineTo(nodes[j].x * w, nodes[j].y * h);
                    ctx.stroke();
                }
            }
        }

        /* ----- Nodes ----- */

        for (let i = nodes.length - 1; i >= 0; i--) {
            const n = nodes[i];
            n.step(timeFactor);

            if (n.life <= 0) {
                nodes.splice(i, 1);
                continue;
            }

            ctx.fillStyle = `rgba(${NODE_COLOR}, ${0.9 * n.alpha})`;
            ctx.beginPath();
            ctx.arc(n.x * w, n.y * h, n.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    animate();
});