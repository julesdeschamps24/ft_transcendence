import { Colorful, hsvaToHex } from "@uiw/react-color";
import resetIcon from "../../imgs/reset.png";
import penIcon from "../../imgs/stylo.png";
import arrowIcon from "../../imgs/fleche.png";
import eraserIcon from "../../imgs/effaceur.png";
import opacityIcon from "../../imgs/opacite.png";
import sizeDraw from "../../imgs/size.png";

export default function DrawingToolbar({ hsva, setHsva, color, tool, setTool, size, setSize, opacity, setOpacity, onUndo, onReset}) {
    const colorSwatches = [
        { hex: "#111827", hsva: { h: 220, s: 29, v: 15, a: 1 } },
        { hex: "#ef4444", hsva: { h: 0, s: 71, v: 94, a: 1 } },
        { hex: "#f59e0b", hsva: { h: 38, s: 93, v: 96, a: 1 } },
        { hex: "#22c55e", hsva: { h: 142, s: 83, v: 77, a: 1 } },
        { hex: "#3b82f6", hsva: { h: 217, s: 76, v: 96, a: 1 } },
        { hex: "#a855f7", hsva: { h: 271, s: 67, v: 97, a: 1 } },
    ];
    const selectColor = (nextColor) => setHsva(nextColor.hsva);
    const color = hsvaToHex(hsva);
    return (<aside className="drawing-sidebar" aria-label="Drawing settings">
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
						<button className="drawing-tool" onClick={onUndo ?? undo} title="Undo" aria-label="Undo">
							<img src={arrowIcon} alt="" />
						</button>
						<button className="drawing-tool" onClick={onClear ?? resetCanvas} title="Reset canvas" aria-label="Reset canvas">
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
			</aside>);
}
