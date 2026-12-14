import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import GitHubButton from "../components/GitHubButton.jsx";
import { apiRequest } from "../lib/api";
import { nextFrom, withNext } from "../lib/next.js";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";
import "./SignUp.css";

export default function SignUp() {
  const navigate = useNavigate();
  // The page to come back to once signed up (/signup?next=...)
  const next = nextFrom(useSearchParams()[0]);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmationVisible, setIsConfirmationVisible] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [usernameError, setUsernameError] = useState("");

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
    setUsernameError("");
    setRequestError("");

    if (!validatePasswords()) {
      return;
    }
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username") ?? "").trim();
    if (!/^[A-Za-z0-9_.]{3,30}$/.test(username)) {
      setUsernameError("Choisis un pseudo de 3 à 30 caractères : lettres, chiffres, _ ou .");
      document.getElementById("signup-username")?.focus();
      return;
    }
    try {
      await apiRequest("/api/auth/sign-up/email", {
        method: "POST",
        body: JSON.stringify({
          username,
          email: String(form.get("email") ?? "").trim(),
          password: form.get("password"),
        }),
      });
      // Signed in by the sign-up itself: straight to the site
      window.dispatchEvent(new Event("auth-changed"));
      navigate(next);
    } catch (requestErrorValue) {
      if (requestErrorValue.status === 429) {
        setRequestError("Trop de tentatives d'inscription. Patiente quelques instants puis réessaie.");
        return;
      }
      const errorMessages = {
        USERNAME_IS_ALREADY_TAKEN: "Ce pseudo est déjà pris. Choisis-en un autre.",
        USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cette adresse mail. Connecte-toi ou utilise une autre adresse.",
        USER_ALREADY_EXISTS: "Un compte existe déjà avec cette adresse mail.",
        USERNAME_REQUIRED: "Saisis un pseudo pour créer ton compte.",
        INVALID_USERNAME: "Le pseudo doit contenir entre 3 et 30 caractères : lettres, chiffres, _ ou .",
        PASSWORD_TOO_SHORT: "Ton mot de passe est trop court : utilise au moins 8 caractères.",
        PASSWORD_TOO_LONG: "Ton mot de passe est trop long : limite-le à 128 caractères.",
        INVALID_EMAIL: "Cette adresse mail semble incorrecte. Vérifie qu'elle contient bien un nom, @, puis un domaine.",
        RATE_LIMITED: "Trop de tentatives d'inscription. Patiente quelques instants puis réessaie.",
        TOO_MANY_REQUESTS: "Trop de tentatives d'inscription. Patiente quelques instants puis réessaie.",
        DB_UNAVAILABLE: "Le service est temporairement indisponible. Réessaie dans quelques instants.",
        INTERNAL_ERROR: "Une erreur serveur empêche la création du compte. Réessaie dans quelques instants.",
      };
      setRequestError(
        errorMessages[requestErrorValue.message]
          ?? "Impossible de créer ton compte pour le moment. Vérifie ton pseudo, ton adresse mail et ta connexion, puis réessaie.",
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
          pattern="[A-Za-z0-9_.]{3,30}"
          aria-invalid={Boolean(usernameError)}
          aria-describedby={usernameError ? "signup-username-error" : undefined}
          required
        />
        {usernameError && (
          <p id="signup-username-error" className="field-error" role="alert">
            {usernameError}
          </p>
        )}

        <label htmlFor="signup-email">E-mail</label>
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
        <GitHubButton next={next} />
        <p className="auth-switch">
          Déjà inscrit ? <Link to={withNext("/signin", next)}>Se connecter</Link>
        </p>
      </form>
    </section>
  );
}