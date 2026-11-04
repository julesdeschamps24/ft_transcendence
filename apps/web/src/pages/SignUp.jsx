import { useState } from "react";
import { Link, useNavigate } from "react-router";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";
import "./SignUp.css";

export default function SignUp() {
  const navigate = useNavigate();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const validatePasswords = (nextPassword = password, nextConfirmation = confirmation) => {
    const error = nextConfirmation && nextPassword !== nextConfirmation
      ? "Les mots de passe ne correspondent pas."
      : "";
    setPasswordError(error);
    return !error;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setHasSubmitted(true);

    if (!validatePasswords()) {
      return;
    }

    navigate("/");
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-kicker">Bienvenue</p>
        <h1>Inscription</h1>

        <label htmlFor="signup-username">Pseudo</label>
        <input id="signup-username" name="username" type="text" autoComplete="username" required />

        <label htmlFor="signup-email">Mail</label>
        <input id="signup-email" name="email" type="email" autoComplete="email" required />

        <label htmlFor="signup-password">Mot de passe</label>
        <div className="password-input">
          <input
            id="signup-password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => {
              const nextPassword = event.target.value;
              setPassword(nextPassword);
              if (hasSubmitted) {
                validatePasswords(nextPassword, confirmation);
              }
            }}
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

        <label htmlFor="signup-confirm-password">Confirmation du mot de passe</label>
        <div className="password-input">
          <input
            id="signup-confirm-password"
            name="confirmPassword"
            type={isConfirmationVisible ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmation}
            aria-invalid={hasSubmitted && Boolean(passwordError)}
            aria-describedby={hasSubmitted && passwordError ? "signup-password-error" : undefined}
            onChange={(event) => {
              const nextConfirmation = event.target.value;
              setConfirmation(nextConfirmation);
              if (hasSubmitted) {
                validatePasswords(password, nextConfirmation);
              }
            }}
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={
              isConfirmationVisible
                ? "Masquer la confirmation du mot de passe"
                : "Afficher la confirmation du mot de passe"
            }
            onClick={() => setIsConfirmationVisible((visible) => !visible)}
          >
            <img src={isConfirmationVisible ? closeEye : openEye} alt="" />
          </button>
        </div>
        {hasSubmitted && passwordError && (
          <p id="signup-password-error" className="password-error" role="alert">
            {passwordError}
          </p>
        )}

        <button type="submit">Créer mon compte</button>
        <p className="auth-switch">
          Déjà inscrit ? <Link to="/signin">Se connecter</Link>
        </p>
      </form>
    </section>
  );
}