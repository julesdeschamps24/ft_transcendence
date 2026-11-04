import { useState } from "react";
import { Link, useNavigate } from "react-router";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";
import "./SignIn.css";

export default function SignIn() {
  const navigate = useNavigate();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    navigate("/");
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-kicker">Ravi de vous revoir</p>
        <h1>Connexion</h1>

        <label htmlFor="signin-email">Mail</label>
        <input id="signin-email" name="email" type="email" autoComplete="email" required />

        <label htmlFor="signin-password">Mot de passe</label>
        <div className="password-input">
          <input
            id="signin-password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="current-password"
            required
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={isPasswordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
          >
            <img src={isPasswordVisible ? closeEye : openEye} alt="" />
          </button>
        </div>

        <button type="submit">Se connecter</button>
        <p className="auth-switch">
          Pas encore de compte ? <Link to="/signup">S&apos;inscrire</Link>
        </p>
      </form>
    </section>
  );
}