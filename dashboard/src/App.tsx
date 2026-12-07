import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { RoleGuard } from './components/RoleGuard';
import { AuthProvider } from './context/AuthContext';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { HazardsPage } from './pages/HazardsPage';
import { LiveMapPage } from './pages/LiveMapPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { OverviewPage } from './pages/OverviewPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RoleGuard>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/map" element={<LiveMapPage />} />
                <Route path="/hazards" element={<HazardsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/maintenance" element={<MaintenancePage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </RoleGuard>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
