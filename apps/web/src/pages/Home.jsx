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
		<main className="flex-1 px-10 pt-[72px] pb-24 font-hand text-gray-500 max-[720px]:px-5 max-[720px]:pt-12 max-[720px]:pb-[72px]">
			{/* On a phone the buttons come first: the three cards would push them below the screen */}
			<section className="mx-auto max-w-[1080px] text-center max-[720px]:flex max-[720px]:flex-col" aria-labelledby="top-players-title">
				<p className="m-0 mb-1 text-[28px] text-gray-400">Classement</p>
				<h1 id="top-players-title" className="m-0 mb-10 text-[clamp(36px,6vw,64px)] font-bold text-gray-600">Top 3 des joueurs</h1>

				{topPlayers === null && (
					<p className="m-0 mt-5 text-[22px] text-gray-400">
						<Link className="text-blue-300" to="/signin">Connecte-toi</Link> pour voir le classement.
					</p>
				)}
				{topPlayers?.length === 0 && (
					<p className="m-0 mt-5 text-[22px] text-gray-400">
						Personne n'a encore de points. <Link className="text-blue-300" to="/challenge">Participe au défi du jour</Link> !
					</p>
				)}
				{topPlayers?.length > 0 && (
					<>
						<div className="grid grid-cols-3 gap-6 max-[720px]:mx-auto max-[720px]:max-w-[360px] max-[720px]:grid-cols-1">
							{topPlayers.map(({ rank, points, user }) => {
								const name = user.displayUsername ?? user.username;
								return (
									<article className={`relative flex flex-col items-center rounded-2xl border border-gray-300 bg-white px-5 pt-7 pb-6 shadow-[4px_5px_0_#e5e7eb] transition-[transform,box-shadow] duration-300 hover:-translate-y-1.5 hover:-rotate-1 hover:shadow-[7px_9px_0_#d1d5db] ${rank === 2 ? "hover:rotate-1" : rank === 3 ? "hover:-rotate-0.5" : ""}`} key={user.id}>
										<span className="self-start text-[22px] font-bold text-gray-400" style={{ color: RANK_COLORS[rank] }}>#{rank}</span>
										<div className="mt-1 mb-4">
											<Avatar user={user} size={128} className="border-4 border-gray-100" />
										</div>
										<h2 className="m-0 mb-5 text-[30px] font-bold text-gray-600">
											<Link to={`/users/${encodeURIComponent(user.username)}`} className="text-inherit no-underline hover:underline">
												{name}
											</Link>
										</h2>
										<div className="inline-flex items-center gap-2 rounded-lg border border-gray-400 px-4 py-1.5 text-[21px] text-gray-500">
											<span className="font-sans text-lg text-[#ef6f8f]" aria-hidden="true">★</span>
											{points} points
										</div>
									</article>
								);
							})}
						</div>
						<p className="m-0 mt-5 text-[22px] text-gray-400">
							<Link to="/leaderboard">Voir tout le classement</Link>
						</p>
					</>
				)}

				<div className="mx-auto mt-10 grid w-[76%] grid-cols-2 gap-6 max-[720px]:order-first max-[720px]:mt-0 max-[720px]:mb-10 max-[720px]:w-full max-[720px]:grid-cols-1 max-[720px]:gap-4">
					<button className="flex w-full items-center justify-center gap-3 rounded-xl bg-violet-600 px-5 py-3.5 text-[32px] font-bold text-white no-underline shadow-[4px_5px_0_#ddd6fe] transition duration-300 hover:-translate-y-0.5 hover:bg-violet-600 max-[720px]:mx-auto max-[720px]:max-w-[360px]" type="button" onClick={() => navigate('/gallery')}>
						<span className="font-sans text-xl" aria-hidden="true">&#128444;</span>
						Galerie
					</button>
					<button className="flex w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-5 py-3.5 text-[32px] font-bold text-white no-underline shadow-[4px_5px_0_#bfdbfe] transition duration-300 hover:-translate-y-0.5 hover:bg-blue-700 max-[720px]:mx-auto max-[720px]:max-w-[360px]" type="button" onClick={openModeModal}>
						<span className="font-sans text-xl" aria-hidden="true">&#9654;</span>
						Jouer maintenant
					</button>
				</div>
			</section>

			{modeModalOpen && (
				<div className="fixed inset-0 z-50 grid place-items-center bg-gray-900/45 p-5 backdrop-blur-sm" role="presentation" onMouseDown={closeModeModal}>
					<section
						className="relative box-border w-full max-w-[520px] rounded-[18px] border border-gray-300 bg-white p-[30px] text-center shadow-[10px_12px_0_rgb(191_219_254_/_90%)]"
						role="dialog"
						aria-modal="true"
						aria-labelledby="mode-modal-title"
						onMouseDown={(event) => event.stopPropagation()}
					>
						<button className="absolute top-2.5 right-3 cursor-pointer border-0 bg-transparent text-[36px] leading-none text-gray-400" type="button" onClick={closeModeModal} aria-label="Fermer">
							&times;
						</button>
						<p className="m-0 text-[28px] text-gray-400">Nouvelle partie</p>
						<h2 id="mode-modal-title" className="mt-1 mb-6 text-[38px] text-gray-600">Choisis ton mode</h2>

						{!mode ? (
							<div className="grid grid-cols-2 gap-4 max-[720px]:grid-cols-1">
								<button className="flex min-h-[170px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-gray-200 bg-gray-50 text-gray-600 transition hover:-translate-y-1 hover:border-blue-300" type="button" onClick={startSolo}>
									<span className="font-sans text-xl text-blue-600" aria-hidden="true">●</span>
									<strong className="text-[30px]">Solo</strong>
									<small className="text-[17px] text-gray-500">Dessine sur un canvas seul</small>
								</button>
								<button className="flex min-h-[170px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border-2 border-gray-200 bg-gray-50 text-gray-600 transition hover:-translate-y-1 hover:border-blue-300" type="button" onClick={() => { setMode('multi'); setLobbyAction('create'); setLobbyError(''); }}>
									<span className="font-sans text-xl text-blue-600" aria-hidden="true">●●●</span>
									<strong className="text-[30px]">Multi</strong>
									<small className="text-[17px] text-gray-500">Crée un salon avec tes amis</small>
								</button>
							</div>
						) : (
							<>
							{/* Signed out: a way to sign in, instead of forms the server would refuse */}
							{mode === 'multi' && signedIn === false && (
								<div className="flex flex-col items-center gap-2 text-center">
									<p className="m-0 text-xl text-gray-600">Connecte-toi pour créer un salon ou en rejoindre un.</p>
									<div className="mt-[22px] grid w-full grid-cols-[1fr_2fr] gap-3">
										<button type="button" className="cursor-pointer rounded-[9px] border border-gray-300 bg-gray-100 p-3 text-[22px] text-gray-600" onClick={() => setMode('')}>Retour</button>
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
								<div className="mb-4 mt-[-6px] grid grid-cols-2 gap-2">
									<button type="button" className={`cursor-pointer rounded-lg border px-2 py-2 text-[19px] ${lobbyAction === 'create' ? "border-blue-300 bg-blue-50 text-blue-700" : "border-gray-300 bg-gray-50 text-gray-600"}`} onClick={() => { setLobbyAction('create'); setLobbyError(''); }}>Créer un salon</button>
									<button type="button" className={`cursor-pointer rounded-lg border px-2 py-2 text-[19px] ${lobbyAction === 'join' ? "border-blue-300 bg-blue-50 text-blue-700" : "border-gray-300 bg-gray-50 text-gray-600"}`} onClick={() => { setLobbyAction('join'); setLobbyError(''); }}>Rejoindre</button>
								</div>
							)}
							{mode === 'multi' && signedIn === false ? null : mode === 'multi' && lobbyAction === 'join' ? (
								<form className="grid text-left" onSubmit={joinLobby}>
									<label className="mt-2.5 mb-1.5 text-xl font-bold text-gray-600" htmlFor="room-code">Code du salon</label>
									<input
										id="room-code"
										value={lobby.code}
										onChange={(event) => setLobby((current) => ({ ...current, code: event.target.value.toUpperCase() }))}
										maxLength={10}
										placeholder="Ex. ABCD2345"
										required
										className="box-border w-full rounded-lg border border-gray-300 bg-white px-3 py-[11px] text-xl text-gray-700"
									/>
									<label className="mt-2.5 mb-1.5 text-xl font-bold text-gray-600" htmlFor="join-room-password">Mot de passe <small>(si demandé)</small></label>
									<input
										id="join-room-password"
										type="password"
										value={lobby.password}
										onChange={(event) => setLobby((current) => ({ ...current, password: event.target.value }))}
										maxLength={40}
										placeholder="Mot de passe du salon"
										className="box-border w-full rounded-lg border border-gray-300 bg-white px-3 py-[11px] text-xl text-gray-700"
									/>
									{lobbyError && (
										<p className="mt-3 mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left font-sans text-[13px] leading-[1.4] text-red-700" role="alert">
											{lobbyError}
											{lobbyError.startsWith('Connecte-toi') && <> <Link to="/signin">Se connecter</Link></>}
										</p>
									)}
									<div className="mt-[22px] grid grid-cols-[1fr_2fr] gap-3">
										<button type="button" className="cursor-pointer rounded-[9px] border border-gray-300 bg-gray-100 p-3 text-[22px] text-gray-600" onClick={() => setMode('')}>Retour</button>
										<button className="cursor-pointer rounded-[9px] bg-blue-600 p-3 text-[22px] font-bold text-white" type="submit">Rejoindre</button>
									</div>
								</form>
							) : (
							<form className="grid text-left" onSubmit={createLobby}>
								<label className="mt-2.5 mb-1.5 text-xl font-bold text-gray-600" htmlFor="room-name">Nom du salon</label>
								<input
									id="room-name"
									value={lobby.roomName}
									onChange={(event) => setLobby((current) => ({ ...current, roomName: event.target.value }))}
									maxLength={40}
									placeholder="Le salon des champions"
									required
									autoFocus
									className="box-border w-full rounded-lg border border-gray-300 bg-white px-3 py-[11px] text-xl text-gray-700"
								/>
								<label className="mt-2.5 mb-1.5 text-xl font-bold text-gray-600" htmlFor="room-password">Mot de passe <small>(optionnel)</small></label>
								<input
									id="room-password"
									type="password"
									value={lobby.password}
									onChange={(event) => setLobby((current) => ({ ...current, password: event.target.value }))}
									maxLength={40}
									placeholder="Mot de passe"
									className="box-border w-full rounded-lg border border-gray-300 bg-white px-3 py-[11px] text-xl text-gray-700"
								/>
								<label className="mt-2.5 mb-1.5 text-xl font-bold text-gray-600" htmlFor="player-count">Nombre de joueurs maximum</label>
								<select
									id="player-count"
									value={lobby.playerCount}
									onChange={(event) => setLobby((current) => ({ ...current, playerCount: Number(event.target.value) }))}
									className="box-border w-full rounded-lg border border-gray-300 bg-white px-3 py-[11px] text-xl text-gray-700"
								>
									{/* 3 at least: the server refuses to start a game with fewer */}
									{[3, 4, 5, 6, 7, 8].map((count) => (
										<option key={count} value={count}>{count} joueurs</option>
									))}
								</select>
								<div className="mt-[22px] grid grid-cols-[1fr_2fr] gap-3">
									<button type="button" className="cursor-pointer rounded-[9px] border border-gray-300 bg-gray-100 p-3 text-[22px] text-gray-600" onClick={() => setMode('')}>Retour</button>
									<button className="cursor-pointer rounded-[9px] bg-blue-600 p-3 text-[22px] font-bold text-white" type="submit">Créer le salon</button>
								</div>
							</form>
							)}
							{lobbyError && lobbyAction === 'create' && (
								<p className="mt-3 mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-left font-sans text-[13px] leading-[1.4] text-red-700" role="alert">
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