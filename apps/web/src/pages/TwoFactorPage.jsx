import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { apiRequest } from "../lib/api.js";
import { nextFrom, withNext } from "../lib/next.js";
import "./SignIn.css";

const ERROR_MESSAGES = {
  INVALID_CODE: "Code incorrect. Tape le code affiché maintenant dans ton application.",
  INVALID_BACKUP_CODE: "Code de secours incorrect, ou déjà utilisé.",
  ACCOUNT_TEMPORARILY_LOCKED: "Trop d'essais : réessaie dans 15 minutes.",
};

// Errors after which the password must be typed again: the server has
// dropped the pending sign-in
const SIGN_IN_AGAIN = {
  INVALID_TWO_FACTOR_COOKIE: "La vérification a expiré.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Trop de codes incorrects.",
};

// Second step of a sign-in when the account has 2FA. The password was
// right: the server keeps the pending sign-in in a short-lived cookie and
// opens the session only once this code is valid.
export default function TwoFactorPage() {
  const navigate = useNavigate();
  // The page the sign-in started from (/signin/2fa?next=...)
  const next = nextFrom(useSearchParams()[0]);
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [error, setError] = useState("");
  const [mustSignInAgain, setMustSignInAgain] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const code = String(form.get("code") ?? "").trim();
    setPending(true);
    try {
      await apiRequest(
        useBackupCode ? "/api/auth/two-factor/verify-backup-code" : "/api/auth/two-factor/verify-totp",
        {
          method: "POST",
          body: JSON.stringify({ code, trustDevice: form.get("trustDevice") === "on" }),
        },
      );
      window.dispatchEvent(new Event("auth-changed"));
      navigate(next);
    } catch (requestError) {
      if (SIGN_IN_AGAIN[requestError.message]) {
        setMustSignInAgain(true);
        setError(`${SIGN_IN_AGAIN[requestError.message]} Reconnecte-toi avec ton mot de passe.`);
      } else if (requestError.status === 429) {
        setError("Trop d'essais : attends quelques secondes puis réessaie.");
      } else {
        setError(ERROR_MESSAGES[requestError.message] ?? "Vérification impossible pour le moment. Réessaie.");
      }
      setPending(false);
    }
  }

  function switchMode() {
    setUseBackupCode((backup) => !backup);
    setError("");
  }

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-kicker">Double authentification</p>
        <h1>Vérification</h1>

        {useBackupCode ? (
          <>
            <label htmlFor="two-factor-code">Code de secours</label>
            <input
              key="backup"
              id="two-factor-code"
              name="code"
              type="text"
              autoComplete="off"
              spellCheck="false"
              maxLength={32}
              required
              autoFocus
            />
          </>
        ) : (
          <>
            <label htmlFor="two-factor-code">Code à 6 chiffres</label>
            <input
              key="totp"
              id="two-factor-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              title="6 chiffres"
              maxLength={6}
              required
              autoFocus
            />
          </>
        )}

        <label className="mb-4! flex! items-center gap-2 text-xl! font-normal!">
          <input type="checkbox" name="trustDevice" className="m-0! h-5! w-5! p-0! accent-blue-600" />
          Faire confiance à cet appareil pendant 30 jours
        </label>

        <button type="submit" disabled={pending} className="disabled:cursor-wait disabled:opacity-60">
          {pending ? "Vérification..." : "Valider"}
        </button>
        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        <p className="auth-switch">
          {mustSignInAgain ? (
            <Link to={withNext("/signin", next)}>Revenir à la connexion</Link>
          ) : (
            <button
              type="button"
              onClick={switchMode}
              className="m-0! bg-transparent! p-0! text-[21px]! font-semibold text-blue-600! shadow-none! underline hover:translate-y-0!"
            >
              {useBackupCode ? "Utiliser le code de l'application" : "Utiliser un code de secours"}
            </button>
          )}
        </p>
      </form>
    </section>
  );
}
