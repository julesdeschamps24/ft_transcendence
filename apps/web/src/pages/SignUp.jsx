import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import GitHubButton from "../components/GitHubButton.jsx";
import { apiRequest } from "../lib/api";
import { nextFrom, withNext } from "../lib/next.js";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";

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
    <section className="box-border flex min-h-full items-center justify-center px-5 py-[72px] font-hand text-gray-500 max-[520px]:py-10">
      <form className="box-border flex w-full max-w-[440px] flex-col rounded-2xl border border-gray-200 bg-white px-10 py-9 shadow-[5px_6px_0_#e5e7eb] max-[520px]:px-6 max-[520px]:py-7" onSubmit={handleSubmit}>
        <p className="m-0 text-center text-2xl text-gray-400">Bienvenue</p>
        <h1 className="m-0 mb-7 text-center text-5xl text-gray-600">Inscription</h1>

        <label className="mb-[5px] text-[23px] font-semibold" htmlFor="signup-username">Pseudo</label>
        <input
          className="mb-[17px] box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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
          <p id="signup-username-error" className="-mt-3 mb-3.5 font-sans text-[13px] leading-[1.35] text-red-700" role="alert">
            {usernameError}
          </p>
        )}

        <label className="mb-[5px] text-[23px] font-semibold" htmlFor="signup-email">E-mail</label>
        <input className="mb-[17px] box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200" id="signup-email" name="email" type="email" autoComplete="email" required />

        <label className="mb-[5px] text-[23px] font-semibold" htmlFor="signup-password">Mot de passe</label>
        <div className="relative mb-[17px]">
          <input
            className="mb-0 box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] pr-11 font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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
            className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center border-0 bg-transparent p-[3px]"
            type="button"
            aria-label={isPasswordVisible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
          >
            <img className="h-[22px] w-[22px] object-contain" src={isPasswordVisible ? closeEye : openEye} alt="" />
          </button>
        </div>

        <label className="mb-[5px] text-[23px] font-semibold" htmlFor="signup-confirm-password">Confirmation du mot de passe</label>
        <div className={`relative ${hasSubmitted && passwordError ? "mb-1" : "mb-[17px]"}`}>
          <input
            className="mb-0 box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] pr-11 font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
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
            className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center border-0 bg-transparent p-[3px]"
            type="button"
            aria-label={
              isConfirmationVisible
                ? "Masquer la confirmation du mot de passe"
                : "Afficher la confirmation du mot de passe"
            }
            onClick={() => setIsConfirmationVisible((visible) => !visible)}
          >
            <img className="h-[22px] w-[22px] object-contain" src={isConfirmationVisible ? closeEye : openEye} alt="" />
          </button>
        </div>
        {hasSubmitted && passwordError && (
          <p id="signup-password-error" className="mt-0 mb-[17px] font-sans text-xs leading-[1.2] text-red-600" role="alert">
            {passwordError}
          </p>
        )}
        {requestError && <p className="mt-3 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-left font-sans text-sm leading-[1.35] text-red-700" role="alert">{requestError}</p>}

        <button className="mt-2 cursor-pointer rounded-[10px] border-0 bg-blue-600 px-5 py-2.5 text-[25px] font-bold text-white shadow-[3px_4px_0_#bfdbfe] transition duration-300 hover:-translate-y-0.5 hover:bg-blue-700" type="submit">Créer mon compte</button>
        <GitHubButton next={next} />
        <p className="mt-6 mb-0 text-center text-[21px]">
          Déjà inscrit ? <Link className="font-semibold text-blue-600" to={withNext("/signin", next)}>Se connecter</Link>
        </p>
      </form>
    </section>
  );
}