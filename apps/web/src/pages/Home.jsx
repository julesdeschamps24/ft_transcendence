import './Home.css';
import alaualik from '../imgs/alaualik.jpeg';
import judescha from '../imgs/judescha.jpg';
import julifern from '../imgs/julifern.jpg';
import { Link } from 'react-router';

const players = [
	{ rank: 1, username: 'MasterPoulet', avatar: alaualik, color: '#ffcc00' },
	{ rank: 2, username: 'Juju', avatar: julifern, color: '#c0c0c0' },
	{ rank: 3, username: 'Homeless', avatar: judescha, color: '#cd7f32' },
];

function Home() {
	return (
		<main className="home">
			<section className="top-players" aria-labelledby="top-players-title">
				<p className="section-kicker">Classement</p>
				<h1 id="top-players-title">Top 3 des joueurs</h1>

				<div className="players-grid">
					{players.map((player) => (
						<article className={`player-card player-card--${player.rank}`} key={player.username}>
							<span className="player-rank" style={{ color: player.color }}>#{player.rank}</span>
							<img src={player.avatar} alt={`Photo de profil de ${player.username}`} />
							<h2>{player.username}</h2>
							<a href={`/joueurs/${player.username.toLowerCase()}`}>Voir le profil</a>
						</article>
					))}
				</div>

				<Link to="/draw">
					<button className="play-button" type="button">
						<span aria-hidden="true">&#9654;</span>
						Jouer maintenant
					</button>
				</Link>
			</section>
		</main>
	);
}

export default Home;