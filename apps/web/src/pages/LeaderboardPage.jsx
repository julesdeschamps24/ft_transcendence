import { useEffect, useState } from "react";
import { Link } from "react-router";
import { request } from "../lib/api.js";
import { formatRank } from "../lib/badges.js";
import { errorMessage, NETWORK_ERROR } from "../lib/messages.js";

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
    return <main className="mx-auto box-border max-w-[760px] px-4 pt-10 pb-[72px] font-hand text-gray-500 sm:px-10 sm:pt-14 sm:pb-24" aria-busy="true" />;
  }

  if (!board) {
    return (
      <main className="mx-auto box-border max-w-[760px] px-4 pt-10 pb-[72px] font-hand text-gray-500 sm:px-10 sm:pt-14 sm:pb-24">
        <p className="m-0 text-center text-[28px] text-gray-400">Classement</p>
        <h1 className="m-0 mb-3 text-center text-[clamp(36px,6vw,56px)] text-gray-600">Les meilleurs dessinateurs</h1>
        {error ? (
          <p className="my-4 text-center font-sans text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : (
          <p className="mt-6 mb-7 text-center text-2xl">
            <Link className="text-blue-600" to="/signin">Connecte-toi</Link> pour voir le classement.
          </p>
        )}
      </main>
    );
  }

  const { leaderboard, me: mine } = board;
  const inTop = leaderboard.some((row) => row.user.id === me.id);

  return (
    <main className="mx-auto box-border max-w-[760px] px-4 pt-10 pb-[72px] font-hand text-gray-500 sm:px-10 sm:pt-14 sm:pb-24">
      <p className="m-0 text-center text-[28px] text-gray-400">Classement</p>
      <h1 className="m-0 mb-3 text-center text-[clamp(36px,6vw,56px)] text-gray-600">Les meilleurs dessinateurs</h1>
      <p className="mb-7 mt-0 text-center text-2xl">
        Les points se gagnent au <Link className="text-blue-600" to="/challenge">défi du jour</Link> : 10
        par participation, plus 2 par jour d'affilée, jusqu'à 20. À égalité,
        même rang.
      </p>

      {leaderboard.length === 0 ? (
        <p className="mt-6 mb-7 text-center text-2xl">
          Personne n'est encore classé.{" "}
          <Link className="text-blue-600" to="/challenge">Participe au défi du jour</Link> pour être le
          premier !
        </p>
      ) : (
        <table className="w-full overflow-hidden rounded-2xl border border-separate border-spacing-0 border-gray-200 bg-white text-[26px] shadow-[5px_6px_0_#e5e7eb] max-[600px]:text-[22px]">
          <thead>
            <tr>
              <th className="border-b border-gray-200 px-4 py-3 text-left text-[22px] font-semibold text-gray-400 max-[600px]:px-2.5 max-[600px]:py-2" scope="col">Rang</th>
              <th className="border-b border-gray-200 px-4 py-3 text-left text-[22px] font-semibold text-gray-400 max-[600px]:px-2.5 max-[600px]:py-2" scope="col">Joueur</th>
              <th className="border-b border-gray-200 px-4 py-3 text-right text-[22px] font-semibold text-gray-400 max-[600px]:px-2.5 max-[600px]:py-2" scope="col">Points</th>
              <th className="border-b border-gray-200 px-4 py-3 text-right text-[22px] font-semibold text-gray-400 max-[600px]:px-2.5 max-[600px]:py-2" scope="col">Défis</th>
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
                <tr aria-hidden="true">
                  <td className="px-4 py-0.5 text-center text-gray-400 max-[600px]:px-2.5" colSpan="4">…</td>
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
        <p className="mt-6 mb-0 text-center text-2xl">
          Tu n'es pas encore classé :{" "}
          <Link className="text-blue-600" to="/challenge">participe au défi du jour</Link>.
        </p>
      )}
    </main>
  );
}

function Row({ rank, name, username, points, entries, isMe }) {
  return (
    <tr className={isMe ? "is-me" : undefined}>
      <td className={`border-b border-gray-100 px-4 py-2.5 text-gray-600 max-[600px]:px-2.5 max-[600px]:py-2 ${isMe ? "bg-blue-50" : ""}`}>
        <span
          className={`inline-grid h-11 min-w-11 place-items-center rounded-full font-bold ${rank === 1 ? "bg-[#ffcc00] text-white" : rank === 2 ? "bg-[#c0c0c0] text-white" : rank === 3 ? "bg-[#cd7f32] text-white" : ""}`}
        >
          {formatRank(rank)}
        </span>
      </td>
      <td className={`wrap-anywhere border-b border-gray-100 px-4 py-2.5 text-gray-600 max-[600px]:px-2.5 max-[600px]:py-2 ${isMe ? "bg-blue-50" : ""}`}>
        <Link to={`/users/${encodeURIComponent(username)}`} className="text-inherit hover:underline">
          {name}
        </Link>
        {isMe && <span className="text-blue-600"> (toi)</span>}
      </td>
      <td className={`border-b border-gray-100 px-4 py-2.5 text-right text-gray-600 max-[600px]:px-2.5 max-[600px]:py-2 ${isMe ? "bg-blue-50" : ""}`}>{points}</td>
      <td className={`border-b border-gray-100 px-4 py-2.5 text-right text-gray-600 max-[600px]:px-2.5 max-[600px]:py-2 ${isMe ? "bg-blue-50" : ""}`}>{entries}</td>
    </tr>
  );
}
