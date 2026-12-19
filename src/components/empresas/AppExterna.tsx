import React, { useEffect } from 'react';
import { LogOut } from 'lucide-react';
import { bannerInternoSrc, brandBackdrop, BrandMark, shade, useBranding } from '../../branding';

export const salir = () => {
  localStorage.removeItem('creditos.token');
  localStorage.removeItem('creditos.user');
  window.location.reload();
};

/** Branded page for logins that are not from the financiera: payroll companies and sellers. */
export const AppExterna: React.FC<{ titulo?: string; subtitulo: string; children: React.ReactNode }> = ({ titulo, subtitulo, children }) => {
  const branding = useBranding();
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = 'light';
    root.style.setProperty('--color-primary', branding.colorPrimario);
    root.style.setProperty('--color-primary-dark', shade(branding.colorPrimario, -0.35));
    root.style.setProperty('--color-gold', branding.colorAcento);
  }, [branding.colorPrimario, branding.colorAcento]);
  return (
    <div className="empresa-app">
      <header className="empresa-hero" style={brandBackdrop(branding, bannerInternoSrc(branding))}>
        <BrandMark branding={branding} className="" imgClassName="login-logo-img" />
        <div><small>{branding.nombreComercial}</small><h1>{titulo}</h1><p>{subtitulo}</p></div>
        <button type="button" className="empresa-salir" onClick={salir}><LogOut size={15} aria-hidden="true" /> Salir</button>
      </header>
      <main className="rec empresa-main">{children}</main>
    </div>
  );
};
