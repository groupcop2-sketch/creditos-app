import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { EmpresaPagosView } from './components/empresas/EmpresaPagosView';
import { VendedorView } from './components/vendedores/VendedorView';
import { CambiarContrasenaObligatoria } from './components/CambiarContrasenaObligatoria';
import type { SecurityUser } from './api';

// A payroll company or seller login gets its own small app instead of the admin panel.
const token = localStorage.getItem('creditos.token');
let user: SecurityUser | null = null;
try { user = JSON.parse(localStorage.getItem('creditos.user') ?? 'null'); } catch { /* App handles a broken session */ }

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {token && user?.debeCambiarContrasena ? <CambiarContrasenaObligatoria token={token} user={user} />
      : token && user?.empresa ? <EmpresaPagosView token={token} user={user} />
      : token && user?.vendedor ? <VendedorView token={token} user={user} /> : <App />}
  </React.StrictMode>
);
