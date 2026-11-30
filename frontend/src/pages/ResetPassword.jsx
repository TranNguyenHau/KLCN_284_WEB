import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import { authErrorMessage, useAuth, validatePasswordLength } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/index.jsx';

/** Opened from the link in the reset e-mail: /reset-password?token=... (single-use, valid for 30 minutes). */
export default function ResetPassword() {
  const { t } = useI18n();
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalidLink, setInvalidLink] = useState(false);
  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (!validatePasswordLength(form.password)) { // the server decides the stricter rule: it knows the account
      setError(t('auth.validation.password'));
      return;
    }
    if (form.password !== form.confirm) {
      setError(t('auth.validation.mismatch'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await resetPassword(token, form.password);
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (err) {
      // 400 with a valid-looking password means the link itself is bad (expired / already used).
      if (err?.status === 400) setInvalidLink(true);
      else setError(authErrorMessage(t, err));
      setBusy(false);
    }
  }

  const missing = !token;
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="ambient" aria-hidden="true" />
      <div className="w-full max-w-sm">
        <div className="mb-3 flex justify-end"><LanguageSwitcher /></div>
        <Card className="p-6">
          {missing || invalidLink ? (
            <div role="alert">
              <h1 className="text-xl font-bold">{t('auth.reset.invalidTitle')}</h1>
              <p className="mt-2 text-sm text-muted">{missing ? t('auth.reset.missingToken') : t('auth.reset.invalidBody')}</p>
              <Link className="btn btn-primary mt-4 w-full justify-center" to="/forgot-password">{t('auth.reset.requestNew')}</Link>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-bold">{t('auth.reset.title')}</h1>
              <p className="mt-1 text-sm text-muted">{t('auth.reset.subtitle')}</p>
              <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
                <label className="block">
                  <span className="stat-label">{t('auth.reset.password')}</span>
                  <input className="input mt-1 w-full" name="password" type="password" autoComplete="new-password" autoFocus
                    value={form.password} onChange={set('password')} />
                </label>
                <p className="-mt-3 text-xs text-muted">{t('auth.register.passwordHint')}</p>
                <label className="block">
                  <span className="stat-label">{t('auth.reset.confirm')}</span>
                  <input className="input mt-1 w-full" name="confirm" type="password" autoComplete="new-password"
                    value={form.confirm} onChange={set('confirm')} />
                </label>
                {error && <p className="text-sm text-down" role="alert">{error}</p>}
                <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy}>
                  <KeyRound size={15} aria-hidden="true" />{busy ? t('auth.reset.submitting') : t('auth.reset.submit')}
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
