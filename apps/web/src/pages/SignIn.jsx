import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import GitHubButton from "../components/GitHubButton.jsx";
import { apiRequest } from "../lib/api";
import { nextFrom, withNext } from "../lib/next.js";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";
import "./SignIn.css";

export default function SignIn() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The page to come back to once signed in (/signin?next=...)
  const next = nextFrom(params);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  // Back from GitHub after a failed sign-in: /signin?error=oauth, plus
  // Better Auth's own code as a second error value
  const oauthErrors = params.getAll("error");
  const oauthError = oauthErrors.includes("account_not_linked")
    ? "Un compte existe déjà avec l'adresse mail de ce compte GitHub : connecte-toi avec ton mot de passe."
    : oauthErrors.length > 0
      ? "La connexion avec GitHub a échoué. Réessaie ou utilise ton adresse mail."
      : "";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiRequest("/api/auth/sign-in/email", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      // The account has 2FA: no session yet, the code page finishes the sign-in
      if (result?.twoFactorRedirect) {
        navigate(withNext("/signin/2fa", next));
        return;
      }
      window.dispatchEvent(new Event("auth-changed"));
      navigate(next);
    } catch (requestError) {
      if (requestError.status === 429) {
        setError("Trop de tentatives de connexion. Patiente quelques instants puis réessaie.");
        return;
      }
      const errorMessages = {
        INVALID_EMAIL_OR_PASSWORD: "Adresse mail ou mot de passe incorrect. Vérifie les deux informations puis réessaie.",
        INVALID_EMAIL: "Cette adresse mail semble incorrecte. Vérifie qu'elle contient bien un nom, @, puis un domaine.",
        RATE_LIMITED: "Trop de tentatives de connexion. Patiente quelques instants puis réessaie.",
        TOO_MANY_REQUESTS: "Trop de tentatives de connexion. Patiente quelques instants puis réessaie.",
        DB_UNAVAILABLE: "Le service est temporairement indisponible. Réessaie dans quelques instants.",
        INTERNAL_ERROR: "Une erreur serveur empêche la connexion. Réessaie dans quelques instants.",
        REQUEST_FAILED: "Impossible de joindre le service. Vérifie ta connexion internet puis réessaie.",
      };
      setError(errorMessages[requestError.message]
        ?? "Connexion impossible pour le moment. Vérifie tes informations puis réessaie.");
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-kicker">Content de te revoir</p>
        <h1>Connexion</h1>

        <label htmlFor="signin-email">E-mail</label>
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
        {(error || oauthError) && <p className="auth-error" role="alert">{error || oauthError}</p>}
        <GitHubButton next={next} />
        <p className="auth-switch">
          Pas encore de compte ? <Link to={withNext("/signup", next)}>S&apos;inscrire</Link>
        </p>
      </form>
    </section>
  );
}