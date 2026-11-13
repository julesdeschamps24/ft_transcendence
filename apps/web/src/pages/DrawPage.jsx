import { useEffect, useState } from "react";
import "./DrawPage.css";
import thumbIcon from "../imgs/pouce.png";
import { apiRequest } from "../lib/api";

export default function DrawPage() {
  const [drawings, setDrawings] = useState([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [votingIds, setVotingIds] = useState(() => new Set());
  const [missingIds, setMissingIds] = useState(() => new Set());

  const loadDrawingsRequest = () => apiRequest("/api/drawings")
    .then(({ drawings: loadedDrawings }) => setDrawings(loadedDrawings))
    .catch(() => setError("Impossible de charger les dessins."))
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
        <h1>Les dessins</h1>
        {error && <p className="drawings-error" role="alert">{error}</p>}
        {error && <button type="button" onClick={loadDrawings}>Réessayer</button>}
        {isLoading && <p>Chargement des dessins...</p>}
        {!isLoading && !error && drawings.length === 0 && <p>Aucun dessin publié pour le moment.</p>}
        <div className="drawings-grid">
          {drawings.filter((drawing) => !missingIds.has(drawing.id)).map((drawing) => {
            return (
              <article className="drawing-card" key={drawing.id}>
                <div className="drawing-preview">
                  <img
                    src={drawing.imageUrl}
                    alt={drawing.title}
                    loading="lazy"
                    onError={() => setMissingIds((current) => new Set(current).add(drawing.id))}
                  />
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