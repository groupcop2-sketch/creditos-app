import { useState, type FormEvent } from 'react';
import { api, type SecurityUser } from '../api';
import { FeedbackAlert } from '../FeedbackAlert';

/** First login with a temporary password: nothing else opens until the user sets their own. */
export function CambiarContrasenaObligatoria({ token, user }: { token: string; user: SecurityUser }) {
  const [form, setForm] = useState({ actual: '', nueva: '', repetir: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const salir = () => {
    localStorage.removeItem('creditos.token');
    localStorage.removeItem('creditos.user');
    window.location.reload();
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (form.nueva !== form.repetir) return setError('Las dos contraseñas nuevas no coinciden.');
    setLoading(true);
    setError('');
    try {
      await api.cambiarContrasenaPropia(token, { actual: form.actual, nueva: form.nueva });
      localStorage.setItem('creditos.user', JSON.stringify({ ...user, debeCambiarContrasena: false }));
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña');
      setLoading(false);
    }
  };

  const campo = (k: keyof typeof form, label: string, autoComplete: string) => (
    <label>
      {label}
      <input type="password" required minLength={k === 'actual' ? 1 : 8} autoComplete={autoComplete} autoFocus={k === 'actual'}
        value={form[k]} onChange={(e) => setForm((c) => ({ ...c, [k]: e.target.value }))} />
    </label>
  );

  return (
    <main className="login-main" style={{ minHeight: '100dvh' }}>
      <form className="login-form" onSubmit={guardar}>
        <header>
          <h2>Cambia tu contraseña</h2>
          <p>Hola {user.fullName}. Estás ingresando con una contraseña temporal: crea una propia para continuar.</p>
        </header>
        {campo('actual', 'Contraseña temporal', 'current-password')}
        {campo('nueva', 'Contraseña nueva (mínimo 8 caracteres)', 'new-password')}
        {campo('repetir', 'Repite la contraseña nueva', 'new-password')}
        <button type="submit" disabled={loading}>{loading ? 'Guardando…' : 'Cambiar contraseña'}</button>
        <FeedbackAlert message={error} tone="error" onDismiss={() => setError('')} />
        <button type="button" className="login-perfiles-cancelar" onClick={salir}>Salir</button>
      </form>
    </main>
  );
}
