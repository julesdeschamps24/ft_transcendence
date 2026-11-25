import './Home.css';
import alaualik from '../imgs/alaualik.jpeg';
import judescha from '../imgs/judescha.jpg';
import julifern from '../imgs/julifern.jpg';
import { useNavigate } from 'react-router';
import { useState } from 'react';
import { apiRequest } from '../lib/api';

const players = [
	{ rank: 1, username: 'MasterPoulet', avatar: alaualik, color: '#ffcc00', positiveVotes: 128 },
	{ rank: 2, username: 'Juju', avatar: julifern, color: '#c0c0c0', positiveVotes: 96 },
	{ rank: 3, username: 'Homeless', avatar: judescha, color: '#cd7f32', positiveVotes: 74 },
];

function Home() {
	const navigate = useNavigate();
	const [modeModalOpen, setModeModalOpen] = useState(false);
	const [mode, setMode] = useState('');
	const [lobbyAction, setLobbyAction] = useState('create');
	const [lobbyError, setLobbyError] = useState('');
	const [lobby, setLobby] = useState({
		roomName: '',
		password: '',
		playerCount: 4,
		code: '',
	});

	const openModeModal = () => {
		setMode('');
		setModeModalOpen(true);
	};

	const closeModeModal = () => {
		setModeModalOpen(false);
		setMode('');
	};

	const startSolo = () => {
		closeModeModal();
		navigate('/draw');
	};

	const createLobby = (event) => {
		event.preventDefault();
		if (!lobby.roomName.trim()) return;
		setLobbyError('');
		apiRequest('/api/boards', {
			method: 'POST',
			body: JSON.stringify({
				title: lobby.roomName.trim(),
				password: lobby.password,
				maxPlayers: lobby.playerCount,
			}),
		})
			.then(({ board }) => {
				closeModeModal();
				navigate(`/lobby/${board.id}`);
			})
			.catch((error) => {
				setLobbyError(error.message === 'UNAUTHENTICATED'
					? 'Connecte-toi pour créer un salon.'
					: 'Impossible de créer le salon. Vérifie ta connexion puis réessaie.');
			});
	};

	const joinLobby = (event) => {
		event.preventDefault();
		setLobbyError('');
		apiRequest('/api/boards/join', {
			method: 'POST',
			body: JSON.stringify({ code: lobby.code, password: lobby.password }),
		})
			.then(({ board }) => {
				closeModeModal();
				navigate(`/lobby/${board.id}`);
			})
			.catch((error) => {
				const messages = {
					BOARD_NOT_FOUND: 'Code de salon inconnu. Vérifie le code puis réessaie.',
					BOARD_FULL: 'Ce salon a atteint sa limite de joueurs.',
					GAME_ALREADY_STARTED: 'La partie a déjà commencé, tu ne peux plus rejoindre ce salon.',
					INVALID_ROOM_PASSWORD: 'Mot de passe incorrect.',
					TOO_MANY_ATTEMPTS: 'Trop de tentatives. Patiente quelques minutes avant de réessayer.',
					UNAUTHENTICATED: 'Connecte-toi pour rejoindre un salon.',
				};
				setLobbyError(messages[error.message] ?? 'Impossible de rejoindre le salon. Vérifie le code et réessaie.');
			});
	};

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
							<div className="player-votes" aria-label={`${player.positiveVotes} votes positifs`}>
								<span aria-hidden="true">♥</span>
								{player.positiveVotes} votes positifs
							</div>
						</article>
					))}
				</div>

				<div className="home-actions">
					<button className="play-button drawings-button" type="button" onClick={() => navigate('/gallery')}>
						<span aria-hidden="true">&#128444;</span>
						Galerie
					</button>
					<button className="play-button" type="button" onClick={openModeModal}>
						<span aria-hidden="true">&#9654;</span>
						Jouer maintenant
					</button>
				</div>
			</section>

			{modeModalOpen && (
				<div className="mode-modal-backdrop" role="presentation" onMouseDown={closeModeModal}>
					<section
						className="mode-modal"
						role="dialog"
						aria-modal="true"
						aria-labelledby="mode-modal-title"
						onMouseDown={(event) => event.stopPropagation()}
					>
						<button className="mode-modal-close" type="button" onClick={closeModeModal} aria-label="Fermer">
							&times;
						</button>
						<p className="section-kicker">Nouvelle partie</p>
						<h2 id="mode-modal-title">Choisis ton mode</h2>

						{!mode ? (
							<div className="mode-options">
								<button type="button" onClick={startSolo}>
									<span aria-hidden="true">●</span>
									<strong>Solo</strong>
									<small>Dessine sur un canvas seul</small>
								</button>
								<button type="button" onClick={() => { setMode('multi'); setLobbyAction('create'); setLobbyError(''); }}>
									<span aria-hidden="true">●●●</span>
									<strong>Multi</strong>
									<small>Crée un lobby avec tes amis</small>
								</button>
							</div>
						) : (
							<>
							{mode === 'multi' && (
								<div className="lobby-tabs">
									<button type="button" className={lobbyAction === 'create' ? 'is-active' : ''} onClick={() => { setLobbyAction('create'); setLobbyError(''); }}>Créer un salon</button>
									<button type="button" className={lobbyAction === 'join' ? 'is-active' : ''} onClick={() => { setLobbyAction('join'); setLobbyError(''); }}>Rejoindre</button>
								</div>
							)}
							{mode === 'multi' && lobbyAction === 'join' ? (
								<form className="lobby-form" onSubmit={joinLobby}>
									<label htmlFor="room-code">Code du salon</label>
									<input
										id="room-code"
										value={lobby.code}
										onChange={(event) => setLobby((current) => ({ ...current, code: event.target.value.toUpperCase() }))}
										maxLength={10}
										placeholder="Ex. ABCD2345"
										required
									/>
									<label htmlFor="join-room-password">Mot de passe <small>(si demandé)</small></label>
									<input
										id="join-room-password"
										type="password"
										value={lobby.password}
										onChange={(event) => setLobby((current) => ({ ...current, password: event.target.value }))}
										maxLength={40}
										placeholder="Mot de passe du salon"
									/>
									{lobbyError && <p className="lobby-error" role="alert">{lobbyError}</p>}
									<div className="lobby-actions">
										<button type="button" className="lobby-back" onClick={() => setMode('')}>Retour</button>
										<button type="submit">Rejoindre</button>
									</div>
								</form>
							) : (
							<form className="lobby-form" onSubmit={createLobby}>
								<label htmlFor="room-name">Nom de la room</label>
								<input
									id="room-name"
									value={lobby.roomName}
									onChange={(event) => setLobby((current) => ({ ...current, roomName: event.target.value }))}
									maxLength={40}
									placeholder="Room des champions"
									required
									autoFocus
								/>
								<label htmlFor="room-password">Mot de passe <small>(optionnel)</small></label>
								<input
									id="room-password"
									type="password"
									value={lobby.password}
									onChange={(event) => setLobby((current) => ({ ...current, password: event.target.value }))}
									maxLength={40}
									placeholder="Mot de passe"
								/>
								<label htmlFor="player-count">Nombre de joueurs</label>
								<select
									id="player-count"
									value={lobby.playerCount}
									onChange={(event) => setLobby((current) => ({ ...current, playerCount: Number(event.target.value) }))}
								>
									{[2, 3, 4, 5, 6, 7, 8].map((count) => (
										<option key={count} value={count}>{count} joueurs</option>
									))}
								</select>
								<div className="lobby-actions">
									<button type="button" className="lobby-back" onClick={() => setMode('')}>Retour</button>
									<button type="submit">Créer le lobby</button>
								</div>
							</form>
							)}
							{lobbyError && lobbyAction === 'create' && <p className="lobby-error" role="alert">{lobbyError}</p>}
							</>
						)}
					</section>
				</div>
			)}
		</main>
	);
}

export default Home;