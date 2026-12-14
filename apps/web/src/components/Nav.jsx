import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { apiRequest } from '../lib/api';
import { withNext } from '../lib/next.js';
import { connectSocket, socket } from '../lib/socket';
import Avatar from './Avatar.jsx';

// Shared look of every link and button of the menu. NavLink tells us when a
// link is the current page: it gets the dark background, and NavLink adds
// aria-current="page" for screen readers.
const itemClass = (isActive = false) =>
  `flex items-center gap-2 rounded-xl px-3 py-1 no-underline shadow-[4px_5px_0_#bfdbfe] transition-colors duration-300 hover:bg-gray-500 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
    isActive ? 'bg-gray-500 text-white' : 'text-gray-600'
  }`;

function Nav() {
  const navigate = useNavigate();
  const location = useLocation();
  // Signing in from the menu comes back to the current page, a drawing
  // included. Not from a sign-in page itself: it keeps its own ?next=
  const here = location.pathname.startsWith('/sign') ? null : location.pathname + location.search;
  const [user, setUser] = useState(null);
  // Mobile only: is the menu open?
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // The socket stays open while someone is signed in, on every page:
    // friends see them online and they get chat messages anywhere.
    // connectSocket() does nothing if the socket is already open or opening.
    const loadSession = () => {
      apiRequest('/api/auth/get-session')
        .then((result) => {
          const nextUser = result?.user ?? null;
          setUser(nextUser);
          if (nextUser) connectSocket();
          else socket.disconnect();
        })
        .catch(() => setUser(null));
    };
    const handleAuthChanged = () => loadSession();
    loadSession();
    window.addEventListener('auth-changed', handleAuthChanged);
    return () => window.removeEventListener('auth-changed', handleAuthChanged);
  }, []);

  const close = () => setOpen(false);

  const signOut = async () => {
    close();
    try {
      await apiRequest('/api/auth/sign-out', { method: 'POST' });
      setUser(null);
      socket.disconnect();
      navigate('/');
    } catch {
      // The session may already have expired; keep the navigation usable.
      setUser(null);
      socket.disconnect();
    }
  };

  // One menu entry: a NavLink styled like the others, that closes the
  // mobile menu when followed
  const item = (to, label, end = false) => (
    <li>
      <NavLink to={to} end={end} onClick={close} className={({ isActive }) => itemClass(isActive)}>
        {label}
      </NavLink>
    </li>
  );

  return (
    <nav
      aria-label="Navigation principale"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-gray-100 px-4 py-3 font-hand text-2xl font-bold text-gray-500 sm:px-10 sm:py-5"
    >
      <Link to="/" onClick={close} className="text-3xl text-gray-500 no-underline">
        ft_transcendence
      </Link>

      {/* Under 1280 px the links do not fit on one line: they hide behind
          this button. aria-expanded tells screen readers if the menu is open. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="nav-links"
        onClick={() => setOpen(!open)}
        className={`${itemClass()} cursor-pointer xl:hidden`}
      >
        {open ? 'Fermer' : 'Menu'}
      </button>

      <ul
        id="nav-links"
        className={`${open ? 'flex' : 'hidden'} m-0 w-full list-none flex-col gap-3 p-0 xl:flex xl:w-auto xl:flex-row xl:flex-wrap xl:items-center xl:justify-end`}
      >
        {item('/', 'Accueil', true)}
        {item('/gallery', 'Galerie')}
        {item('/challenge', 'Défi')}
        {item('/leaderboard', 'Classement')}
        {user ? (
          <>
            {item('/friends', 'Amis')}
            {item('/messages', 'Messages')}
            {item('/settings', 'Paramètres')}
            <li>
              <NavLink
                to={`/users/${user.username}`}
                onClick={close}
                className={({ isActive }) => itemClass(isActive)}
              >
                <Avatar user={user} size={32} />
                <span className="truncate">{user.displayUsername ?? user.username}</span>
              </NavLink>
            </li>
            <li>
              <button
                type="button"
                onClick={signOut}
                className={`${itemClass()} w-full cursor-pointer xl:w-auto`}
              >
                Déconnexion
              </button>
            </li>
          </>
        ) : (
          <>
            {item(withNext('/signin', here), 'Connexion')}
            {item(withNext('/signup', here), 'Inscription')}
          </>
        )}
      </ul>
    </nav>
  );
}

export default Nav;
