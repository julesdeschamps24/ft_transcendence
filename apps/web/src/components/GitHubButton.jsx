import { useState } from "react";
import { apiRequest } from "../lib/api.js";

// The GitHub logo, drawn here: no image loaded from another site
function GitHubLogo() {
  return (
    <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true" fill="currentColor">
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
  );
}

// "Continue with GitHub", under the sign-in and sign-up forms. The API
// answers with GitHub's authorization page; GitHub then sends the browser
// back to the home page, signed in, or to /signin?error=... on failure.
// OAuth redirect: the button keeps its own neutral styling inside auth forms.
export default function GitHubButton() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function signInWithGitHub() {
    setError("");
    setPending(true);
    try {
      const { url } = await apiRequest("/api/auth/sign-in/social", {
        method: "POST",
        body: JSON.stringify({
          provider: "github",
          callbackURL: "/",
          errorCallbackURL: "/signin?error=oauth",
        }),
      });
      window.location.href = url;
    } catch {
      setError("La connexion avec GitHub est indisponible pour le moment.");
      setPending(false);
    }
  }

  return (
    <div className="mt-5 flex flex-col">
      <div className="mb-1 flex items-center gap-3 text-xl text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        ou
        <span className="h-px flex-1 bg-gray-200" />
      </div>
      <button
        type="button"
        onClick={signInWithGitHub}
        disabled={pending}
        className="mt-2 flex cursor-pointer items-center justify-center gap-3 rounded-[10px] border-0 bg-gray-900 px-5 py-2.5 font-hand text-[25px] font-bold text-white shadow-[3px_4px_0_#d1d5db] transition duration-300 hover:-translate-y-0.5 hover:bg-gray-700 disabled:cursor-wait disabled:opacity-60"
      >
        <GitHubLogo />
        {pending ? "Redirection..." : "Continuer avec GitHub"}
      </button>
      {error && (
        <p className="mt-3 mb-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-left font-sans text-sm leading-[1.35] text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
