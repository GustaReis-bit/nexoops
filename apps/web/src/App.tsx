import { Route, Routes } from 'react-router';
import { RequireRole, RequireSession } from './auth/guards.js';
import { Layout } from './components/Layout.js';
import { LoginPage } from './pages/LoginPage.js';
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
          <Route path="perfil" element={<ProfilePage />} />
          <Route element={<RequireRole role="ADMINISTRATOR" />}>
            <Route path="usuarios" element={<UsersPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
