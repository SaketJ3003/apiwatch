import { Navigate, Route, Routes } from 'react-router';
import { RequireLogin } from './components/RequireLogin';
import { AuthPage } from './pages/AuthPage';
import { MonitorsPage } from './pages/MonitorsPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
      <Route element={<RequireLogin />}>
        <Route path="/monitors" element={<MonitorsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/monitors" replace />} />
    </Routes>
  );
}
