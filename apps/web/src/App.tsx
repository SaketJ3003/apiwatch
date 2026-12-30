import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { RequireLogin } from './components/RequireLogin';
import { AlertsPage } from './pages/AlertsPage';
import { AuthPage } from './pages/AuthPage';
import { IncidentDetailsPage } from './pages/IncidentDetailsPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { LandingPage } from './pages/LandingPage';
import { MonitorDetailsPage } from './pages/MonitorDetailsPage';
import { AddMonitorPage, EditMonitorPage } from './pages/MonitorFormPage';
import { MonitorsPage } from './pages/MonitorsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PublicStatusPage } from './pages/PublicStatusPage';
import { StatusPageSettings } from './pages/StatusPageSettings';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/status/:slug" element={<PublicStatusPage />} />
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
      <Route element={<RequireLogin />}>
        <Route element={<Layout />}>
          <Route path="/monitors" element={<MonitorsPage />} />
          <Route path="/monitors/new" element={<AddMonitorPage />} />
          <Route path="/monitors/:id" element={<MonitorDetailsPage />} />
          <Route path="/monitors/:id/edit" element={<EditMonitorPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/status-page" element={<StatusPageSettings />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
