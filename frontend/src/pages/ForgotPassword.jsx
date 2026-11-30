import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, ShieldCheck } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import { authErrorMessage, useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/index.jsx';

export default function ForgotPassword() {
  const { t } = useI18n();
  const { forgotPassword } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (!identifier.trim() || identifier.trim().length > 100) {
      setError(t('auth.validation.required'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await forgotPassword(identifier.trim());
      setSent(true); // same screen whether or not the account exists; the admin sees the request
    } catch (err) {
      setError(authErrorMessage(t, err));
    }
    setBusy(false);
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="ambient" aria-hidden="true" />
      <div className="w-full max-w-sm">
        <div className="mb-3 flex justify-end"><LanguageSwitcher /></div>
        <Card className="p-6">
          {sent ? (
            <div role="status">
              <ShieldCheck size={28} className="text-accent" aria-hidden="true" />
              <h1 className="mt-3 text-xl font-bold">{t('auth.forgot.sentTitle')}</h1>
              <p className="mt-2 text-sm text-muted">{t('auth.forgot.sentBody')}</p>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-bold">{t('auth.forgot.title')}</h1>
              <p className="mt-1 text-sm text-muted">{t('auth.forgot.subtitle')}</p>
              <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
                <label className="block">
                  <span className="stat-label">{t('auth.forgot.email')}</span>
                  <input className="input mt-1 w-full" name="identifier" autoComplete="username" autoFocus
                    value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
                </label>
                {error && <p className="text-sm text-down" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy}>
                  <Send size={15} aria-hidden="true" />{busy ? t('auth.forgot.submitting') : t('auth.forgot.submit')}
                </button>
              </form>
            </>
          )}
          <p className="mt-5 text-sm">
            <Link className="text-accent hover:underline" to="/login">{t('auth.forgot.backToLogin')}</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
