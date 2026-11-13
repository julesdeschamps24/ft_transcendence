import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Colorful, hsvaToHex } from "@uiw/react-color";
import resetIcon from "../../imgs/reset.png";
import penIcon from "../../imgs/stylo.png";
import arrowIcon from "../../imgs/fleche.png";
import eraserIcon from "../../imgs/effaceur.png";
import opacityIcon from "../../imgs/opacite.png";
import sizeDraw from "../../imgs/size.png";

const DrawingCanvas = forwardRef(function DrawingCanvas({ players, myId }, ref) {
    // dimensions, player layers
    const W = 540, H = 675;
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

    useImperativeHandle(ref, () => ({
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
    }), [H, W]);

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
        const c = activeCanvas();
        const ctx = c.getContext("2d");
        history.current.push({layerId: myId, imageData: ctx.getImageData(0, 0, c.width, c.height)});
        if (history.current.length > 20) history.current.shift();
        last.current = pos(e);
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
            const p = pos(ev);
            line(last.current, p);
            last.current = p;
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
                const z = v.z * Math.exp(-e.deltaY * 0.001);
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
	<div className="drawing-canvas">
		<div className="drawing-workspace">
			<div
				className="drawing-viewport"
				ref={viewportRef}
				style={{ aspectRatio: `${W} / ${H}`,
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
							ref={(el) => { layerRefs.current[l.id] = el; }}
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
			<aside className="drawing-sidebar" aria-label="Drawing settings">
				<div className="drawing-color-preview" style={{ backgroundColor: color }}>
					<span>Couleur</span>
					<code>{color.toUpperCase()}</code>
				</div>
				<div className="drawing-sidebar-section">
					<h2>Palette</h2>
					<div className="drawing-color-picker">
						<Colorful
							color={hsva}
							disableAlpha
							onChange={(c) => setHsva((p) => ({ ...p, ...c.hsva }))}
						/>
					</div>
				</div>
				<div className="drawing-swatches" aria-label="Quick colors">
					{colorSwatches.map((swatch) => (
						<button
							key={swatch.hex}
							className={`drawing-swatch ${color === swatch.hex ? "is-selected" : ""}`}
							style={{ backgroundColor: swatch.hex }}
							onClick={() => selectColor(swatch)}
							aria-label={`Use color ${swatch.hex}`}
						/>
					))}
				</div>
				<div className="drawing-sidebar-section">
					<h2>Outils</h2>
					<div className="drawing-toolbar" role="toolbar" aria-label="Drawing tools">
						<button
							className={`drawing-tool ${tool === "pen" ? "is-active" : ""}`}
							onClick={() => setTool("pen")}
							title="Pen"
							aria-label="Pen"
						>
							<img src={penIcon} alt="" />
						</button>
						<button
							className={`drawing-tool ${tool === "eraser" ? "is-active" : ""}`}
							onClick={() => setTool("eraser")}
							title="Eraser"
							aria-label="Eraser"
						>
							<img src={eraserIcon} alt="" />
						</button>
						<button className="drawing-tool" onClick={undo} title="Undo" aria-label="Undo">
							<img src={arrowIcon} alt="" />
						</button>
						<button className="drawing-tool" onClick={resetCanvas} title="Reset canvas" aria-label="Reset canvas">
							<img src={resetIcon} alt="" />
						</button>
					</div>
				</div>
				<label className="drawing-sidebar-control">
					<span>Épaisseur</span>
					<strong>{size}</strong>
					<img src={sizeDraw} alt="" aria-hidden="true" />
					<input className="drawing-range" aria-label="Size" type="range" min="1" max="100" value={size}
						style={{ "--range-progress": `${size}%` }}
						onChange={(e) => setSize(+e.target.value)} />
				</label>
				<label className="drawing-sidebar-control">
					<span>Opacité</span>
					<strong>{Math.round(opacity * 100)}%</strong>
					<img src={opacityIcon} alt="" aria-hidden="true" />
					<input className="drawing-range" aria-label="Opacity" type="range" min="0.05" max="1" step="0.05" value={opacity}
						style={{ "--range-progress": `${opacity * 100}%` }}
						onChange={(e) => setOpacity(+e.target.value)} />
				</label>
			</aside>
		</div>
	</div>
	);
});

export default DrawingCanvas;