import { useEffect, useState } from "react";
import QRCode from "react-qr-code";
import { apiRequest } from "../lib/api.js";

const ERROR_MESSAGES = {
  INVALID_PASSWORD: "Mot de passe incorrect.",
  INVALID_CODE: "Code incorrect, réessaie avec le code affiché maintenant.",
  ACCOUNT_TEMPORARILY_LOCKED: "Trop d'essais : réessaie dans 15 minutes.",
};

function messageFor(error) {
  if (error.status === 429 && !ERROR_MESSAGES[error.message]) {
    return "Trop d'essais : attends quelques secondes puis réessaie.";
  }
  return ERROR_MESSAGES[error.message] ?? "Action impossible pour le moment. Réessaie.";
}

const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 font-sans text-lg text-gray-700 focus:border-blue-600 focus:outline-2 focus:outline-blue-200";
const buttonClass =
  "cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-xl font-bold text-white shadow-[3px_4px_0_#bfdbfe] transition hover:-translate-y-0.5 hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60";
const secondaryClass =
  "cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-xl text-gray-600 hover:bg-gray-50";

// The "Double authentification" block of the settings page. Reads the
// session itself, so the page only has to render <TwoFactorSettings />.
// Steps: off -> password -> QR code and backup codes -> first code -> on.
// An account made with GitHub has no password: Better Auth only asks the code
// at a password sign-in, so for that account the block explains instead
// that the protection is GitHub's own two-factor authentication.
export default function TwoFactorSettings() {
  const [enabled, setEnabled] = useState(null);
  // Does the account have a password? null while loading
  const [hasPassword, setHasPassword] = useState(null);
  // "idle", "enable-password", "setup" or "disable-password"
  const [step, setStep] = useState("idle");
  const [setup, setSetup] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    function load() {
      Promise.all([apiRequest("/api/auth/get-session"), apiRequest("/api/auth/list-accounts")])
        .then(([session, accounts]) => {
          if (!active) return;
          setEnabled(Boolean(session?.user?.twoFactorEnabled));
          setHasPassword(accounts.some((account) => account.providerId === "credential"));
        })
        .catch(() => {
          if (active) setError("Impossible de lire l'état de la double authentification.");
        });
    }
    load();
    window.addEventListener("auth-changed", load);
    return () => {
      active = false;
      window.removeEventListener("auth-changed", load);
    };
  }, []);

  // Runs one API step: shows its error, keeps the form as it was
  async function run(action) {
    setError("");
    setPending(true);
    try {
      await action();
    } catch (requestError) {
      setError(messageFor(requestError));
    } finally {
      setPending(false);
    }
  }

  function startEnable(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    run(async () => {
      const result = await apiRequest("/api/auth/two-factor/enable", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setSetup(result);
      setStep("setup");
    });
  }

  function confirmCode(event) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    run(async () => {
      await apiRequest("/api/auth/two-factor/verify-totp", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
      setSetup(null);
      setStep("idle");
      setEnabled(true);
      window.dispatchEvent(new Event("auth-changed"));
    });
  }

  function disable(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    run(async () => {
      await apiRequest("/api/auth/two-factor/disable", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      setStep("idle");
      setEnabled(false);
      window.dispatchEvent(new Event("auth-changed"));
    });
  }

  function cancel() {
    setStep("idle");
    setSetup(null);
    setError("");
  }

  const passwordForm = (onSubmit, label) => (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <label htmlFor="two-factor-password" className="text-xl font-semibold">
        Ton mot de passe
      </label>
      <input
        id="two-factor-password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        className={inputClass}
      />
      <div className="mt-2 flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          {label}
        </button>
        <button type="button" onClick={cancel} className={secondaryClass}>
          Annuler
        </button>
      </div>
    </form>
  );

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-6 text-gray-600 shadow-[5px_6px_0_#e5e7eb]">
      <h2 className="m-0 text-3xl text-gray-700">Double authentification</h2>

      {(enabled === null || hasPassword === null) && !error && <p className="m-0 text-xl">Chargement...</p>}

      {hasPassword === false && (
        <p className="m-0 text-xl">
          Tu te connectes avec GitHub : ton compte n'a pas de mot de passe sur ce site, et c'est GitHub qui
          vérifie que c'est bien toi. Pour ajouter un code à 6 chiffres, active la double authentification
          sur GitHub (Settings, puis Password and authentication) : elle protégera aussi ta connexion ici.
        </p>
      )}

      {hasPassword && enabled === false && step === "idle" && (
        <>
          <p className="m-0 text-xl">
            Protège ton compte avec un code à 6 chiffres, donné par une application comme Google
            Authenticator ou Aegis, en plus du mot de passe.
          </p>
          <button type="button" onClick={() => setStep("enable-password")} className={`${buttonClass} self-start`}>
            Activer la double authentification
          </button>
        </>
      )}

      {step === "enable-password" && passwordForm(startEnable, "Continuer")}

      {step === "setup" && setup && (
        <>
          <p className="m-0 text-xl">1. Scanne ce QR code avec ton application.</p>
          {/* White background whatever the theme: apps cannot read it otherwise */}
          <div className="self-center rounded-lg bg-white p-3">
            <QRCode value={setup.totpURI} size={180} />
          </div>
          <p className="m-0 text-xl">
            2. Note tes codes de secours : chacun permet une connexion si tu perds ton téléphone.
          </p>
          <ul className="m-0 grid list-none grid-cols-2 gap-2 rounded-lg bg-gray-50 p-3 font-mono text-base text-gray-700 sm:grid-cols-3">
            {setup.backupCodes.map((code) => (
              <li key={code}>{code}</li>
            ))}
          </ul>
          <form onSubmit={confirmCode} className="flex flex-col gap-2">
            <label htmlFor="two-factor-setup-code" className="text-xl font-semibold">
              3. Code à 6 chiffres affiché par l'application
            </label>
            <input
              id="two-factor-setup-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              title="6 chiffres"
              maxLength={6}
              required
              className={inputClass}
            />
            <div className="mt-2 flex flex-wrap gap-3">
              <button type="submit" disabled={pending} className={buttonClass}>
                Confirmer
              </button>
              <button type="button" onClick={cancel} className={secondaryClass}>
                Annuler
              </button>
            </div>
          </form>
        </>
      )}

      {enabled === true && step === "idle" && (
        <>
          <p className="m-0 text-xl font-semibold text-green-700">Double authentification activée.</p>
          <button type="button" onClick={() => setStep("disable-password")} className={`${secondaryClass} self-start`}>
            Désactiver
          </button>
        </>
      )}

      {step === "disable-password" && passwordForm(disable, "Désactiver")}

      {error && (
        <p className="m-0 text-lg text-red-600" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
