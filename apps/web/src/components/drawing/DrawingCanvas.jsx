import { useRef, useState } from "react";
import { Colorful, hsvaToHex } from "@uiw/react-color";

export default function DrawingCanvas() {
    const canvasRef = useRef(null);
    const last = useRef(null);
    const history = useRef([]);
    const [tool, setTool] = useState("pen");
    const [size, setSize] = useState(4);
    const [opacity, setOpacity] = useState(1);
    const liveRef = useRef(null);
    const [hsva, setHsva] = useState({ h: 0, s: 0, v: 0, a: 1 });
    const color = hsvaToHex(hsva);
    const pos = (e) => {
    const c = canvasRef.current;
    const r = c.getBoundingClientRect();
    return [
    ((e.clientX - r.left) * c.width) / r.width,
    ((e.clientY - r.top) * c.height) / r.height,
	    e.pointerType === "pen" ? e.pressure : 1,
    ];
    };

const line = (a, b) => {
    const eraser = tool === "eraser";
    const ctx = (eraser ? canvasRef : liveRef).current.getContext("2d");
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
    e.currentTarget.setPointerCapture(e.pointerId);
    const c = canvasRef.current;
    const ctx = c.getContext("2d");
    history.current.push(ctx.getImageData(0, 0, c.width, c.height));
    if (history.current.length > 20) history.current.shift();
    last.current = pos(e);
    line(last.current, last.current);
};

const onMove = (e) => {
    if (!last.current) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e.nativeEvent]) {
        const p = pos(ev);
        line(last.current, p);
        last.current = p;
    }
};

const onUp = () => {
    if (!last.current) return;
        last.current = null;
    const live = liveRef.current;
    if (tool !== "eraser") {
        const ctx = canvasRef.current.getContext("2d");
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
    const ctx = canvasRef.current.getContext("2d");
    ctx.globalCompositeOperation = "source-over";
    ctx.putImageData(snap, 0, 0);
};

    return (
	<div>
		<button onClick={() => setTool("pen")}>Pen</button>
		<button onClick={() => setTool("eraser")}>Eraser</button>
		<button onClick={undo}>Undo</button>
		<input type="range" min="1" max="100" value={size}
		onChange={(e) => setSize(+e.target.value)} />
		<input type="range" min="0.05" max="1" step="0.05" value={opacity}
		onChange={(e) => setOpacity(+e.target.value)} />
        <Colorful
            color={hsva}
            disableAlpha
            onChange={(c) => setHsva((p) => ({ ...p, ...c.hsva }))}
        />
		<div style={{ position: "relative", width: 800, height: 600, outline: "2px solid #333", margin: "0 auto" }}>
			<canvas
				ref={canvasRef}
				width={800}
				height={600}
				className="touch-none bg-white"
				style={{ display: "block" }}
				onPointerDown={onDown}
				onPointerMove={onMove}
				onPointerUp={onUp}
                onPointerCancel={onUp}
			/>
			<canvas
				ref={liveRef}
				width={800}
				height={600}
				style={{
				position: "absolute",
				top: 0,
				left: 0,
				pointerEvents: "none",
				opacity,
				}}
			/>
            
		</div>
	</div>
	);
}