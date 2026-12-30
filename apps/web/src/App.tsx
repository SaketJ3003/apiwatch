import { Navigate, Route, Routes } from 'react-router';
import { RequireLogin } from './components/RequireLogin';
import { AuthPage } from './pages/AuthPage';
import { AddMonitorPage, EditMonitorPage } from './pages/MonitorFormPage';
import { MonitorsPage } from './pages/MonitorsPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
      <Route element={<RequireLogin />}>
        <Route path="/monitors" element={<MonitorsPage />} />
        <Route path="/monitors/new" element={<AddMonitorPage />} />
        <Route path="/monitors/:id/edit" element={<EditMonitorPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/monitors" replace />} />
    </Routes>
  );
}
