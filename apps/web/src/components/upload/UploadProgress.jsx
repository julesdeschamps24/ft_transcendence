import "./UploadProgress.css";

// How much of the file has been sent, from 0 to 1
export default function UploadProgress({ value }) {
  const percent = Math.round(value * 100);
  return (
    <div className="upload-progress">
      <progress max="1" value={value} aria-label="Envoi du fichier" />
      <span aria-hidden="true">{percent} %</span>
    </div>
  );
}
