import './Nav.css';
import { Link } from 'react-router';

function Nav() {
  return (
    <nav>
      <ul>
        <li>Logo</li>
        <li><Link to="/">Accueil</Link></li>
        <li><Link to="/">Connexion</Link></li>
        <li><Link to="/">Inscription</Link></li>
      </ul>
    </nav>
  );
}

export default Nav;