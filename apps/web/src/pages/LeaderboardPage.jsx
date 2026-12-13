import { useEffect, useState } from "react";
import { Link } from "react-router";
import { request } from "../lib/api.js";
import { formatRank } from "../lib/badges.js";
import { errorMessage, NETWORK_ERROR } from "../lib/messages.js";
import "./LeaderboardPage.css";

const LIMIT = 20;

// The leaderboard: the top 20 by points, and my own line when I am lower
export default function LeaderboardPage() {
  // undefined while loading, null when nobody is signed in
  const [me, setMe] = useState(undefined);
  // The answer of GET /api/leaderboard
  const [board, setBoard] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // The page may be left before the answer arrives
    let active = true;
    async function load() {
      try {
        // 200 with null when nobody is signed in (/api/me would answer 401)
        const session = await request("/api/auth/get-session");
        if (active) setMe(session.body?.user ?? null);
      } catch {
        if (active) {
          setMe(null);
          setError(NETWORK_ERROR);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const signedIn = Boolean(me);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    async function load() {
      try {
        const res = await request(`/api/leaderboard?limit=${LIMIT}`);
        if (!active) return;
        if (res.status !== 200) {
          setError(errorMessage(res));
          return;
        }
        setBoard(res.body);
      } catch {
        if (active) setError(NETWORK_ERROR);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [signedIn]);

  if (me === undefined || (signedIn && !board && !error)) {
    return <main className="leaderboard" aria-busy="true" />;
  }

  if (!board) {
    return (
      <main className="leaderboard">
        <p className="leaderboard-kicker">Classement</p>
        <h1>Les meilleurs dessinateurs</h1>
        {error ? (
          <p className="leaderboard-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="leaderboard-note">
            <Link to="/signin">Connectez-vous</Link> pour voir le classement.
          </p>
        )}
      </main>
    );
  }

  const { leaderboard, me: mine } = board;
  const inTop = leaderboard.some((row) => row.user.id === me.id);

  return (
    <main className="leaderboard">
      <p className="leaderboard-kicker">Classement</p>
      <h1>Les meilleurs dessinateurs</h1>
      <p className="leaderboard-intro">
        Les points se gagnent au <Link to="/challenge">défi du jour</Link> : 10
        par participation, plus 2 par jour d'affilée, jusqu'à 20. À égalité,
        même rang.
      </p>

      {leaderboard.length === 0 ? (
        <p className="leaderboard-note">
          Personne n'est encore classé.{" "}
          <Link to="/challenge">Participez au défi du jour</Link> pour être le
          premier !
        </p>
      ) : (
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th scope="col">Rang</th>
              <th scope="col">Joueur</th>
              <th scope="col">Points</th>
              <th scope="col">Défis</th>
            </tr>
          </thead>
          <tbody>
            {leaderboard.map((row) => (
              <Row
                key={row.user.id}
                rank={row.rank}
                name={row.user.displayUsername ?? row.user.username}
                username={row.user.username}
                points={row.points}
                entries={row.entries}
                isMe={row.user.id === me.id}
              />
            ))}
            {/* Further down: a gap, then my line */}
            {mine && !inTop && (
              <>
                <tr className="leaderboard-gap" aria-hidden="true">
                  <td colSpan="4">…</td>
                </tr>
                <Row
                  rank={mine.rank}
                  name={me.displayUsername ?? me.username}
                  username={me.username}
                  points={mine.points}
                  entries={mine.entries}
                  isMe
                />
              </>
            )}
          </tbody>
        </table>
      )}

      {!mine && leaderboard.length > 0 && (
        <p className="leaderboard-note">
          Vous n'êtes pas encore classé :{" "}
          <Link to="/challenge">participez au défi du jour</Link>.
        </p>
      )}
    </main>
  );
}

function Row({ rank, name, username, points, entries, isMe }) {
  return (
    <tr className={isMe ? "is-me" : undefined}>
      <td>
        <span
          className={`leaderboard-rank${rank <= 3 ? ` is-top-${rank}` : ""}`}
        >
          {formatRank(rank)}
        </span>
      </td>
      <td className="leaderboard-name">
        <Link to={`/users/${encodeURIComponent(username)}`} className="text-inherit hover:underline">
          {name}
        </Link>
        {isMe && <span className="leaderboard-you"> (vous)</span>}
      </td>
      <td>{points}</td>
      <td>{entries}</td>
    </tr>
  );
}
