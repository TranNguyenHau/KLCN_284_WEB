import { BrainCircuit, ChevronLeft, ChevronRight, Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';
import { buildInsights } from '../utils/insights.js';
import { SkeletonLines } from './Skeleton.jsx';

const SIGNAL_TONE = { bullish: 'bg-up/15 text-up', bearish: 'bg-down/15 text-down', neutral: 'bg-raised text-muted' };
const SIGNAL_ICON = { bullish: TrendingUp, bearish: TrendingDown, neutral: Minus };
const SIGNAL_KEY = { bullish: 'insights.bullish', bearish: 'insights.bearish', neutral: 'insights.neutral' };

function Gauge({ value, tone }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative h-[68px] w-[68px] shrink-0">
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="rgb(var(--line))" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={`rgb(var(--${tone}))`}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * circumference} ${circumference}`}
          style={{ transition: 'stroke-dasharray 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-sm font-semibold">{value}%</span>
    </div>
  );
}

const E02_DIRECTION = { UP: 'up', DOWN: 'down', SIDEWAYS: 'flat' };

/**
 * Consensus of the stored E02 model forecasts (the same rows the table below the chart shows), so the card and the
 * table can never disagree. Agreement = share of models on the larger of the two directional sides.
 */
export function summarizeModels(models) {
  const rows = Array.isArray(models) ? models.filter((m) => E02_DIRECTION[m?.trend]) : [];
  if (!rows.length) return null;
  const count = (key) => rows.filter((m) => E02_DIRECTION[m.trend] === key).length;
  const up = count('up');
  const down = count('down');
  const flat = count('flat');
  const agreement = Math.round((Math.max(up, down) / rows.length) * 100);
  const lstm = rows.find((m) => m.model === 'LSTM');
  return {
    up, down, flat, total: rows.length, agreement,
    bias: up > down ? 'bullish' : down > up ? 'bearish' : 'neutral',
    verdictKey: agreement >= 80 ? 'insights.confidenceStrong' : agreement >= 55 ? 'insights.confidenceMixed' : 'insights.confidenceWeak',
    lstm: lstm ? { direction: E02_DIRECTION[lstm.trend], pct: Number(lstm.predicted_return_percent) } : null
  };
}

export default function AiInsightsDrawer({ open, onToggle, state, symbol, trend, models }) {
  const { t } = useI18n();
  const insights = buildInsights(state?.data);
  const e02 = summarizeModels(models);
  // When the E02 forecasts are available they are the model view; otherwise fall back to the legacy single-model trend.
  const shownBias = e02 ? e02.bias : insights?.bias;
  const tone = !insights ? 'muted' : shownBias === 'bullish' ? 'up' : shownBias === 'bearish' ? 'down' : 'muted';
  const modelDirection = e02 ? (e02.bias === 'bullish' ? 'up' : e02.bias === 'bearish' ? 'down' : null) : (trend?.direction ?? null);
  const lstmDirection = e02 ? e02.lstm?.direction : trend?.direction;

  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="glass flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-medium text-accent transition-colors hover:bg-raised xl:h-full xl:w-full xl:flex-col xl:py-4"
        aria-label={t('insights.open')}
        title={t('insights.open')}
      >
        <Sparkles size={15} />
        <span className="xl:[writing-mode:vertical-rl]">{t('insights.title')}</span>
      </button>
    );
  }

  return (
    <section className="glass flex flex-col rounded-xl">
      <header className="flex items-start justify-between gap-3 border-b border-line/60 px-4 py-3">
        <div className="flex items-start gap-2">
          <BrainCircuit size={16} className="mt-0.5 text-accent" />
          <div>
            <h2 className="text-sm font-semibold">{t('insights.title')}</h2>
            <p className="mt-0.5 text-xs text-muted">{t('insights.subtitle')}</p>
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-icon px-1.5 py-1.5" onClick={onToggle} aria-label={t('insights.close')} title={t('insights.close')}>
          <ChevronRight size={14} className="hidden xl:block" />
          <ChevronLeft size={14} className="xl:hidden" />
        </button>
      </header>

      {state?.loading && !state?.data && (
        <div className="p-4">
          <SkeletonLines lines={5} />
        </div>
      )}

      {state?.error && <p className="px-4 py-4 text-xs text-muted">{t('insights.failed', { message: state.error.message })}</p>}

      {insights && (
        <div className="flex-1 space-y-4 p-4">
          <div className="flex items-center gap-3">
            <Gauge value={e02 ? e02.agreement : insights.agreement} tone={tone} />
            <div className="min-w-0">
              <p className="text-xs text-muted">{e02 ? t('insights.modelConsensus', { total: e02.total }) : t('insights.confidence')}</p>
              <p className="text-sm font-semibold">{t(e02 ? e02.verdictKey : insights.verdictKey)}</p>
              <p className="mt-0.5 text-xs text-muted">
                {e02 ? `${e02.up} ↑ · ${e02.down} ↓ · ${e02.flat} →` : `${insights.bullish} ↑ · ${insights.bearish} ↓ · ${insights.neutral} →`}
              </p>
            </div>
          </div>
          {e02 && (
            <p className="-mt-2 text-[11px] text-muted">
              {t('insights.technicalConsensus', { up: insights.bullish, down: insights.bearish, flat: insights.neutral, pct: insights.agreement })}
            </p>
          )}

          {(lstmDirection || insights.bias) && (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-line/70 bg-surface/50 px-3 py-2">
                <p className="text-muted">{t('insights.modelTrend')}</p>
                <p className={`mt-0.5 font-semibold ${lstmDirection === 'up' ? 'text-up' : lstmDirection === 'down' ? 'text-down' : 'text-muted'}`}>
                  {lstmDirection ? t(`insights.${lstmDirection}`) : '—'}
                  {e02?.lstm && Number.isFinite(e02.lstm.pct) && (
                    <span className="ml-1 font-normal text-muted">({e02.lstm.pct > 0 ? '+' : ''}{e02.lstm.pct.toFixed(2)}%)</span>
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-line/70 bg-surface/50 px-3 py-2">
                <p className="text-muted">{t('insights.technicalBias')}</p>
                <p className={`mt-0.5 font-semibold ${insights.bias === 'bullish' ? 'text-up' : insights.bias === 'bearish' ? 'text-down' : 'text-muted'}`}>{t(SIGNAL_KEY[insights.bias])}</p>
              </div>
            </div>
          )}

          {modelDirection && insights.bias !== 'neutral' && (
            <p className={`rounded-lg border px-3 py-2 text-xs ${(modelDirection === 'up') === (insights.bias === 'bullish') ? 'border-up/35 bg-up/10 text-up' : 'border-warn/35 bg-warn/10 text-warn'}`}>
              {(modelDirection === 'up') === (insights.bias === 'bullish') ? t('insights.aligned') : t('insights.divergence')}
            </p>
          )}

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">{t('insights.factors')}</p>
            <ul className="space-y-2">
              {insights.factors.map((factor) => {
                const Icon = SIGNAL_ICON[factor.signal];
                return (
                  <li key={factor.key} className="rounded-lg border border-line/70 bg-surface/40 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{t(factor.titleKey)}</span>
                      <span className={`chip gap-1 ${SIGNAL_TONE[factor.signal]}`}>
                        <Icon size={11} />
                        {t(SIGNAL_KEY[factor.signal])}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted">{t(factor.textKey, factor.vars)}</p>
                  </li>
                );
              })}
            </ul>
          </div>

          {state?.data?.bias && (
            <p className="border-t border-line/60 pt-3 text-[11px] leading-relaxed text-muted">{t('insights.disclaimer')}</p>
          )}
        </div>
      )}

      {!state?.data && !state?.loading && !state?.error && <p className="px-4 py-4 text-xs text-muted">{t('insights.waiting', { symbol })}</p>}
    </section>
  );
}
