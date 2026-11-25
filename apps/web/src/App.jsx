import { Navigate, Route, Routes } from "react-router";
import Home from "./pages/Home.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import PrivacyPage from "./pages/PrivacyPage.jsx";
import TermsPage from "./pages/TermsPage.jsx";
import SignIn from "./pages/SignIn.jsx";
import SignUp from "./pages/SignUp.jsx";
import Nav from "./components/Nav.jsx";
import Footer from "./components/Footer.jsx";
import DrawingPage from "./pages/DrawingPage";
import DrawPage from "./pages/DrawPage.jsx";
import LobbyPage from "./pages/LobbyPage.jsx";
import ResultsPage from "./pages/ResultsPage.jsx";

export default function App() {
  return (
    <div className="App">
      <Nav />
      <main>
        <Routes>
          <Route index element={<Home />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="terms" element={<TermsPage />} />
          <Route path="signin" element={<SignIn />} />
          <Route path="signup" element={<SignUp />} />
          <Route path="gallery" element={<DrawPage />} />
          <Route path="drawings" element={<Navigate to="/gallery" replace />} />
          <Route path="lobby/:boardId" element={<LobbyPage />} />
          <Route path="draw/:boardId" element={<DrawingPage />} />
          <Route path="draw" element={<DrawingPage />} />
          <Route path="results/:boardId" element={<ResultsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
