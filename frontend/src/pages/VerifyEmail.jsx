import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleCheck, CircleX } from 'lucide-react';
import { Card } from '../components/Card.jsx';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import { Spinner } from '../components/StatusViews.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../i18n/index.jsx';

/** Opened from the link in the verification e-mail: /verify-email?token=... (the token is single-use). */
export default function VerifyEmail() {
  const { t } = useI18n();
  const { verifyEmail } = useAuth();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  // 'loading' | 'success' | 'failed' | 'missing'
  const [state, setState] = useState(token ? 'loading' : 'missing');
  // StrictMode mounts effects twice in dev; a second call would find the single-use token already spent.
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    verifyEmail(token).then(() => setState('success'), () => setState('failed'));
  }, [token, verifyEmail]);

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="ambient" aria-hidden="true" />
      <div className="w-full max-w-sm">
        <div className="mb-3 flex justify-end"><LanguageSwitcher /></div>
        <Card className="p-6">
          <h1 className="text-xl font-bold">{t('auth.verify.title')}</h1>
          {state === 'loading' && (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted" role="status"><Spinner />{t('auth.verify.loading')}</p>
          )}
          {state === 'success' && (
            <div className="mt-4" role="status">
              <p className="flex items-center gap-2 font-medium text-up"><CircleCheck size={18} aria-hidden="true" />{t('auth.verify.successTitle')}</p>
              <p className="mt-2 text-sm text-muted">{t('auth.verify.successBody')}</p>
              <Link className="btn btn-primary mt-4 w-full justify-center" to="/login" state={{ verified: true }}>{t('auth.verify.loginLink')}</Link>
            </div>
          )}
          {(state === 'failed' || state === 'missing') && (
            <div className="mt-4" role="alert">
              <p className="flex items-center gap-2 font-medium text-down"><CircleX size={18} aria-hidden="true" />{t('auth.verify.failedTitle')}</p>
              <p className="mt-2 text-sm text-muted">{state === 'missing' ? t('auth.verify.missingToken') : t('auth.verify.failedBody')}</p>
              <Link className="btn mt-4 w-full justify-center" to="/login">{t('auth.verify.loginLink')}</Link>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
