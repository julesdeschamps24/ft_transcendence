import { Link, Outlet } from "react-router";

export default function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 px-4 py-3">
        <Link to="/" className="font-bold">
          ft_transcendence
        </Link>
      </header>

      <main className="flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 px-4 py-3 text-sm">
        <nav aria-label="Legal" className="flex gap-4">
          <Link to="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <Link to="/terms" className="hover:underline">
            Terms of Service
          </Link>
        </nav>
      </footer>
    </div>
  );
}
