import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { PageLoader } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Enquiries from './pages/Enquiries';
import Settings from './pages/Settings';
import Quotes from './pages/Quotes';
import QuoteEditor from './pages/QuoteEditor';
import QuoteView from './pages/QuoteView';

function Protected({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return <PageLoader label="Checking your session…" />;
  return admin ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  const { admin, loading } = useAuth();
  if (loading) return <PageLoader />;
  return admin ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="enquiries/:id" element={<Enquiries />} />
        <Route path="quotes" element={<Quotes />} />
        <Route path="quotes/new" element={<QuoteEditor />} />
        <Route path="quotes/:id" element={<QuoteEditor />} />
        <Route path="quotes/:id/view" element={<QuoteView />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
