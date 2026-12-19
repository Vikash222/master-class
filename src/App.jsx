import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import MobilePwaBar from './components/MobilePwaBar.jsx';
import LandingPage from './pages/LandingPage.jsx';
import JoinGatePage from './pages/JoinGatePage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';

export default function App() {
  return (
    <div className="min-h-screen bg-stone-50 text-zinc-900 flex flex-col pb-16 md:pb-0">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/join" element={<JoinGatePage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <MobilePwaBar />
    </div>
  );
}
