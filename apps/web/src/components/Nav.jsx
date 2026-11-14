import './Nav.css';
import { Link } from 'react-router';

function Nav() {
  return (
    <nav>
      <ul>
        <li>Logo</li>
        <li><Link to="/">Accueil</Link></li>
        <li><Link to="/gallery">Galerie</Link></li>
        <li><Link to="/challenge">Défi</Link></li>
        <li><Link to="/leaderboard">Classement</Link></li>
        <li><Link to="/signin">Connexion</Link></li>
        <li><Link to="/signup">Inscription</Link></li>
      </ul>
    </nav>
  );
}

export default Nav;