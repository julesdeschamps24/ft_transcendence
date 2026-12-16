import { MAX_STROKE_POINTS, MAX_PREVIEW_POINTS, PREVIEW_EVERY_MS, newId, makeCanvas, paintStroke, paintStrokes } from "./strokes.js";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { hsvaToHex } from "@uiw/react-color";
import DrawingToolbar from "./DrawingToolbar.jsx";

// Shared board mode starts when onStrokeEnd is given: the server then owns
// the strokes. Finished strokes go to onStrokeEnd and stay on top as pending
// until the parent calls addStroke or dropPreview; onUndo and onClear
// replace the local history. Without these props nothing changes.
// Alone, onChange is called after each stroke, undo or reset: the parent can
// then keep the drawing with toDataURL and put it back with loadDataURL.
const DrawingCanvas = forwardRef(function DrawingCanvas({ players, myId, width = 1080, height = 1080,
        onStrokeEnd, onStrokePreview, onStrokeCancel, onUndo, onClear, onChange, }, ref) {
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
            // Alone: my layer as a PNG data URL, transparent where nothing is drawn
            toDataURL: () => layerRefs.current[myId].toDataURL("image/png"),
            // Alone: replaces my layer with a drawing from toDataURL
            loadDataURL: (url) => new Promise((resolve, reject) => {
                const image = new Image();
                image.onload = () => {
                    const ctx = layerRefs.current[myId].getContext("2d");
                    ctx.globalCompositeOperation = "source-over";
                    ctx.globalAlpha = 1;
                    ctx.clearRect(0, 0, W, H);
                    ctx.drawImage(image, 0, 0, W, H);
                    history.current = [];
                    resolve();
                };
                image.onerror = () => reject(new Error("DRAWING_UNREADABLE"));
                image.src = url;
            }),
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
    }, [H, W, compose, sheets, myId]);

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
        onChange?.();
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
        onChange?.();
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
        onChange?.();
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
							style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: i * 2, pointerEvents: "none",
                                imageRendering: view.z > 1 ? "pixelated" : "auto" }}
						/>
					))}
					<canvas
						ref={liveRef}
						width={W}
						height={H}
						style={{ position: "absolute", inset: 0, width: "100%", height: "100%", zIndex: myIndex * 2 + 1,
								pointerEvents: "none", opacity, imageRendering: view.z > 1 ? "pixelated" : "auto"}}
					/>
				</div>
			</div>
			<DrawingToolbar hsva={hsva} setHsva={setHsva} color={color}
            tool={tool} setTool={setTool} size={size} setSize={setSize}
            opacity={opacity} setOpacity={setOpacity}
            onUndo={onUndo ?? undo} onReset={onClear ?? resetCanvas} />
		</div>
	</div>
	);
});

export default DrawingCanvas;