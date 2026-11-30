import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import { authErrorMessage, useAuth, validateEmail } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/index.jsx';

export default function Login() {
  const { t } = useI18n();
  const { status, login, resendVerification } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unverified, setUnverified] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [resendState, setResendState] = useState('idle'); // idle | sending | done

  const target = typeof location.state?.from === 'string' && location.state.from.startsWith('/') ? location.state.from : '/';
  if (status === 'authenticated') return <Navigate to={target} replace />;

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (!identifier.trim() || !password) {
      setError(t('auth.validation.required'));
      return;
    }
    setBusy(true);
    setError('');
    setUnverified(false);
    setResendState('idle');
    try {
      await login(identifier.trim(), password);
      navigate(target, { replace: true });
    } catch (err) {
      if (err?.status === 403) {
        // Correct password, e-mail not verified yet: offer to send the link again.
        setUnverified(true);
        if (!resendEmail && identifier.includes('@')) setResendEmail(identifier.trim().toLowerCase());
      }
      setError(authErrorMessage(t, err, { 401: 'auth.errors.invalidCredentials', 403: 'auth.errors.emailNotVerified' }));
      setBusy(false);
    }
  }

  async function onResend(event) {
    event.preventDefault();
    if (resendState === 'sending' || !validateEmail(resendEmail.trim())) return;
    setResendState('sending');
    try {
      await resendVerification(resendEmail.trim().toLowerCase());
      setResendState('done');
    } catch (err) {
      setResendState('idle');
      setError(authErrorMessage(t, err));
    }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="ambient" aria-hidden="true" />
      <div className="w-full max-w-sm">
        <div className="mb-3 flex justify-end"><LanguageSwitcher /></div>
        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-sm text-white dark:text-bg">α</span>
            {t('app.name')}
          </div>
          <h1 className="text-xl font-bold">{t('auth.login.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('auth.login.subtitle')}</p>

          {location.state?.verified && (
            <p className="mt-4 rounded-lg border border-up/35 bg-up/10 px-3 py-2 text-sm text-up" role="status">{t('auth.login.verified')}</p>
          )}
          {location.state?.passwordReset && (
            <p className="mt-4 rounded-lg border border-up/35 bg-up/10 px-3 py-2 text-sm text-up" role="status">{t('auth.login.passwordReset')}</p>
          )}
          {location.state?.registered && (
            <p className="mt-4 rounded-lg border border-up/35 bg-up/10 px-3 py-2 text-sm text-up" role="status">{t('auth.login.registered')}</p>
          )}

          <form className="mt-5 space-y-4" onSubmit={onSubmit} noValidate>
            <label className="block">
              <span className="stat-label">{t('auth.login.identifier')}</span>
              <input className="input mt-1 w-full" name="identifier" autoComplete="username" autoFocus
                value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
            </label>
            <label className="block">
              <span className="stat-label">{t('auth.login.password')}</span>
              <input className="input mt-1 w-full" name="password" type="password" autoComplete="current-password"
                value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {error && <p className="text-sm text-down" role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy}>
              <LogIn size={15} aria-hidden="true" />{busy ? t('auth.login.submitting') : t('auth.login.submit')}
            </button>
            <p className="text-right text-sm">
              <Link className="text-accent hover:underline" to="/forgot-password">{t('auth.login.forgot')}</Link>
            </p>
          </form>

          {unverified && (
            <form className="mt-4 space-y-3 rounded-lg border border-line p-3" onSubmit={onResend} noValidate>
              <p className="text-sm font-medium">{t('auth.login.unverifiedTitle')}</p>
              <p className="text-xs text-muted">{t('auth.login.unverifiedBody')}</p>
              <label className="block">
                <span className="stat-label">{t('auth.login.resendEmail')}</span>
                <input className="input mt-1 w-full" name="resendEmail" type="email" autoComplete="email"
                  value={resendEmail} onChange={(e) => setResendEmail(e.target.value)} />
              </label>
              {resendState === 'done' && <p className="text-sm text-up" role="status">{t('auth.login.resendDone')}</p>}
              <button type="submit" className="btn w-full justify-center" disabled={resendState === 'sending'}>
                {resendState === 'sending' ? t('auth.login.resending') : t('auth.login.resend')}
              </button>
            </form>
          )}

          <p className="mt-5 text-sm text-muted">
            {t('auth.login.noAccount')}{' '}
            <Link className="text-accent hover:underline" to="/register">{t('auth.login.registerLink')}</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
