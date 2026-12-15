// Shared board: the server refuses longer strokes and bigger preview packets
export const MAX_STROKE_POINTS = 5000;
export const MAX_PREVIEW_POINTS = 200;
export const PREVIEW_EVERY_MS = 50;

// crypto.randomUUID only exists on https pages and localhost: an http page
// opened from another machine builds the v4 UUID itself
export function newId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function makeCanvas(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

// Draws a stroke the way line() draws it live: round segments as thick as
// size times the mean pressure of their two ends, a dot for the first point
function traceStroke(ctx, { tool, color, size, points }) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color ?? "#000";
    ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
    let prev = points[0];
    for (const p of points) {
        ctx.lineWidth = size * Math.max(0.05, (prev[2] + p[2]) / 2);
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1]);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
        prev = p;
    }
}

// A see-through pen stroke is traced on the scratch sheet, then laid down
// once with its opacity, like the live canvas: otherwise overlapping
// segments come out darker. Only its bounding box is touched, so replaying
// thousands of strokes stays fast.
export function paintStroke(ctx, stroke, scratch) {
    const opacity = stroke.opacity ?? 1;
    if (stroke.tool === "eraser" || opacity >= 1) {
        traceStroke(ctx, stroke);
    } else {
        const pad = stroke.size / 2 + 2;
        const xs = stroke.points.map((p) => p[0]);
        const ys = stroke.points.map((p) => p[1]);
        const x = Math.max(0, Math.floor(Math.min(...xs) - pad));
        const y = Math.max(0, Math.floor(Math.min(...ys) - pad));
        const w = Math.min(scratch.width, Math.ceil(Math.max(...xs) + pad)) - x;
        const h = Math.min(scratch.height, Math.ceil(Math.max(...ys) + pad)) - y;
        if (w > 0 && h > 0) {
            const s = scratch.getContext("2d");
            s.clearRect(x, y, w, h);
            traceStroke(s, stroke);
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = opacity;
            ctx.drawImage(scratch, x, y, w, h, x, y, w, h);
        }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
}

// Replays strokes in list order: an eraser only removes what came before it
export function paintStrokes(canvas, strokes, scratch) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of strokes) paintStroke(ctx, stroke, scratch);
}