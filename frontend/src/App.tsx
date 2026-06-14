import { Navigate, Route, Routes } from 'react-router-dom';
import { MonitorsProvider } from './contexts/MonitorContext.js';
import { AppLayout } from './layouts/AppLayout.js';
import { DashboardPage, MonitorDetailRoute } from './pages/DashboardPage.js';

export default function App() {
  return (
    <MonitorsProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/:id" element={<MonitorDetailRoute />} />
        </Route>
      </Routes>
    </MonitorsProvider>
  );
}
