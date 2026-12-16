import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-6 px-5 py-10 text-center text-gray-600">
      <h1 className="m-0 font-sans text-[clamp(40px,7vw,72px)] font-bold">404 - Page introuvable</h1>
      <Link to="/" className="rounded-lg border border-gray-300 bg-gray-100 px-6 py-3 font-sans text-[26px] font-semibold text-gray-600 no-underline shadow-[3px_4px_0_#d1d5db] transition duration-300 hover:-translate-y-0.5 hover:bg-gray-500 hover:text-white">
        Retour à l'accueil
      </Link>
    </section>
  );
}
