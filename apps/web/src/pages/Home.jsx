import './Home.css';
import { Link, useNavigate } from 'react-router';
import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import Avatar from '../components/Avatar.jsx';

const RANK_COLORS = { 1: '#ffcc00', 2: '#c0c0c0', 3: '#cd7f32' };

function Home() {
	const navigate = useNavigate();
	// The top 3 of the leaderboard (daily challenge points): undefined while
	// loading, null when nobody is signed in (the leaderboard needs a session)
	const [topPlayers, setTopPlayers] = useState(undefined);
	// null while unknown: playing with others needs an account
	const [signedIn, setSignedIn] = useState(null);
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

	useEffect(() => {
		// The page may be left before the answers arrive
		let active = true;
		const loadTopPlayers = async () => {
			try {
				// 200 with null when nobody is signed in, no console error
				const session = await apiRequest('/api/auth/get-session');
				if (active) setSignedIn(Boolean(session?.user));
				if (!session?.user) {
					if (active) setTopPlayers(null);
					return;
				}
				const { leaderboard } = await apiRequest('/api/leaderboard?limit=3');
				if (active) setTopPlayers(leaderboard);
			} catch {
				if (active) setTopPlayers([]);
			}
		};
		loadTopPlayers();
		return () => {
			active = false;
		};
	}, []);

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
			{/* On a phone the buttons come first: the three cards would push them below the screen */}
			<section className="top-players max-[720px]:flex max-[720px]:flex-col" aria-labelledby="top-players-title">
				<p className="section-kicker">Classement</p>
				<h1 id="top-players-title">Top 3 du défi du jour</h1>

				{topPlayers === null && (
					<p className="top-players-note">
						<Link to="/signin">Connecte-toi</Link> pour voir le classement.
					</p>
				)}
				{topPlayers?.length === 0 && (
					<p className="top-players-note">
						Personne n'a encore de points. <Link to="/challenge">Participe au défi du jour</Link> !
					</p>
				)}
				{topPlayers?.length > 0 && (
					<>
						<div className="players-grid">
							{topPlayers.map(({ rank, points, user }) => {
								const name = user.displayUsername ?? user.username;
								return (
									<article className={`player-card player-card--${rank}`} key={user.id}>
										<span className="player-rank" style={{ color: RANK_COLORS[rank] }}>#{rank}</span>
										<div className="mt-1 mb-4">
											<Avatar user={user} size={128} className="border-4 border-gray-100" />
										</div>
										<h2>
											<Link to={`/users/${encodeURIComponent(user.username)}`} className="text-inherit no-underline hover:underline">
												{name}
											</Link>
										</h2>
										<div className="player-votes">
											<span aria-hidden="true">★</span>
											{points} points
										</div>
									</article>
								);
							})}
						</div>
						<p className="top-players-note">
							<Link to="/leaderboard">Voir tout le classement</Link>
						</p>
					</>
				)}

				<div className="home-actions max-[720px]:order-first max-[720px]:mt-0 max-[720px]:mb-10">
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
									<small>Crée un salon avec tes amis</small>
								</button>
							</div>
						) : (
							<>
							{/* Signed out: a way to sign in, instead of forms the server would refuse */}
							{mode === 'multi' && signedIn === false && (
								<div className="flex flex-col items-center gap-2 text-center">
									<p className="m-0 text-xl text-gray-600">Connecte-toi pour créer un salon ou en rejoindre un.</p>
									<div className="lobby-actions w-full">
										<button type="button" className="lobby-back" onClick={() => setMode('')}>Retour</button>
										<Link
											to="/signin"
											className="rounded-[9px] bg-blue-600 p-3 text-center text-[22px] font-bold text-white no-underline hover:bg-blue-700"
										>
											Se connecter
										</Link>
									</div>
								</div>
							)}
							{mode === 'multi' && signedIn !== false && (
								<div className="lobby-tabs">
									<button type="button" className={lobbyAction === 'create' ? 'is-active' : ''} onClick={() => { setLobbyAction('create'); setLobbyError(''); }}>Créer un salon</button>
									<button type="button" className={lobbyAction === 'join' ? 'is-active' : ''} onClick={() => { setLobbyAction('join'); setLobbyError(''); }}>Rejoindre</button>
								</div>
							)}
							{mode === 'multi' && signedIn === false ? null : mode === 'multi' && lobbyAction === 'join' ? (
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
									{lobbyError && (
										<p className="lobby-error" role="alert">
											{lobbyError}
											{lobbyError.startsWith('Connecte-toi') && <> <Link to="/signin">Se connecter</Link></>}
										</p>
									)}
									<div className="lobby-actions">
										<button type="button" className="lobby-back" onClick={() => setMode('')}>Retour</button>
										<button type="submit">Rejoindre</button>
									</div>
								</form>
							) : (
							<form className="lobby-form" onSubmit={createLobby}>
								<label htmlFor="room-name">Nom du salon</label>
								<input
									id="room-name"
									value={lobby.roomName}
									onChange={(event) => setLobby((current) => ({ ...current, roomName: event.target.value }))}
									maxLength={40}
									placeholder="Le salon des champions"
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
								<label htmlFor="player-count">Nombre de joueurs maximum</label>
								<select
									id="player-count"
									value={lobby.playerCount}
									onChange={(event) => setLobby((current) => ({ ...current, playerCount: Number(event.target.value) }))}
								>
									{/* 3 at least: the server refuses to start a game with fewer */}
									{[3, 4, 5, 6, 7, 8].map((count) => (
										<option key={count} value={count}>{count} joueurs</option>
									))}
								</select>
								<div className="lobby-actions">
									<button type="button" className="lobby-back" onClick={() => setMode('')}>Retour</button>
									<button type="submit">Créer le salon</button>
								</div>
							</form>
							)}
							{lobbyError && lobbyAction === 'create' && (
								<p className="lobby-error" role="alert">
									{lobbyError}
									{lobbyError.startsWith('Connecte-toi') && <> <Link to="/signin">Se connecter</Link></>}
								</p>
							)}
							</>
						)}
					</section>
				</div>
			)}
		</main>
	);
}

export default Home;