import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import LiveCamera from './pages/LiveCamera';
import Alerts from './pages/Alerts';
import StrangerDetail from './pages/StrangerDetail';
import PeopleList from './pages/PeopleList';
import RegisterPerson from './pages/RegisterPerson';

/**
 * Root application component defining Navbar, routes, and formal footer.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/live" replace />} />
          <Route path="/live" element={<LiveCamera />} />
          <Route path="/people" element={<PeopleList />} />
          <Route path="/register-person" element={<RegisterPerson />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/alerts/:id" element={<StrangerDetail />} />
          <Route path="*" element={<Navigate to="/live" replace />} />
        </Routes>
      </main>
      <footer className="app-footer">
        SentinelFace Security Console • Automated Biometric Surveillance &amp; Incident Audit System
      </footer>
    </BrowserRouter>
  );
}
