import { Route, Routes } from 'react-router';
import { Layout } from './components/Layout.js';
import { NotFoundPage } from './pages/NotFoundPage.js';
import { SystemPage } from './pages/SystemPage.js';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<SystemPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
