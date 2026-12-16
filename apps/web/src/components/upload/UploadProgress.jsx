// How much of the file has been sent, from 0 to 1
export default function UploadProgress({ value }) {
  const percent = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2.5 font-sans text-sm text-gray-500">
      <progress className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full accent-blue-600" max="1" value={value} aria-label="Envoi du fichier" />
      <span aria-hidden="true">{percent} %</span>
    </div>
  );
}
