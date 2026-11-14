import { Route, Routes } from "react-router";
import Home from "./pages/Home.jsx";
import GalleryPage from "./pages/GalleryPage.jsx";
import BoardFilesPage from "./pages/BoardFilesPage.jsx";
import ChallengePage from "./pages/ChallengePage.jsx";
import LeaderboardPage from "./pages/LeaderboardPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import TermsPage from "./pages/TermsPage.jsx";
import SignIn from "./pages/SignIn.jsx";
import SignUp from "./pages/SignUp.jsx";
import Nav from "./components/Nav.jsx";
import Footer from "./components/Footer.jsx";
import DrawingPage from "./pages/DrawingPage";
import DrawPage from "./pages/DrawPage.jsx";

export default function App() {
  return (
    <div className="App">
      <Nav />
      <main>
        <Routes>
          <Route index element={<Home />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="boards/:id/files" element={<BoardFilesPage />} />
          <Route path="challenge" element={<ChallengePage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="signin" element={<SignIn />} />
          <Route path="signup" element={<SignUp />} />
          <Route path="drawings" element={<DrawingPage />} />
          <Route path="draw" element={<DrawPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
