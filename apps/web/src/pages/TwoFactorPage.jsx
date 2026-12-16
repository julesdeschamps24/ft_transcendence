import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { apiRequest } from "../lib/api.js";
import { nextFrom, withNext } from "../lib/next.js";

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
    <section className="box-border flex min-h-full items-center justify-center px-5 py-[72px] font-hand text-gray-500 max-[520px]:py-10">
      <form className="box-border flex w-full max-w-[440px] flex-col rounded-2xl border border-gray-200 bg-white px-10 py-9 shadow-[5px_6px_0_#e5e7eb] max-[520px]:px-6 max-[520px]:py-7" onSubmit={handleSubmit}>
        <p className="m-0 text-center text-2xl text-gray-400">Double authentification</p>
        <h1 className="m-0 mb-7 text-center text-5xl text-gray-600">Vérification</h1>

        {useBackupCode ? (
          <>
            <label className="mb-[5px] text-[23px] font-semibold" htmlFor="two-factor-code">Code de secours</label>
            <input
              className="mb-[17px] box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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
            <label className="mb-[5px] text-[23px] font-semibold" htmlFor="two-factor-code">Code à 6 chiffres</label>
            <input
              className="mb-[17px] box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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

        <button type="submit" disabled={pending} className="mt-2 cursor-pointer rounded-[10px] border-0 bg-blue-600 px-5 py-2.5 text-[25px] font-bold text-white shadow-[3px_4px_0_#bfdbfe] transition duration-300 hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">
          {pending ? "Vérification..." : "Valider"}
        </button>
        {error && (
          <p className="mt-3 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-left font-sans text-sm leading-[1.35] text-red-700" role="alert">
            {error}
          </p>
        )}

        <p className="mt-6 mb-0 text-center text-[21px]">
          {mustSignInAgain ? (
            <Link className="font-semibold text-blue-600" to={withNext("/signin", next)}>Revenir à la connexion</Link>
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
