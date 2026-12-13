import { useEffect, useState } from "react";
import { Link } from "react-router";
import Avatar from "../components/Avatar.jsx";
import TwoFactorSettings from "../components/TwoFactorSettings.jsx";
import FilePicker from "../components/upload/FilePicker.jsx";
import UploadProgress from "../components/upload/UploadProgress.jsx";
import { apiRequest, uploadForm } from "../lib/api.js";

const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp"];
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const BIO_MAX_LENGTH = 160;
const USERNAME_RULE = "3 à 30 caractères : lettres, chiffres, _ et .";

// The API's error codes for the profile form (Better Auth answers { code })
const PROFILE_ERRORS = {
  USERNAME_IS_ALREADY_TAKEN: "Ce pseudo est déjà pris.",
  USERNAME_TOO_SHORT: USERNAME_RULE,
  USERNAME_TOO_LONG: USERNAME_RULE,
  INVALID_USERNAME: USERNAME_RULE,
  BIO_TOO_LONG: `${BIO_MAX_LENGTH} caractères au plus.`,
};

const card = "rounded-2xl bg-white p-6 text-gray-700 shadow-[4px_4px_0_#bfdbfe]";
const title = "m-0 mb-4 font-hand text-3xl text-gray-700";
const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-base text-gray-700 focus:border-blue-600 focus:outline-2 focus:outline-blue-200 aria-[invalid=true]:border-red-500";
const primaryButton =
  "cursor-pointer rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60";
const secondaryButton =
  "cursor-pointer rounded-xl border border-gray-300 bg-white px-4 py-2 font-semibold text-gray-700 hover:bg-gray-100 disabled:cursor-wait disabled:opacity-60";

// /settings: change my username, bio, avatar and two-factor authentication
export default function SettingsPage() {
  // undefined while loading, null when signed out
  const [user, setUser] = useState(undefined);
  // The profile form's fields, filled once from the first session read
  const [form, setForm] = useState(null);

  useEffect(() => {
    let active = true;
    // Read again on auth-changed: a new avatar or username shows at once
    const load = () => {
      apiRequest("/api/auth/get-session")
        .then((session) => {
          if (!active) return;
          const next = session?.user ?? null;
          setUser(next);
          // Only the first time: a reload must not erase what is being typed
          setForm(
            (current) =>
              current ??
              (next && { username: next.displayUsername ?? next.username, bio: next.bio ?? "" }),
          );
        })
        .catch(() => {
          if (active) setUser(null);
        });
    };
    load();
    window.addEventListener("auth-changed", load);
    return () => {
      active = false;
      window.removeEventListener("auth-changed", load);
    };
  }, []);

  if (user === undefined) {
    return <div className="mx-auto max-w-3xl px-4 py-8 text-center text-gray-400" aria-busy="true">Chargement...</div>;
  }

  if (user === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <section className={`${card} text-center`}>
          <p className="m-0 mb-4 text-lg">Connecte-toi pour modifier ton profil.</p>
          <Link to="/signin" className="font-semibold text-blue-600 hover:underline">Se connecter</Link>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      {/* Same title as the other pages: the section, then what it holds */}
      <header className="text-center">
        <p className="m-0 font-hand text-[28px] text-gray-400">Paramètres</p>
        <h1 className="m-0 font-hand text-[clamp(36px,6vw,56px)] text-gray-600">Ton compte</h1>
      </header>
      <ProfileForm user={user} form={form} setForm={setForm} />
      <AvatarForm user={user} />
      {/* TwoFactorSettings (Jules) is a card of its own: only a title here */}
      <section className="flex flex-col gap-3" aria-labelledby="security-title">
        <h2 id="security-title" className="m-0 font-hand text-4xl text-gray-600">Sécurité</h2>
        <TwoFactorSettings />
      </section>
    </div>
  );
}

