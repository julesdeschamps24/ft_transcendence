import { useEffect, useState } from "react";
import "./DrawPage.css";
import thumbIcon from "../imgs/pouce.png";
import alaualik from "../imgs/alaualik.jpeg";
import judescha from "../imgs/judescha.jpg";
import julifern from "../imgs/julifern.jpg";
import { apiRequest } from "../lib/api";

const fakeDrawings = [
  { id: "fake-sun", title: "Jour de soleil", voteCount: 42, preview: "sun", author: { username: "MasterPoulet", displayUsername: "MasterPoulet", image: alaualik } },
  { id: "fake-flower", title: "Petite fleur", voteCount: 35, preview: "flower", author: { username: "Juju", displayUsername: "Juju", image: julifern } },
  { id: "fake-face", title: "Portrait joyeux", voteCount: 28, preview: "face", author: { username: "Homeless", displayUsername: "Homeless", image: judescha } },
  { id: "fake-house", title: "Maison bleu ciel", voteCount: 31, preview: "house", author: { username: "Alice", displayUsername: "Alice", image: alaualik } },
  { id: "fake-cloud", title: "Nuages doux", voteCount: 24, preview: "cloud", author: { username: "Bob", displayUsername: "Bob", image: judescha } },
  { id: "fake-cat", title: "Mon chat", voteCount: 39, preview: "cat", author: { username: "Léa", displayUsername: "Léa", image: julifern } },
];

export default function DrawPage() {
  const [drawings, setDrawings] = useState(fakeDrawings);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [votingIds, setVotingIds] = useState(() => new Set());
  const [missingIds, setMissingIds] = useState(() => new Set());

  const loadDrawingsRequest = () => apiRequest("/api/drawings")
    .then(({ drawings: loadedDrawings }) => {
      setDrawings([...loadedDrawings, ...fakeDrawings]);
    })
    .catch(() => setDrawings(fakeDrawings))
    .finally(() => setIsLoading(false));

  const loadDrawings = () => {
    setIsLoading(true);
    setError("");
    return loadDrawingsRequest();
  };

  useEffect(() => {
    loadDrawingsRequest();
  }, []);

  const toggleVote = async (drawing) => {
    if (votingIds.has(drawing.id)) return;
    if (String(drawing.id).startsWith("fake-")) {
      setDrawings((current) => current.map((item) => (
        item.id === drawing.id
          ? { ...item, hasVoted: !item.hasVoted, voteCount: item.voteCount + (item.hasVoted ? -1 : 1) }
          : item
      )));
      return;
    }
    const method = drawing.hasVoted ? "DELETE" : "POST";
    setVotingIds((current) => new Set(current).add(drawing.id));
    try {
      const result = await apiRequest(`/api/drawings/${drawing.id}/vote`, { method });
      setDrawings((current) => current.map((item) => (
        item.id === drawing.id ? { ...item, ...result } : item
      )));
    } catch {
      setError("Impossible de modifier le vote.");
    } finally {
      setVotingIds((current) => {
        const next = new Set(current);
        next.delete(drawing.id);
        return next;
      });
    }
  };

  return (
    <section className="drawings-page">
      <div className="drawings-gallery">
        <h1>Galerie</h1>
        {error && <p className="drawings-error" role="alert">{error}</p>}
        {error && <button type="button" onClick={loadDrawings}>Réessayer</button>}
        {isLoading && <p>Chargement des dessins...</p>}
        {!isLoading && !error && drawings.length === 0 && <p>Aucun dessin publié pour le moment.</p>}
        <div className="drawings-grid">
          {drawings.filter((drawing) => !missingIds.has(drawing.id)).map((drawing) => {
            return (
              <article className="drawing-card" key={drawing.id}>
                <div className="drawing-preview">
                  {drawing.preview ? (
                    <div className={`drawing-preview--${drawing.preview}`} aria-label={drawing.title}>
                      <span className="drawing-art-shape drawing-art-shape--one" />
                      <span className="drawing-art-shape drawing-art-shape--two" />
                      <span className="drawing-art-shape drawing-art-shape--three" />
                    </div>
                  ) : (
                    <img
                      src={drawing.imageUrl}
                      alt={drawing.title}
                      loading="lazy"
                      onError={() => setMissingIds((current) => new Set(current).add(drawing.id))}
                    />
                  )}
                </div>
                <div className="drawing-card-footer">
                  <div className="drawing-author">
                    {drawing.author.image && <img src={drawing.author.image} alt="" />}
                    <span>{drawing.author.displayUsername ?? drawing.author.username}</span>
                  </div>
                  <button
                    className={`drawing-vote ${drawing.hasVoted ? "is-voted" : ""}`}
                    type="button"
                    onClick={() => toggleVote(drawing)}
                    disabled={votingIds.has(drawing.id)}
                    aria-label={drawing.hasVoted ? `Retirer le vote, ${drawing.voteCount} votes` : `Voter, ${drawing.voteCount} votes`}
                  >
                    <img src={thumbIcon} alt="" />
                    <span>{drawing.voteCount}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}