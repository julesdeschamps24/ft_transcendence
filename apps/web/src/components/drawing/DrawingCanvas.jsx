import { useEffect, useRef, useState } from "react";
import { Colorful, hsvaToHex } from "@uiw/react-color";

export default function DrawingCanvas({ players, myId }) {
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

    // history
    const last = useRef(null);
    const history = useRef([]);

    // tools
    const [tool, setTool] = useState("pen");
    const [size, setSize] = useState(4);
    const [opacity, setOpacity] = useState(1);
    const liveRef = useRef(null);

    // colors
    const [hsva, setHsva] = useState({ h: 0, s: 0, v: 0, a: 1 });
    const color = hsvaToHex(hsva);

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

    const onDown = (e) => {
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
        if (panStart.current) {
            const s = panStart.current;
            setView((v) => ({ ...v, x: s.x + e.clientX - s.cx, y: s.y + e.clientY - s.cy }));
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

    const onUp = () => {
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
                const z = Math.min(8, Math.max(0.25, v.z * Math.exp(-e.deltaY * 0.001)));
                const k = z / v.z;
                return { z, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k };
            });
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, []);

    return (
	<div>
		<button onClick={() => setTool("pen")}>Pen</button>
		<button onClick={() => setTool("eraser")}>Eraser</button>
		<button onClick={undo}>Undo</button>
		<button onClick={() => setView({ x: 0, y: 0, z: 1 })}>Reset view</button>
		<input type="range" min="1" max="100" value={size}
		onChange={(e) => setSize(+e.target.value)} />
		<input type="range" min="0.05" max="1" step="0.05" value={opacity}
		onChange={(e) => setOpacity(+e.target.value)} />
		<Colorful
			color={hsva}
			disableAlpha
			onChange={(c) => setHsva((p) => ({ ...p, ...c.hsva }))}
		/>
		<div
			ref={viewportRef}
			style={{ width: W, height: H, overflow: "hidden", margin: "0 auto",
					outline: "2px solid #333", background: "#ddd", touchAction: "none",
					cursor: spaceHeld ? "grab" : "crosshair" }}
			onPointerDown={onDown}
			onPointerMove={onMove}
			onPointerUp={onUp}
			onPointerCancel={onUp}
		>
			<div
				ref={stageRef}
				style={{ position: "relative", width: W, height: H, background: "#fff",
						transformOrigin: "0 0",
						transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
			>
				{players.map((l, i) => (
					<canvas
						key={l.id}
						ref={(el) => { layerRefs.current[l.id] = el; }}
						width={W}
						height={H}
						style={{ position: "absolute", inset: 0, zIndex: i * 2, pointerEvents: "none" }}
					/>
				))}
				<canvas
					ref={liveRef}
					width={W}
					height={H}
					style={{ position: "absolute", inset: 0, zIndex: myIndex * 2 + 1,
							pointerEvents: "none", opacity }}
				/>
			</div>
		</div>
	</div>
	);
}