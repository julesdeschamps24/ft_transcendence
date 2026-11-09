import { Link } from "react-router";
import "./Footer.css";

function Footer() {
  return (
    <footer className="site-footer">
      <nav aria-label="Legal" className="site-footer__links">
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms of Service</Link>
      </nav>
      <p className="site-footer__credit">
        &copy; Website built by Julio, 1 OQTF and 2 others randoms with React
      </p>
    </footer>
  );
}

export default Footer;
