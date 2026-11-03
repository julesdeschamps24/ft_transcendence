import { Link } from "react-router";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  return (
    <section className="not-found-page">
      <h1>404 - Page Not Found</h1>
      <Link to="/" className="not-found-page__home-link">
        Back to home
      </Link>
    </section>
  );
}