// Username and bio. The browser checks the fields first (required,
// minLength, maxLength, pattern), the server checks them again.
function ProfileForm({ user, form, setForm }) {
  const [usernameError, setUsernameError] = useState("");
  const [status, setStatus] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  const change = (field) => (event) => {
    setForm({ ...form, [field]: event.target.value });
    if (field === "username") setUsernameError("");
    setStatus({ type: "", text: "" });
  };

  async function handleSubmit(event) {
    event.preventDefault();
    // noValidate on the form: we show our own message instead of the
    // browser's bubble, but still use the field's rules
    const input = event.currentTarget.elements.username;
    if (!input.validity.valid) {
      setUsernameError(USERNAME_RULE);
      input.focus();
      return;
    }
    // Only what changed: sending the same username would be refused as taken
    const body = {};
    const username = form.username.trim();
    if (username !== (user.displayUsername ?? user.username)) body.username = username;
    if (form.bio.trim() !== (user.bio ?? "")) body.bio = form.bio;
    if (Object.keys(body).length === 0) {
      setStatus({ type: "info", text: "Rien à enregistrer : aucun changement." });
      return;
    }
    setSaving(true);
    try {
      await apiRequest("/api/auth/update-user", { method: "POST", body: JSON.stringify(body) });
      setStatus({ type: "success", text: "Profil enregistré." });
      // The nav (and this page) read the session again
      window.dispatchEvent(new Event("auth-changed"));
    } catch (err) {
      const text = PROFILE_ERRORS[err.message] ?? "Enregistrement impossible, réessaie.";
      if (err.message.startsWith("USERNAME") || err.message === "INVALID_USERNAME") {
        setUsernameError(text);
      } else {
        setStatus({ type: "error", text });
      }
    } finally {
      setSaving(false);
    }
  }

  if (!form) return null;

  return (
    <section className={card} aria-labelledby="profile-title">
      <h2 id="profile-title" className={title}>Profil</h2>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="settings-username" className="font-semibold">Pseudo</label>
          <input
            id="settings-username"
            name="username"
            type="text"
            value={form.username}
            onChange={change("username")}
            required
            minLength={3}
            maxLength={30}
            pattern="[A-Za-z0-9_.]+"
            autoComplete="username"
            aria-invalid={Boolean(usernameError)}
            aria-describedby="settings-username-hint"
            className={inputClass}
          />
          <p
            id="settings-username-hint"
            className={`m-0 text-sm ${usernameError ? "text-red-600" : "text-gray-500"}`}
            role={usernameError ? "alert" : undefined}
          >
            {usernameError || USERNAME_RULE}
          </p>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="settings-bio" className="font-semibold">Bio</label>
          <textarea
            id="settings-bio"
            name="bio"
            rows={3}
            value={form.bio}
            onChange={change("bio")}
            maxLength={BIO_MAX_LENGTH}
            aria-describedby="settings-bio-count"
            className={`${inputClass} resize-y`}
          />
          <p id="settings-bio-count" className="m-0 self-end text-sm text-gray-500">
            {form.bio.length} / {BIO_MAX_LENGTH}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? "Enregistrement..." : "Enregistrer"}
          </button>
          <Link
            to={`/users/${encodeURIComponent(user.username)}`}
            className="font-semibold text-blue-600 hover:underline"
          >
            Voir mon profil
          </Link>
        </div>
        {status.text && (
          <p
            role={status.type === "error" ? "alert" : "status"}
            className={`m-0 ${status.type === "error" ? "text-red-600" : status.type === "success" ? "text-green-700" : "text-gray-500"}`}
          >
            {status.text}
          </p>
        )}
      </form>
    </section>
  );
}

// Sends a new avatar (checked by FilePicker before, by the server after),
// or removes it: the default avatar with the initial comes back
function AvatarForm({ user }) {
  const [file, setFile] = useState(null);
  // null when nothing is being sent, otherwise from 0 to 1
  const [progress, setProgress] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    if (!file) {
      setStatus({ type: "error", text: "Choisis d'abord une image." });
      return;
    }
    const form = new FormData();
    form.append("avatar", file);
    setStatus({ type: "", text: "" });
    setProgress(0);
    try {
      // uploadForm resolves on every answer, 4xx included: check the status
      const res = await uploadForm("/api/me/avatar", form, setProgress);
      if (res.status === 200) {
        setFile(null);
        setStatus({ type: "success", text: "Avatar mis à jour." });
        window.dispatchEvent(new Event("auth-changed"));
      } else if (res.status === 413) {
        setStatus({ type: "error", text: "Image trop lourde : 2 Mo au plus." });
      } else if (res.status === 415) {
        setStatus({ type: "error", text: "Format refusé : PNG, JPEG ou WebP." });
      } else {
        setStatus({ type: "error", text: "Envoi impossible, réessaie." });
      }
    } catch {
      setStatus({ type: "error", text: "Le serveur est injoignable." });
    } finally {
      setProgress(null);
    }
  }

  async function removeAvatar() {
    setRemoving(true);
    setStatus({ type: "", text: "" });
    try {
      await apiRequest("/api/me/avatar", { method: "DELETE" });
      setStatus({ type: "success", text: "Avatar retiré." });
      window.dispatchEvent(new Event("auth-changed"));
    } catch {
      setStatus({ type: "error", text: "Impossible de retirer l'avatar, réessaie." });
    } finally {
      setRemoving(false);
    }
  }

  const sending = progress !== null;

  return (
    <section className={card} aria-labelledby="avatar-title">
      <h2 id="avatar-title" className={title}>Avatar</h2>
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <Avatar user={user} size={96} />
        <form onSubmit={handleSubmit} className="flex min-w-0 flex-1 flex-col gap-3">
          <FilePicker
            id="avatar-file"
            label="Nouvel avatar"
            types={AVATAR_TYPES}
            maxBytes={AVATAR_MAX_BYTES}
            file={file}
            onChange={setFile}
          />
          {sending && <UploadProgress value={progress} />}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={sending || removing} className={primaryButton}>
              {sending ? "Envoi..." : "Envoyer"}
            </button>
            {user.image && (
              <button type="button" onClick={removeAvatar} disabled={sending || removing} className={secondaryButton}>
                Retirer mon avatar
              </button>
            )}
          </div>
          {status.text && (
            <p
              role={status.type === "error" ? "alert" : "status"}
              className={`m-0 ${status.type === "error" ? "text-red-600" : "text-green-700"}`}
            >
              {status.text}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
