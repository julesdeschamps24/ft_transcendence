import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Colorful, hsvaToHex } from "@uiw/react-color";
import resetIcon from "../../imgs/reset.png";
import penIcon from "../../imgs/stylo.png";
import arrowIcon from "../../imgs/fleche.png";
import eraserIcon from "../../imgs/effaceur.png";
import opacityIcon from "../../imgs/opacite.png";
import sizeDraw from "../../imgs/size.png";

// Shared board: the server refuses longer strokes and bigger preview packets
const MAX_STROKE_POINTS = 5000;
const MAX_PREVIEW_POINTS = 200;
const PREVIEW_EVERY_MS = 50;

// crypto.randomUUID only exists on https pages and localhost: an http page
// opened from another machine builds the v4 UUID itself
function newId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function makeCanvas(width, height) {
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
function paintStroke(ctx, stroke, scratch) {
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
function paintStrokes(canvas, strokes, scratch) {
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of strokes) paintStroke(ctx, stroke, scratch);
}

// Shared board mode starts when onStrokeEnd is given: the server then owns
// the strokes. Finished strokes go to onStrokeEnd and stay on top as pending
// until the parent calls addStroke or dropPreview; onUndo and onClear
// replace the local history. Without these props nothing changes.
const DrawingCanvas = forwardRef(function DrawingCanvas({
    players, myId,
    // sheet size in canvas pixels; a shared board passes the server's units
    width = 540, height = 540,
    onStrokeEnd, onStrokePreview, onStrokeCancel, onUndo, onClear,
}, ref) {
    // dimensions, player layers
    const W = width, H = height;
    const shared = Boolean(onStrokeEnd);
    const stageRef = useRef(null);
    const layerRefs =  useRef({});
    const activeCanvas = () => layerRefs.current[myId];
    const myIndex = players.findIndex((p) => p.id === myId);

    // viewport
    const viewportRef = useRef(null);
    const panStart = useRef(null);
    const [spaceHeld, setSpaceHeld] = useState(false);
    const [view, setView] = useState({ x: 0, y: 0, z: 1 });

    // touch controls
    const pointers = useRef(new Map());
    const gesture = useRef(null);

    // history
    const last = useRef(null);
    const history = useRef([]);

    // tools
    const [tool, setTool] = useState("pen");
    const [size, setSize] = useState(4);
    const [opacity, setOpacity] = useState(1);
    const liveRef = useRef(null);

    // shared board: the server's strokes in order, the strokes still being
    // drawn (others' previews, and ours waiting for an answer) by key, and
    // the local stroke in progress with how many of its points went out
    const strokesRef = useRef([]);
    const previewsRef = useRef(new Map());
    const strokeRef = useRef(null);
    const sentRef = useRef(0);
    const timers = useRef({ preview: null, frame: 0 });
    // The saved strokes are painted once on their own sheet: replaying them
    // all at every preview packet would be too slow
    const sheets = useMemo(() => ({ saved: makeCanvas(W, H), scratch: makeCanvas(W, H) }), [W, H]);

    // Shared board: the visible layer is the saved strokes, then the pending
    // ones, then our eraser stroke in progress (it erases the layer itself)
    const compose = useCallback(() => {
        cancelAnimationFrame(timers.current.frame);
        timers.current.frame = 0;
        const canvas = layerRefs.current[myId];
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(sheets.saved, 0, 0);
        for (const preview of previewsRef.current.values()) paintStroke(ctx, preview, sheets.scratch);
        if (strokeRef.current?.tool === "eraser") paintStroke(ctx, strokeRef.current, sheets.scratch);
    }, [W, H, myId, sheets]);

    useImperativeHandle(ref, () => {
        // Messages can come faster than frames: one repaint per frame
        const redraw = () => {
            if (!timers.current.frame) timers.current.frame = requestAnimationFrame(compose);
        };
        const repaintSaved = () => {
            paintStrokes(sheets.saved, strokesRef.current, sheets.scratch);
            redraw();
        };
        return {
            exportImage: () => {
                const output = document.createElement("canvas");
                output.width = W;
                output.height = H;
                const context = output.getContext("2d");
                context.fillStyle = "#fff";
                context.fillRect(0, 0, W, H);
                Object.values(layerRefs.current).forEach((canvas) => {
                    if (canvas) context.drawImage(canvas, 0, 0);
                });
                return new Promise((resolve) => output.toBlob(resolve, "image/png"));
            },
            // The methods below are for a shared board.
            // After a (re)join: the others' previews may be stale, our
            // strokes waiting for an answer stay
            loadStrokes: (strokes) => {
                strokesRef.current = [...strokes];
                for (const [key, preview] of previewsRef.current) {
                    if (preview.authorId) previewsRef.current.delete(key);
                }
                repaintSaved();
            },
            // A saved stroke goes at the end of the list and replaces its preview
            addStroke: (stroke, previewKey) => {
                if (previewKey) previewsRef.current.delete(previewKey);
                // Already there if it was saved just before a rejoin
                if (!strokesRef.current.some((s) => s.id === stroke.id)) {
                    strokesRef.current.push(stroke);
                    paintStroke(sheets.saved.getContext("2d"), stroke, sheets.scratch);
                }
                redraw();
            },
            // Adds the next points of someone's stroke in progress
            previewStroke: (key, packet) => {
                const preview = previewsRef.current.get(key);
                if (preview) {
                    preview.points.push(...packet.points);
                } else {
                    previewsRef.current.set(key, { ...packet, points: [...packet.points] });
                }
                redraw();
            },
            dropPreview: (key) => {
                if (previewsRef.current.delete(key)) redraw();
            },
            // Someone who left will never finish their stroke
            keepPreviewsOf: (authorIds) => {
                const present = new Set(authorIds);
                for (const [key, preview] of previewsRef.current) {
                    if (preview.authorId && !present.has(preview.authorId)) previewsRef.current.delete(key);
                }
                redraw();
            },
            removeStroke: (strokeId) => {
                const before = strokesRef.current.length;
                strokesRef.current = strokesRef.current.filter((s) => s.id !== strokeId);
                if (strokesRef.current.length !== before) repaintSaved();
            },
            clearStrokes: () => {
                strokesRef.current = [];
                repaintSaved();
            },
        };
    }, [H, W, compose, sheets]);

    useEffect(() => {
        const pending = timers.current;
        return () => {
            clearTimeout(pending.preview);
            cancelAnimationFrame(pending.frame);
        };
    }, []);

    // colors
    const [hsva, setHsva] = useState({ h: 0, s: 0, v: 0, a: 1 });
    const color = hsvaToHex(hsva);
    const colorSwatches = [
        { hex: "#111827", hsva: { h: 220, s: 29, v: 15, a: 1 } },
        { hex: "#ef4444", hsva: { h: 0, s: 71, v: 94, a: 1 } },
        { hex: "#f59e0b", hsva: { h: 38, s: 93, v: 96, a: 1 } },
        { hex: "#22c55e", hsva: { h: 142, s: 83, v: 77, a: 1 } },
        { hex: "#3b82f6", hsva: { h: 217, s: 76, v: 96, a: 1 } },
        { hex: "#a855f7", hsva: { h: 271, s: 67, v: 97, a: 1 } },
    ];

    const selectColor = (nextColor) => setHsva(nextColor.hsva);

    const clampView = ({ x, y, z }) => {
        const viewport = viewportRef.current;
        if (!viewport) return { x, y, z };

        const { width, height } = viewport.getBoundingClientRect();
        const zoom = Math.max(1, Math.min(8, z));
        return {
            z: zoom,
            // At 100%, the sheet fills the viewport. At higher zoom levels,
            // keep its edges covering the viewport while overflow stays hidden.
            x: Math.min(0, Math.max(width * (1 - zoom), x)),
            y: Math.min(0, Math.max(height * (1 - zoom), y)),
        };
    };

    const pos = (e) => {
        
        const r = stageRef.current.getBoundingClientRect();
        return [
            ((e.clientX - r.left) * W) / r.width,
            ((e.clientY - r.top) * H) / r.height,
            e.pointerType === "pen" ? e.pressure : 1,
        ];
    };

    // On a shared board, a point as the server stores it: a tenth of a unit,
    // a hundredth of pressure, at most one sheet away from the sheet
    const point = (e) => {
        const [x, y, p] = pos(e);
        if (!shared) return [x, y, p];
        return [
            Math.round(Math.min(2 * W, Math.max(-W, x)) * 10) / 10,
            Math.round(Math.min(2 * H, Math.max(-H, y)) * 10) / 10,
            Math.round(p * 100) / 100,
        ];
    };

    // Shared board: the others see the points not sent yet every 50 ms
    const sendPreview = () => {
        timers.current.preview = null;
        const stroke = strokeRef.current;
        if (!stroke) return;
        const { points, ...fields } = stroke;
        while (sentRef.current < points.length) {
            const next = points.slice(sentRef.current, sentRef.current + MAX_PREVIEW_POINTS);
            sentRef.current += next.length;
            onStrokePreview({ ...fields, points: next });
        }
    };

    const schedulePreview = () => {
        if (onStrokePreview && !timers.current.preview) {
            timers.current.preview = setTimeout(sendPreview, PREVIEW_EVERY_MS);
        }
    };

    // The eraser has no color nor opacity, as the server wants it
    const startStroke = (p) => {
        strokeRef.current = tool === "eraser"
            ? { previewId: newId(), tool, size, points: [p] }
            : { previewId: newId(), tool, color, size, opacity, points: [p] };
        sentRef.current = 0;
        schedulePreview();
    };

    const trackPoint = (p) => {
        strokeRef.current.points.push(p);
        // The server refuses longer strokes: end this one, go on with a new one
        if (strokeRef.current.points.length >= MAX_STROKE_POINTS) {
            finishStroke();
            startStroke(p);
        }
        schedulePreview();
    };

    const stopStroke = () => {
        const stroke = strokeRef.current;
        strokeRef.current = null;
        clearTimeout(timers.current.preview);
        timers.current.preview = null;
        const live = liveRef.current;
        live.getContext("2d").clearRect(0, 0, live.width, live.height);
        return stroke;
    };

    const finishStroke = () => {
        const stroke = stopStroke();
        if (!stroke) return;
        // Stays on top until the parent calls addStroke or dropPreview
        previewsRef.current.set(stroke.previewId, stroke);
        compose();
        onStrokeEnd(stroke);
    };

    const dropStroke = () => {
        const stroke = stopStroke();
        if (!stroke) return;
        // Takes an eraser stroke in progress off the layer
        compose();
        onStrokeCancel?.(stroke.previewId);
    };

    const line = (a, b) => {
        const eraser = tool === "eraser";
        const ctx = (eraser ? activeCanvas() : liveRef.current).getContext("2d");
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = size * Math.max(0.05, (a[2] + b[2]) / 2);
        ctx.strokeStyle = color;
        ctx.globalCompositeOperation = eraser ? "destination-out" : "source-over";
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
    };

    const twoFingers = () => {
        const [a, b] = Array.from(pointers.current.values());
        const r = viewportRef.current.getBoundingClientRect();
        return {
            dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
            mx: (a.x + b.x) / 2 - r.left,
            my: (a.y + b.y) / 2 - r.top,
        };
    };

    const cancelStroke = () => {
        if (!last.current)
            return;
        last.current = null;
        const live = liveRef.current;
        live.getContext("2d").clearRect(0, 0, live.width, live.height);
        if (shared) {
            dropStroke();
            return;
        }
        undo();
    };

    const onDown = (e) => {
        if (e.pointerType === "touch") {
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            e.currentTarget.setPointerCapture(e.pointerId);
            if (pointers.current.size === 2) {
                cancelStroke();
                gesture.current = { start: twoFingers(), view };
            }
            if (pointers.current.size > 1 || gesture.current)
                return;
        }

        // hand tool for panning
        if (spaceHeld || e.button === 1) {
            e.currentTarget.setPointerCapture(e.pointerId);
            panStart.current = { cx: e.clientX, cy: e.clientY, x: view.x, y: view.y };
            return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        if (shared) {
            // A shared board undoes through the server: no snapshot to keep
            finishStroke();
            last.current = point(e);
            startStroke(last.current);
        } else {
            const c = activeCanvas();
            const ctx = c.getContext("2d");
            history.current.push({layerId: myId, imageData: ctx.getImageData(0, 0, c.width, c.height)});
            if (history.current.length > 20) history.current.shift();
            last.current = pos(e);
        }
        line(last.current, last.current);
    };

    const onMove = (e) => {
        if (pointers.current.has(e.pointerId)) {
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (gesture.current) {
                if (pointers.current.size === 2) {
                    const { start, view: v0 } = gesture.current;
                    const now = twoFingers();
                    const z = v0.z * now.dist / start.dist;
                    setView(clampView({
                        z,
                        x: now.mx - (start.mx - v0.x) * z / v0.z,
                        y: now.my - (start.my - v0.y) * z / v0.z,
                    }));
                }
                return;
            }
        }
        if (panStart.current) {
            const s = panStart.current;
            setView((v) => clampView({
                ...v,
                x: s.x + e.clientX - s.cx,
                y: s.y + e.clientY - s.cy,
            }));
            return;
        }
        if (!last.current) return;
        const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
        for (const ev of events.length ? events : [e.nativeEvent]) {
            const p = point(ev);
            line(last.current, p);
            last.current = p;
            if (shared) trackPoint(p);
        }
    };

    const onUp = (e) => {
        // check finger gesture state
        if (pointers.current.delete(e.pointerId) && gesture.current) {
            if (pointers.current.size === 0) 
                gesture.current = null;
            return;
        }

        // remove pan state
        panStart.current = null;
        
        if (!last.current) return;
            last.current = null;
        if (shared) {
            finishStroke();
            return;
        }
        const live = liveRef.current;
        if (tool !== "eraser") {
            const ctx = activeCanvas().getContext("2d");
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = opacity;
            ctx.drawImage(live, 0, 0);
            ctx.globalAlpha = 1;
        }
        live.getContext("2d").clearRect(0, 0, live.width, live.height);
    };

    const undo = () => {
        const snap = history.current.pop();
        if (!snap)
            return;
        const c = layerRefs.current[snap.layerId];
        if (!c)
            return;
        const ctx = c.getContext("2d");
        ctx.globalCompositeOperation = "source-over";
        ctx.putImageData(snap.imageData, 0, 0);
    };

    const resetCanvas = () => {
        Object.values(layerRefs.current).forEach((canvas) => {
            if (!canvas) return;
            canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
        });
        if (liveRef.current) {
            liveRef.current.getContext("2d").clearRect(
                0,
                0,
                liveRef.current.width,
                liveRef.current.height,
            );
        }
        history.current = [];
        last.current = null;
        panStart.current = null;
        setView(clampView({ x: 0, y: 0, z: 1 }));
    };

    useEffect(() => {
        const down = (e) => {
            if (e.code !== "Space" || e.target.matches("input, textarea")) return;
            e.preventDefault(); // stop the page from scrolling
            setSpaceHeld(true);
        };
        const up = (e) => {
            if (e.code === "Space") setSpaceHeld(false);
        };
        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        return () => {
            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
        };
    }, []);

    useEffect(() => {
        const el = viewportRef.current;
        const onWheel = (e) => {
            e.preventDefault();
            const r = el.getBoundingClientRect();
            const mx = e.clientX - r.left, my = e.clientY - r.top;
            setView((v) => {
                // 0.003: one wheel notch zooms by about 35 %
                const z = v.z * Math.exp(-e.deltaY * 0.003);
                const k = z / v.z;
                return clampView({
                    z,
                    x: mx - (mx - v.x) * k,
                    y: my - (my - v.y) * k,
                });
            });
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, []);

    return (
	<div className="flex w-[min(1180px,100%)] flex-col items-center gap-[18px]">
		<div className="grid w-fit max-w-full grid-cols-[minmax(0,820px)_235px] items-stretch justify-center gap-2 max-[640px]:flex max-[640px]:flex-col">
			<div
				// The square is the default canvas aspect ratio; other sheet
				// sizes override it with their own aspect ratio below.
				// self-start: the grid would stretch it to the sidebar's height.
				className={`relative h-auto min-h-0 w-[min(820px,100%)] aspect-square! touch-none overflow-hidden rounded border border-gray-300 bg-gray-300 shadow-[0_10px_24px_rgb(15_23_42_/_9%)] max-[640px]:w-full ${W === H ? "" : "self-start aspect-(--sheet-ratio)!"}`}
				ref={viewportRef}
				style={{ aspectRatio: `${W} / ${H}`, "--sheet-ratio": `${W} / ${H}`,
						cursor: spaceHeld ? "grab" : "crosshair" }}
				onPointerDown={onDown}
				onPointerMove={onMove}
				onPointerUp={onUp}
				onPointerCancel={onUp}
			>
				<div
					ref={stageRef}
					style={{ position: "relative", width: "100%", height: "100%", background: "#fff",
							transformOrigin: "0 0",
							willChange: "transform",
							transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
				>
					{players.map((l, i) => (
						<canvas
							key={l.id}
							ref={(el) => {
								layerRefs.current[l.id] = el;
								// Undo reads the layer back (getImageData): Chrome warns unless
								// the context is made for it, and only the first getContext counts
								el?.getContext("2d", { willReadFrequently: true });
							}}
							width={W}
							height={H}
							style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: i * 2, pointerEvents: "none" }}
						/>
					))}
					<canvas
						ref={liveRef}
						width={W}
						height={H}
						style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: myIndex * 2 + 1,
								pointerEvents: "none", opacity }}
					/>
				</div>
			</div>
			<aside className="flex min-h-0 flex-col gap-4 self-stretch rounded-[10px] border border-gray-200 bg-white p-4 shadow-[0_10px_24px_rgb(15_23_42_/_7%)] max-[640px]:basis-auto" aria-label="Drawing settings">
				<div className="box-border flex min-h-28 flex-col justify-between rounded-lg p-3.5 text-white [text-shadow:0_1px_3px_rgb(0_0_0_/_35%)]" style={{ backgroundColor: color }}>
					<span className="font-hand text-[26px] font-bold">Couleur</span>
					<code className="text-xs opacity-85">{color.toUpperCase()}</code>
				</div>
				<div className="flex flex-col gap-[9px]">
					<h2 className="m-0 text-sm font-bold text-gray-700">Palette</h2>
					<div className="flex justify-center overflow-hidden rounded-lg border border-gray-200">
						<Colorful
							color={hsva}
							disableAlpha
							onChange={(c) => setHsva((p) => ({ ...p, ...c.hsva }))}
						/>
					</div>
				</div>
				<div className="grid grid-cols-6 gap-[7px]" aria-label="Quick colors">
					{colorSwatches.map((swatch) => (
						<button
							key={swatch.hex}
							className={`aspect-square w-full cursor-pointer rounded-full border-2 border-white ${color === swatch.hex ? "shadow-[0_0_0_2px_#2563eb]" : "shadow-[0_0_0_1px_#d1d5db]"}`}
							style={{ backgroundColor: swatch.hex }}
							onClick={() => selectColor(swatch)}
							aria-label={`Use color ${swatch.hex}`}
						/>
					))}
				</div>
				<div className="flex flex-col gap-[9px]">
					<h2 className="m-0 text-sm font-bold text-gray-700">Outils</h2>
					<div className="flex w-full flex-wrap items-center justify-start gap-[7px]" role="toolbar" aria-label="Drawing tools">
						<button
							className={`inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[7px] border bg-white p-1 transition-colors ${tool === "pen" ? "border-blue-300 bg-blue-50" : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
							onClick={() => setTool("pen")}
							title="Pen"
							aria-label="Pen"
						>
							<img className="h-7 w-7 object-contain" src={penIcon} alt="" />
						</button>
						<button
							className={`inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[7px] border bg-white p-1 transition-colors ${tool === "eraser" ? "border-blue-300 bg-blue-50" : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"}`}
							onClick={() => setTool("eraser")}
							title="Eraser"
							aria-label="Eraser"
						>
							<img className="h-7 w-7 object-contain" src={eraserIcon} alt="" />
						</button>
						<button className="inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[7px] border border-gray-200 bg-white p-1 transition-colors hover:border-blue-300 hover:bg-blue-50" onClick={onUndo ?? undo} title="Undo" aria-label="Undo">
							<img className="h-7 w-7 object-contain" src={arrowIcon} alt="" />
						</button>
						<button className="inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[7px] border border-gray-200 bg-white p-1 transition-colors hover:border-blue-300 hover:bg-blue-50" onClick={onClear ?? resetCanvas} title="Reset canvas" aria-label="Reset canvas">
							<img className="h-7 w-7 object-contain" src={resetIcon} alt="" />
						</button>
					</div>
				</div>
				<label className="grid grid-cols-[auto_1fr_auto] items-center gap-x-[9px] gap-y-[7px] rounded-xl border border-gray-100 bg-[linear-gradient(145deg,#fff,#f8fafc)] px-3 py-[11px] pb-3 text-[13px] text-gray-600 shadow-[0_4px_12px_rgb(15_23_42_/_4%)]">
					<span>Épaisseur</span>
					<strong className="text-xs text-gray-900">{size}</strong>
					<img className="box-border h-6 w-6 rounded-[7px] bg-blue-50 p-1 object-contain" src={sizeDraw} alt="" aria-hidden="true" />
					<input className="col-span-full mt-[3px] h-[7px] w-full cursor-pointer appearance-none rounded-full outline-none [background:linear-gradient(90deg,#60a5fa_0%,#2563eb_var(--range-progress),#e5e7eb_var(--range-progress),#e5e7eb_100%)] [&::-webkit-slider-thumb]:h-[19px] [&::-webkit-slider-thumb]:w-[19px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-blue-600 [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgb(37_99_235_/_35%),0_0_0_1px_#93c5fd] [&::-moz-range-thumb]:h-[15px] [&::-moz-range-thumb]:w-[15px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-blue-600 [&::-moz-range-thumb]:shadow-[0_2px_6px_rgb(37_99_235_/_35%),0_0_0_1px_#93c5fd] hover:[&::-webkit-slider-thumb]:scale-[1.16] focus-visible:[&::-webkit-slider-thumb]:scale-[1.16] hover:[&::-moz-range-thumb]:scale-[1.16] focus-visible:[&::-moz-range-thumb]:scale-[1.16]" aria-label="Size" type="range" min="1" max="100" value={size}
						style={{ "--range-progress": `${size}%` }}
						onChange={(e) => setSize(+e.target.value)} />
				</label>
				<label className="grid grid-cols-[auto_1fr_auto] items-center gap-x-[9px] gap-y-[7px] rounded-xl border border-gray-100 bg-[linear-gradient(145deg,#fff,#f8fafc)] px-3 py-[11px] pb-3 text-[13px] text-gray-600 shadow-[0_4px_12px_rgb(15_23_42_/_4%)]">
					<span>Opacité</span>
					<strong className="text-xs text-gray-900">{Math.round(opacity * 100)}%</strong>
					<img className="box-border h-6 w-6 rounded-[7px] bg-blue-50 p-1 object-contain" src={opacityIcon} alt="" aria-hidden="true" />
					<input className="col-span-full mt-[3px] h-[7px] w-full cursor-pointer appearance-none rounded-full outline-none [background:linear-gradient(90deg,#60a5fa_0%,#2563eb_var(--range-progress),#e5e7eb_var(--range-progress),#e5e7eb_100%)] [&::-webkit-slider-thumb]:h-[19px] [&::-webkit-slider-thumb]:w-[19px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-blue-600 [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgb(37_99_235_/_35%),0_0_0_1px_#93c5fd] [&::-moz-range-thumb]:h-[15px] [&::-moz-range-thumb]:w-[15px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-blue-600 [&::-moz-range-thumb]:shadow-[0_2px_6px_rgb(37_99_235_/_35%),0_0_0_1px_#93c5fd] hover:[&::-webkit-slider-thumb]:scale-[1.16] focus-visible:[&::-webkit-slider-thumb]:scale-[1.16] hover:[&::-moz-range-thumb]:scale-[1.16] focus-visible:[&::-moz-range-thumb]:scale-[1.16]" aria-label="Opacity" type="range" min="0.05" max="1" step="0.05" value={opacity}
						style={{ "--range-progress": `${opacity * 100}%` }}
						onChange={(e) => setOpacity(+e.target.value)} />
				</label>
			</aside>
		</div>
	</div>
	);
});

export default DrawingCanvas;