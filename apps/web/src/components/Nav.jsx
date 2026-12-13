import './Nav.css';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiRequest } from '../lib/api';
import { socket } from '../lib/socket';

function Nav() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    // The socket stays open while someone is signed in, on every page:
    // friends see them online and they get chat messages anywhere.
    // connect() does nothing if the socket is already open.
    const loadSession = () => {
      apiRequest('/api/auth/get-session')
        .then((result) => {
          const nextUser = result?.user ?? null;
          setUser(nextUser);
          if (nextUser) socket.connect();
          else socket.disconnect();
        })
        .catch(() => setUser(null));
    };
    const handleAuthChanged = () => loadSession();
    loadSession();
    window.addEventListener('auth-changed', handleAuthChanged);
    return () => window.removeEventListener('auth-changed', handleAuthChanged);
  }, []);

  const signOut = async () => {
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

  return (
    <nav>
      <ul>
        <li>Logo</li>
        <li><Link to="/">Accueil</Link></li>
        <li><Link to="/gallery">Galerie</Link></li>
        <li><Link to="/challenge">Défi</Link></li>
        <li><Link to="/leaderboard">Classement</Link></li>
        {user ? (
          <>
            <li className="nav-user">{user.displayUsername ?? user.username}</li>
            <li><button type="button" onClick={signOut}>Déconnexion</button></li>
          </>
        ) : (
          <>
            <li><Link to="/signin">Connexion</Link></li>
            <li><Link to="/signup">Inscription</Link></li>
          </>
        )}
      </ul>
    </nav>
  );
}

export default Nav;