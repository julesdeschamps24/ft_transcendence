import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { apiRequest } from "../lib/api";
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
  const [requestError, setRequestError] = useState("");

  const validatePasswords = (nextPassword = password, nextConfirmation = confirmation) => {
    const error = nextConfirmation && nextPassword !== nextConfirmation
      ? "Les mots de passe ne correspondent pas."
      : "";
    setPasswordError(error);
    return !error;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setHasSubmitted(true);

    if (!validatePasswords()) {
      return;
    }
    const form = new FormData(event.currentTarget);
    setRequestError("");
    try {
      await apiRequest("/api/auth/sign-up/email", {
        method: "POST",
        body: JSON.stringify({
          username: form.get("username"),
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      window.dispatchEvent(new Event("auth-changed"));
      navigate("/signin");
    } catch (requestErrorValue) {
      const errorMessages = {
        USERNAME_IS_ALREADY_TAKEN: "Ce pseudo est déjà utilisé.",
        USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Cette adresse mail est déjà utilisée.",
        USERNAME_REQUIRED: "Le pseudo est obligatoire.",
        INVALID_USERNAME: "Le pseudo doit contenir entre 3 et 30 caractères valides.",
        PASSWORD_TOO_SHORT: "Le mot de passe doit contenir au moins 8 caractères.",
        PASSWORD_TOO_LONG: "Le mot de passe ne doit pas dépasser 128 caractères.",
        INVALID_EMAIL: "L'adresse mail n'est pas valide.",
        RATE_LIMITED: "Trop de tentatives. Réessaie dans quelques instants.",
      };
      setRequestError(
        errorMessages[requestErrorValue.message]
          ?? "Vérifie les informations saisies puis réessaie.",
      );
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-kicker">Bienvenue</p>
        <h1>Inscription</h1>

        <label htmlFor="signup-username">Pseudo</label>
        <input
          id="signup-username"
          name="username"
          type="text"
          autoComplete="username"
          minLength={3}
          maxLength={30}
          required
        />

        <label htmlFor="signup-email">Mail</label>
        <input id="signup-email" name="email" type="email" autoComplete="email" required />

        <label htmlFor="signup-password">Mot de passe</label>
        <div className="password-input">
          <input
            id="signup-password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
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
            minLength={8}
            maxLength={128}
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
        {requestError && <p className="auth-error" role="alert">{requestError}</p>}

        <button type="submit">Créer mon compte</button>
        <p className="auth-switch">
          Déjà inscrit ? <Link to="/signin">Se connecter</Link>
        </p>
      </form>
    </section>
  );
}