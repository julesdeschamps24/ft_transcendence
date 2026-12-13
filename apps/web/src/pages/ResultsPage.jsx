import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { apiRequest } from "../lib/api";
import "./ResultsPage.css";

export default function ResultsPage() {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState([]);
  const [participantCount, setParticipantCount] = useState(0);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);

  const loadSubmissions = useCallback(async () => {
    try {
      const result = await apiRequest(`/api/drawings/rounds/${boardId}/submissions`);
      if (result.published) {
        navigate("/gallery", { replace: true });
        return;
      }
      setSubmissions(result.submissions);
      setParticipantCount(result.participants.length);
      setError("");
    } catch (requestError) {
      const messages = {
        BOARD_NOT_FOUND: "Le salon est introuvable ou tu n'y as pas accès.",
        GAME_NOT_STARTED: "Cette partie n'a pas encore commencé.",
        UNAUTHENTICATED: "Connecte-toi pour voir les résultats.",
      };
      setError(messages[requestError.message] ?? "Impossible de charger les dessins. Réessaie dans quelques instants.");
    } finally {
      setIsLoading(false);
    }
  }, [boardId, navigate]);

  useEffect(() => {
    const initialLoad = window.setTimeout(loadSubmissions, 0);
    const timer = window.setInterval(loadSubmissions, 2000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [loadSubmissions]);

  const publishAll = async () => {
    setIsPublishing(true);
    setError("");
    try {
      await apiRequest(`/api/drawings/rounds/${boardId}/publish`, { method: "POST" });
      navigate("/gallery");
    } catch (requestError) {
      setError(requestError.message === "SUBMISSIONS_INCOMPLETE"
        ? "Il manque encore le dessin d'un ou plusieurs joueurs."
        : "La publication a échoué. Vérifie ta connexion puis réessaie.");
      await loadSubmissions();
    } finally {
      setIsPublishing(false);
    }
  };

  const allSubmitted = participantCount > 0 && submissions.length === participantCount;

  return (
    <main className="results-page">
      <section className="results-content">
        <p className="results-kicker">Fin de la partie</p>
        <h1>Les dessins des joueurs</h1>
        <p className="results-progress">
          {isLoading
            ? "Chargement des dessins..."
            : `${submissions.length} / ${participantCount} dessins reçus`}
        </p>
        {error && <p className="results-error" role="alert">{error}</p>}
        <div className="results-grid">
          {submissions.map((submission) => (
            <article className="result-card" key={submission.id}>
              <img src={submission.imageUrl} alt={submission.title} />
              <div>
                <h2>{submission.title}</h2>
                <p>{submission.author.displayUsername ?? submission.author.username}</p>
              </div>
            </article>
          ))}
        </div>
        {!isLoading && !allSubmitted && !error && (
          <p className="results-waiting">En attente des autres joueurs. Cette page se met à jour automatiquement.</p>
        )}
        {allSubmitted && (
          <button className="results-publish" type="button" disabled={isPublishing} onClick={publishAll}>
            {isPublishing ? "Publication..." : "Publier tous les dessins dans la galerie"}
          </button>
        )}
      </section>
    </main>
  );
}
