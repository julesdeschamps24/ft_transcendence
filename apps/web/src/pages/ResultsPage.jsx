import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiRequest } from "../lib/api";
import { rewardFrom } from "../lib/badges.js";

export default function ResultsPage() {
  const { boardId } = useParams();
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState([]);
  const [participantCount, setParticipantCount] = useState(0);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  // undefined while the session loads, null when signed out
  const [myId, setMyId] = useState(undefined);
  const [myVote, setMyVote] = useState(null);
  const [winners, setWinners] = useState([]);
  const [votingId, setVotingId] = useState(null);
  const [sessionError, setSessionError] = useState("");
  const [theme, setTheme] = useState("");
  // Once published, the round is over: the results stay to be seen
  const [published, setPublished] = useState(false);

  // My id, to hide the vote button under my own drawing
  useEffect(() => {
    apiRequest("/api/auth/get-session")
      .then((session) => setMyId(session?.user?.id ?? null))
      .catch(() => setSessionError("Impossible de lire ta session : recharge la page pour voter."));
  }, []);

  const loadSubmissions = useCallback(async () => {
    try {
      const result = await apiRequest(`/api/drawings/rounds/${boardId}/submissions`);
      setPublished(result.published);
      setSubmissions(result.submissions);
      setParticipantCount(result.participants.length);
      setMyVote(result.myVote ?? null);
      setWinners(result.winners ?? []);
      setTheme(result.theme ?? "");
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
  }, [boardId]);

  // Signed out, every poll would be a 401: poll once signed in (or, as
  // before, when the session could not be read). Once the drawings are
  // published nothing changes any more: polling stops.
  const canPoll = (Boolean(myId) || Boolean(sessionError)) && !published;
  useEffect(() => {
    if (!canPoll) return;
    const initialLoad = window.setTimeout(loadSubmissions, 0);
    const timer = window.setInterval(loadSubmissions, 2000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [loadSubmissions, canPoll]);

  const publishAll = async () => {
    setIsPublishing(true);
    setError("");
    try {
      const { newBadges } = await apiRequest(`/api/drawings/rounds/${boardId}/publish`, { method: "POST" });
      navigate("/gallery", { state: { reward: rewardFrom({ badges: newBadges ?? [] }) } });
    } catch (requestError) {
      setError(requestError.message === "SUBMISSIONS_INCOMPLETE"
        ? "Il manque encore le dessin d'un ou plusieurs joueurs."
        : "La publication a échoué. Vérifie ta connexion puis réessaie.");
      await loadSubmissions();
    } finally {
      setIsPublishing(false);
    }
  };

  const vote = async (drawingId) => {
    setVotingId(drawingId);
    setError("");
    try {
      await apiRequest(`/api/drawings/rounds/${boardId}/votes`, {
        method: "POST",
        body: JSON.stringify({ drawingId }),
      });
    } catch (requestError) {
      const messages = {
        CANNOT_VOTE_FOR_SELF: "Tu ne peux pas voter pour ton dessin.",
        ALREADY_VOTED: "Tu as déjà voté.",
        SUBMISSIONS_INCOMPLETE: "Attends que tout le monde ait envoyé son dessin.",
        NOT_A_GAME_PARTICIPANT: "Tu ne joues pas dans cette partie.",
      };
      setError(messages[requestError.message] ?? "Le vote a échoué. Réessaie.");
    } finally {
      await loadSubmissions();
      setVotingId(null);
    }
  };

  const allSubmitted = participantCount > 0 && submissions.length === participantCount;
  const voteTotal = submissions.reduce((total, submission) => total + (submission.voteCount ?? 0), 0);
  const authorName = (submission) => submission.author.displayUsername ?? submission.author.username;
  const winnerNames = submissions.filter((submission) => winners.includes(submission.id)).map(authorName);

  return (
    <main className="min-h-[65vh] box-border bg-gray-50 px-6 pt-[38px] pb-16 max-[520px]:px-4 max-[520px]:pt-7 max-[520px]:pb-12">
      <section className="mx-auto w-full max-w-[1120px] text-center">
        <p className="m-0 font-hand text-[25px] text-gray-400">Fin de la partie</p>
        <h1 className="m-0 mb-2 font-hand text-[clamp(38px,6vw,58px)] text-gray-600">Les dessins des joueurs</h1>
        {theme && (
          <p className="m-0 mb-2 font-['Caveat'] text-3xl text-gray-600">
            Thème : <strong className="text-gray-800">{theme}</strong>
          </p>
        )}
        {myId === null ? (
          <p className="mb-[26px] mt-0 text-gray-500">
            <Link to="/signin" className="font-bold text-blue-600 underline">
              Connecte-toi
            </Link>{" "}
            pour voir les résultats.
          </p>
        ) : (
          <p className="mb-[26px] mt-0 text-gray-500">
            {isLoading
              ? "Chargement des dessins..."
              : `${submissions.length} / ${participantCount} dessins reçus`}
          </p>
        )}
        {error && <p className="my-3.5 text-red-700" role="alert">{error}</p>}
        {sessionError && <p className="my-3.5 text-red-700" role="alert">{sessionError}</p>}
        {winnerNames.length > 0 && (
          <p className="mx-auto my-4 w-fit rounded-xl bg-amber-100 px-5 py-3 text-2xl font-bold text-amber-800 shadow-[3px_4px_0_#fde68a]" role="status">
            {winnerNames.length === 1
              ? `👑 Gagnant : ${winnerNames[0]}`
              : `👑 Égalité entre ${winnerNames.join(", ")}`}
          </p>
        )}
        {allSubmitted && winners.length === 0 && (
          <p className="my-3 text-lg text-gray-600">
            {myVote
              ? `Vote enregistré. En attente des autres : ${voteTotal} / ${participantCount} votes.`
              : "Vote pour ton dessin préféré, sauf le tien. Le vote est définitif."}
          </p>
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-5">
          {submissions.map((submission) => {
            const isWinner = winners.includes(submission.id);
            const isMine = submission.author.id === myId;
            const isMyVote = myVote === submission.id;
            return (
              <article
                className={`overflow-hidden rounded-[14px] border border-gray-200 bg-white text-left shadow-[0_8px_18px_rgb(15_23_42_/_7%)] ${isWinner ? "outline-4 outline-amber-400" : ""} ${isMyVote && !isWinner ? "outline-4 outline-blue-300" : ""}`}
                key={submission.id}
              >
                <img className="block aspect-square w-full border-b border-gray-200 bg-white object-cover" src={submission.imageUrl} alt={submission.title} />
                <div className="p-3 px-4">
                  <h2 className="m-0 overflow-hidden text-ellipsis whitespace-nowrap font-hand text-[25px] text-gray-700">{isWinner && <span aria-label="Gagnant">👑 </span>}{submission.title}</h2>
                  <p className="mt-0.5 mb-0 text-sm text-gray-500">{authorName(submission)}</p>
                  {allSubmitted && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-base text-gray-500">
                        {submission.voteCount ?? 0} voix
                      </span>
                      {isMine ? (
                        <span className="text-sm text-gray-400">Ton dessin</span>
                      ) : isMyVote ? (
                        <span className="text-sm font-semibold text-blue-600">Ton vote</span>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(myVote) || votingId !== null || myId === null}
                          onClick={() => vote(submission.id)}
                          className="cursor-pointer rounded-lg bg-blue-600 px-3 py-1 text-base font-bold text-white shadow-[2px_3px_0_#bfdbfe] hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {votingId === submission.id ? "Vote..." : "Voter"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {!isLoading && !allSubmitted && !error && (
          <p className="mt-6 mb-0 text-gray-500">En attente des autres joueurs. Cette page se met à jour automatiquement.</p>
        )}
        {published && (
          <p className="mt-6 text-xl text-gray-600">
            Les dessins de cette partie sont dans la galerie.{" "}
            <Link to="/gallery" className="font-bold text-blue-600 underline">
              Voir la galerie
            </Link>
          </p>
        )}
        {/* Publishing ends the round: only once the winner is known */}
        {!published && allSubmitted && winners.length > 0 && (
          <button className="mt-7 cursor-pointer rounded-[10px] border-0 bg-blue-600 px-[22px] py-[13px] font-[inherit] font-bold text-white shadow-[4px_5px_0_#bfdbfe] disabled:cursor-wait disabled:opacity-65" type="button" disabled={isPublishing} onClick={publishAll}>
            {isPublishing ? "Publication..." : "Publier tous les dessins dans la galerie"}
          </button>
        )}
      </section>
    </main>
  );
}
