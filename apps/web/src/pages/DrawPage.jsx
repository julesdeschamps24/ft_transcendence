import { useState } from "react";
import "./DrawPage.css";
import alaualik from "../imgs/alaualik.jpeg";
import judescha from "../imgs/judescha.jpg";
import julifern from "../imgs/julifern.jpg";
import thumbIcon from "../imgs/pouce.png";

const drawings = [
  { id: 1, player: "MasterPoulet", avatar: alaualik, votes: 128, art: "sun" },
  { id: 2, player: "Juju", avatar: julifern, votes: 96, art: "flower" },
  { id: 3, player: "Homeless", avatar: judescha, votes: 74, art: "face" },
  { id: 4, player: "MasterPoulet", avatar: alaualik, votes: 61, art: "house" },
  { id: 5, player: "Juju", avatar: julifern, votes: 48, art: "cloud" },
  { id: 6, player: "Homeless", avatar: judescha, votes: 35, art: "cat" },
];

export default function DrawPage() {
  const [votedDrawings, setVotedDrawings] = useState({});

  const toggleVote = (id) => {
    setVotedDrawings((current) => ({
      ...current,
      [id]: !current[id],
    }));
  };

  return (
    <section className="drawings-page">
      <div className="drawings-gallery">
        <h1>Les dessins</h1>
        <div className="drawings-grid">
          {drawings.map((drawing) => {
            const hasVoted = Boolean(votedDrawings[drawing.id]);
            const voteCount = drawing.votes + (hasVoted ? 1 : 0);

            return (
              <article className="drawing-card" key={drawing.id}>
                <div className={`drawing-preview drawing-preview--${drawing.art}`} aria-label={`Dessin de ${drawing.player}`}>
                  <span className="drawing-art-shape drawing-art-shape--one" />
                  <span className="drawing-art-shape drawing-art-shape--two" />
                  <span className="drawing-art-shape drawing-art-shape--three" />
                </div>
                <div className="drawing-card-footer">
                  <div className="drawing-author">
                    <img src={drawing.avatar} alt="" />
                    <span>{drawing.player}</span>
                  </div>
                  <button
                    className={`drawing-vote ${hasVoted ? "is-voted" : ""}`}
                    type="button"
                    onClick={() => toggleVote(drawing.id)}
                    aria-label={hasVoted ? `Retirer le vote, ${voteCount} votes` : `Voter, ${voteCount} votes`}
                  >
                    <img src={thumbIcon} alt="" />
                    <span>{voteCount}</span>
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