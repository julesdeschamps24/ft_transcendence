import DrawingCanvas from "../components/drawing/DrawingCanvas";

export default function DrawingPage() {
  return (
    <main className="drawing-page">
      <DrawingCanvas players={[{ id: 1, name: "me" }]} myId={1} /> {/* debugging only, will be replaced with actual players and myId */}
    </main>
  );
}