import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import BoardFiles from "../components/BoardFiles.jsx";
import { request } from "../lib/api.js";
import { errorMessage, NETWORK_ERROR } from "../lib/messages.js";
import "./BoardFilesPage.css";

// The files of one board, on their own page until the board's page exists:
// there, BoardFiles will sit next to the canvas
export default function BoardFilesPage() {
  const { id } = useParams();
  // loading, signedOut, error, or ready with the board and who is signed in
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // 200 with null when nobody is signed in, no console error
        const session = await request("/api/auth/get-session");
        if (!active) return;
        if (!session.body?.user) {
          setState({ status: "signedOut" });
          return;
        }
        const res = await request(`/api/boards/${id}`);
        if (!active) return;
        if (res.status !== 200) {
          setState({ status: "error", message: errorMessage(res) });
          return;
        }
        setState({
          status: "ready",
          me: session.body.user,
          board: res.body.board,
        });
      } catch {
        if (active) setState({ status: "error", message: NETWORK_ERROR });
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (state.status === "loading") {
    return <main className="board-files-page" aria-busy="true" />;
  }

  return (
    <main className="board-files-page">
      {state.status === "signedOut" && (
        <p className="board-files-page-message">
          <Link to="/signin">Connectez-vous</Link> pour voir les fichiers de ce
          tableau.
        </p>
      )}
      {state.status === "error" && (
        <p className="board-files-page-message" role="alert">
          {state.message}
        </p>
      )}
      {state.status === "ready" && (
        <>
          <p className="board-files-page-kicker">Tableau</p>
          <h1>{state.board.title}</h1>
          <BoardFiles
            boardId={state.board.id}
            ownerId={state.board.ownerId}
            me={state.me}
          />
        </>
      )}
    </main>
  );
}
