import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { apiRequest } from "../lib/api";
import closeEye from "../imgs/closeEye.png";
import openEye from "../imgs/openEye.png";
import "./SignIn.css";

export default function SignIn() {
  const navigate = useNavigate();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/api/auth/sign-in/email", {
        method: "POST",
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      window.dispatchEvent(new Event("auth-changed"));
      navigate("/");
    } catch (requestError) {
      setError(requestError.message === "INVALID_EMAIL_OR_PASSWORD"
        ? "Adresse mail ou mot de passe incorrect."
        : "Connexion impossible.");
    }
  };

  return (
    <section className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <p className="auth-kicker">Ravi de vous revoir</p>
        <h1>Connexion</h1>

        <label htmlFor="signin-email">Mail</label>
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
        {error && <p className="auth-error" role="alert">{error}</p>}
        <p className="auth-switch">
          Pas encore de compte ? <Link to="/signup">S&apos;inscrire</Link>
        </p>
      </form>
    </section>
  );
}