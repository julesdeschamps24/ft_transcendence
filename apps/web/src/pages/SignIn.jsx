import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import GitHubButton from "../components/GitHubButton.jsx";
import { apiRequest } from "../lib/api";
import { nextFrom, withNext } from "../lib/next.js";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";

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
    <section className="box-border flex min-h-full items-center justify-center px-5 py-[72px] font-hand text-gray-500 max-[520px]:py-10">
      <form className="box-border flex w-full max-w-[440px] flex-col rounded-2xl border border-gray-200 bg-white px-10 py-9 shadow-[5px_6px_0_#e5e7eb] max-[520px]:px-6 max-[520px]:py-7" onSubmit={handleSubmit}>
        <p className="m-0 text-center text-2xl text-gray-400">Content de te revoir</p>
        <h1 className="m-0 mb-7 text-center text-5xl text-gray-600">Connexion</h1>

        <label className="mb-[5px] text-[23px] font-semibold" htmlFor="signin-email">E-mail</label>
        <input className="mb-[17px] box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200" id="signin-email" name="email" type="email" autoComplete="email" required />

        <label className="mb-[5px] text-[23px] font-semibold" htmlFor="signin-password">Mot de passe</label>
        <div className="relative mb-[17px]">
          <input
            className="mb-0 box-border w-full rounded-lg border border-gray-300 px-3 py-[9px] pr-11 font-sans text-xl text-gray-600 focus:border-blue-600 focus:outline-2 focus:outline-blue-200"
            id="signin-password"
            name="password"
            type={isPasswordVisible ? "text" : "password"}
            autoComplete="current-password"
            required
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

        <button className="mt-2 cursor-pointer rounded-[10px] border-0 bg-blue-600 px-5 py-2.5 text-[25px] font-bold text-white shadow-[3px_4px_0_#bfdbfe] transition duration-300 hover:-translate-y-0.5 hover:bg-blue-700" type="submit">Se connecter</button>
        {(error || oauthError) && <p className="mt-3 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-left font-sans text-sm leading-[1.35] text-red-700" role="alert">{error || oauthError}</p>}
        <GitHubButton next={next} />
        <p className="mt-6 mb-0 text-center text-[21px]">
          Pas encore de compte ? <Link className="font-semibold text-blue-600" to={withNext("/signup", next)}>S&apos;inscrire</Link>
        </p>
      </form>
    </section>
  );
}