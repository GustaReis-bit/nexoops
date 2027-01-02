import { Route, Routes } from 'react-router';
import { RequireRole, RequireSession } from './auth/guards.js';
import { Layout } from './components/Layout.js';
import { MONITOR_MANAGERS } from './components/roles.js';
import { LoginPage } from './pages/LoginPage.js';
import { MonitorFormPage } from './pages/MonitorFormPage.js';
import { MonitorPage } from './pages/MonitorPage.js';
import { MonitorsPage } from './pages/MonitorsPage.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { ProfilePage } from './pages/ProfilePage.js';
import { SetupPage } from './pages/SetupPage.js';
import { SystemPage } from './pages/SystemPage.js';
import { UsersPage } from './pages/UsersPage.js';

export function App() {
  return (
    <Routes>
      <Route path="entrar" element={<LoginPage />} />
      <Route path="primeiro-acesso" element={<SetupPage />} />
      <Route element={<RequireSession />}>
        <Route element={<Layout />}>
          <Route index element={<SystemPage />} />
          <Route path="monitores" element={<MonitorsPage />} />
          <Route path="monitores/:id" element={<MonitorPage />} />
          <Route element={<RequireRole roles={MONITOR_MANAGERS} />}>
            <Route path="monitores/novo" element={<MonitorFormPage />} />
            <Route path="monitores/:id/editar" element={<MonitorFormPage />} />
          </Route>
          <Route path="perfil" element={<ProfilePage />} />
          <Route element={<RequireRole roles={['ADMINISTRATOR']} />}>
            <Route path="usuarios" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
