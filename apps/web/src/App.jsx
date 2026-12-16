import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import Home from "./pages/Home.jsx";
import GalleryPage from "./pages/GalleryPage.jsx";
import BoardFilesPage from "./pages/BoardFilesPage.jsx";
import BoardPage from "./pages/BoardPage.jsx";
import ChallengePage from "./pages/ChallengePage.jsx";
import LeaderboardPage from "./pages/LeaderboardPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import TermsPage from "./pages/TermsPage.jsx";
import SignIn from "./pages/SignIn.jsx";
import SignUp from "./pages/SignUp.jsx";
import TwoFactorPage from "./pages/TwoFactorPage.jsx";
import Nav from "./components/Nav.jsx";
import Footer from "./components/Footer.jsx";
import DrawingPage from "./pages/DrawingPage";
import LobbyPage from "./pages/LobbyPage.jsx";
import ResultsPage from "./pages/ResultsPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import FriendsPage from "./pages/FriendsPage.jsx";
import MessagesPage from "./pages/MessagesPage.jsx";

// A new page opens at its top, not where the last one was scrolled to
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <Nav />
      <main className="flex-1">
        <Routes>
          <Route index element={<Home />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="boards/:boardId" element={<BoardPage />} />
          <Route path="boards/:id/files" element={<BoardFilesPage />} />
          <Route path="challenge" element={<ChallengePage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="signin" element={<SignIn />} />
          <Route path="signin/2fa" element={<TwoFactorPage />} />
          <Route path="signup" element={<SignUp />} />
          <Route path="drawings" element={<Navigate to="/gallery" replace />} />
          <Route path="lobby/:boardId" element={<LobbyPage />} />
          <Route path="draw/:boardId" element={<DrawingPage />} />
          <Route path="draw" element={<DrawingPage />} />
          <Route path="results/:boardId" element={<ResultsPage />} />
          <Route path="users/:username" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="friends" element={<FriendsPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="messages/:username" element={<MessagesPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
