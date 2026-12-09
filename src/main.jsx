import { StrictMode, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { CardStoreProvider } from './lib/store';
import Layout from './components/Layout';
import NotFound from './pages/NotFound';

// Each page loads its own code when first opened, so charts aren't downloaded until you need them.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Collection = lazy(() => import('./pages/Collection'));
const CardDetail = lazy(() => import('./pages/CardDetail'));
const CardForm = lazy(() => import('./pages/CardForm'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CardStoreProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="collection" element={<Collection />} />
            <Route path="card/:id" element={<CardDetail />} />
            <Route path="card/:id/edit" element={<CardForm />} />
            <Route path="add" element={<CardForm />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CardStoreProvider>
  </StrictMode>,
);
