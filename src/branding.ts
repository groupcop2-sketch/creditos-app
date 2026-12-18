import React, { useEffect, useState } from 'react';

export type Branding = {
  nombreComercial: string;
  colorPrimario: string;
  colorAcento: string;
  logoUrl: string | null;
  /** Login screens */
  bannerUrl: string | null;
  /** Header inside the app; without it the login banner is used */
  bannerInternoUrl: string | null;
  urlPortal: string | null;
  correoSoporte: string | null;
  licenciaVigente: boolean;
};

const API_URL = import.meta.env.VITE_API_URL || '';
/** The software's own name and icon: fixed. Each client company configures its name, logo and colors on top. */
export const SOFTWARE = { nombre: 'NOMIA', lema: 'Gestión integral de créditos', icono: '/nomia/nomia-app-icon.svg', logo: '/nomia/nomia-horizontal-color.svg', logoFondoOscuro: '/nomia/nomia-horizontal-fondo-oscuro.svg' } as const;

export const DEFAULT_BRANDING: Branding = {
  nombreComercial: SOFTWARE.nombre,
  colorPrimario: '#12284D',
  colorAcento: '#0FB37E',
  logoUrl: null,
  bannerUrl: null,
  bannerInternoUrl: null,
  urlPortal: null,
  correoSoporte: null,
  licenciaVigente: true
};

let cache: Branding | null = null;
const listeners = new Set<(b: Branding) => void>();

export async function refreshBranding() {
  try {
    const response = await fetch(`${API_URL}/api/v1/plataforma/branding`);
    if (!response.ok) throw new Error(String(response.status));
    cache = { ...DEFAULT_BRANDING, ...(await response.json()) };
  } catch {
    cache ??= DEFAULT_BRANDING; // API down: keep the default brand, never block the UI
  }
  listeners.forEach((fn) => fn(cache!));
  return cache!;
}

/** Brand configured by the Super Admin (name, logo, colors). Shared by every component. */
export function useBranding() {
  const [branding, setBranding] = useState<Branding>(cache ?? DEFAULT_BRANDING);
  useEffect(() => {
    listeners.add(setBranding);
    if (!cache) void refreshBranding();
    return () => { listeners.delete(setBranding); };
  }, []);
  useEffect(() => {
    document.title = branding.nombreComercial === SOFTWARE.nombre ? `${SOFTWARE.nombre} · ${SOFTWARE.lema}` : `${branding.nombreComercial} · ${SOFTWARE.nombre}`;
  }, [branding.nombreComercial]);
  return branding;
}

export const logoSrc = (b: Branding) => (b.logoUrl ? `${API_URL}${b.logoUrl}` : null);

export const bannerSrc = (b: Branding) => (b.bannerUrl ? `${API_URL}${b.bannerUrl}` : null);

export const bannerInternoSrc = (b: Branding) => (b.bannerInternoUrl ? `${API_URL}${b.bannerInternoUrl}` : bannerSrc(b));

/** Brand background for white text: the banner under a veil of the main color, or the color alone. */
export function brandBackdrop(b: Branding, banner = bannerSrc(b)): React.CSSProperties {
  const oscuro = shade(b.colorPrimario, -0.55), base = shade(b.colorPrimario, -0.3);
  return banner
    ? { background: `linear-gradient(100deg, ${oscuro}f2 20%, ${base}99), url("${banner}") center / cover no-repeat ${oscuro}` }
    : { background: `linear-gradient(135deg, ${oscuro}, ${base})` };
}

export const iniciales = (nombre: string) => {
  const parts = nombre.replace(/[^\p{L}\p{N}& ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CA';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
};

/** Mixes a #rrggbb color with black (amount < 0) or white (amount > 0). */
export function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** The client company's logo when configured, otherwise the NOMIA icon. */
export const BrandMark: React.FC<{ branding: Branding; className: string; imgClassName?: string }> = ({ branding, imgClassName }) =>
  React.createElement('img', { src: logoSrc(branding) ?? SOFTWARE.icono, alt: branding.nombreComercial, className: imgClassName ?? 'brand-logo-img' });
