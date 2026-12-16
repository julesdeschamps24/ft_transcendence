import { Colorful } from "@uiw/react-color";
import resetIcon from "../../imgs/reset.png";
import penIcon from "../../imgs/stylo.png";
import arrowIcon from "../../imgs/fleche.png";
import eraserIcon from "../../imgs/effaceur.png";
import opacityIcon from "../../imgs/opacite.png";
import sizeDraw from "../../imgs/size.png";

export default function DrawingToolbar({
  hsva,
  setHsva,
  color,
  tool,
  setTool,
  size,
  setSize,
  opacity,
  setOpacity,
  onUndo,
  onReset,
}) {
  const colorSwatches = [
    { hex: "#111827", hsva: { h: 220, s: 29, v: 15, a: 1 } },
    { hex: "#ef4444", hsva: { h: 0, s: 71, v: 94, a: 1 } },
    { hex: "#f59e0b", hsva: { h: 38, s: 93, v: 96, a: 1 } },
    { hex: "#22c55e", hsva: { h: 142, s: 83, v: 77, a: 1 } },
    { hex: "#3b82f6", hsva: { h: 217, s: 76, v: 96, a: 1 } },
    { hex: "#a855f7", hsva: { h: 271, s: 67, v: 97, a: 1 } },
  ];
  const selectColor = (nextColor) => setHsva(nextColor.hsva);
  const rangeClass =
    "col-span-full mt-[3px] h-[7px] w-full cursor-pointer appearance-none rounded-full outline-none [background:linear-gradient(90deg,#60a5fa_0%,#2563eb_var(--range-progress),#e5e7eb_var(--range-progress),#e5e7eb_100%)] [&::-webkit-slider-thumb]:h-[19px] [&::-webkit-slider-thumb]:w-[19px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-blue-600 [&::-webkit-slider-thumb]:shadow-[0_2px_6px_rgb(37_99_235_/_35%),0_0_0_1px_#93c5fd] [&::-moz-range-thumb]:h-[15px] [&::-moz-range-thumb]:w-[15px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-blue-600 [&::-moz-range-thumb]:shadow-[0_2px_6px_rgb(37_99_235_/_35%),0_0_0_1px_#93c5fd] hover:[&::-webkit-slider-thumb]:scale-[1.16] focus-visible:[&::-webkit-slider-thumb]:scale-[1.16] hover:[&::-moz-range-thumb]:scale-[1.16] focus-visible:[&::-moz-range-thumb]:scale-[1.16]";
  const controlClass =
    "grid grid-cols-[auto_1fr_auto] items-center gap-x-[9px] gap-y-[7px] rounded-xl border border-gray-100 bg-[linear-gradient(145deg,#fff,#f8fafc)] px-3 py-[11px] pb-3 text-[13px] text-gray-600 shadow-[0_4px_12px_rgb(15_23_42_/_4%)]";
  const toolClass =
    "inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[7px] border border-gray-200 bg-white p-1 transition-colors hover:border-blue-300 hover:bg-blue-50";

  return (
    <aside
      className="flex min-h-0 flex-col gap-4 self-stretch rounded-[10px] border border-gray-200 bg-white p-4 shadow-[0_10px_24px_rgb(15_23_42_/_7%)] max-[640px]:basis-auto"
      aria-label="Drawing settings"
    >
      <div
        className="box-border flex min-h-28 flex-col justify-between rounded-lg p-3.5 text-white [text-shadow:0_1px_3px_rgb(0_0_0_/_35%)]"
        style={{ backgroundColor: color }}
      >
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
        <div
          className="flex w-full flex-wrap items-center justify-start gap-[7px]"
          role="toolbar"
          aria-label="Drawing tools"
        >
          <button
            className={`${toolClass} ${tool === "pen" ? "border-blue-300 bg-blue-50" : ""}`}
            onClick={() => setTool("pen")}
            title="Pen"
            aria-label="Pen"
          >
            <img className="h-7 w-7 object-contain" src={penIcon} alt="" />
          </button>
          <button
            className={`${toolClass} ${tool === "eraser" ? "border-blue-300 bg-blue-50" : ""}`}
            onClick={() => setTool("eraser")}
            title="Eraser"
            aria-label="Eraser"
          >
            <img className="h-7 w-7 object-contain" src={eraserIcon} alt="" />
          </button>
          <button className={toolClass} onClick={onUndo} title="Undo" aria-label="Undo">
            <img className="h-7 w-7 object-contain" src={arrowIcon} alt="" />
          </button>
          <button className={toolClass} onClick={onReset} title="Reset canvas" aria-label="Reset canvas">
            <img className="h-7 w-7 object-contain" src={resetIcon} alt="" />
          </button>
        </div>
      </div>
      <label className={controlClass}>
        <span>Épaisseur</span>
        <strong className="text-xs text-gray-900">{size}</strong>
        <img className="box-border h-6 w-6 rounded-[7px] bg-blue-50 p-1 object-contain" src={sizeDraw} alt="" aria-hidden="true" />
        <input
          className={rangeClass}
          aria-label="Size"
          type="range"
          min="1"
          max="100"
          value={size}
          style={{ "--range-progress": `${size}%` }}
          onChange={(event) => setSize(+event.target.value)}
        />
      </label>
      <label className={controlClass}>
        <span>Opacité</span>
        <strong className="text-xs text-gray-900">{Math.round(opacity * 100)}%</strong>
        <img className="box-border h-6 w-6 rounded-[7px] bg-blue-50 p-1 object-contain" src={opacityIcon} alt="" aria-hidden="true" />
        <input
          className={rangeClass}
          aria-label="Opacity"
          type="range"
          min="0.05"
          max="1"
          step="0.05"
          value={opacity}
          style={{ "--range-progress": `${opacity * 100}%` }}
          onChange={(event) => setOpacity(+event.target.value)}
        />
      </label>
    </aside>
  );
}
