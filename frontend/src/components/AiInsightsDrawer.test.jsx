import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import AiInsightsDrawer, { summarizeModels } from './AiInsightsDrawer.jsx';
import { renderWithAuth, fakeClient, ok } from '../test/authTestUtils.jsx';

// The FPT forecast table: 1 up (LSTM), 1 sideways (LinearRegression), 3 down.
const FPT = [
  { model: 'LSTM', predicted_return_percent: 4.49, trend: 'UP' },
  { model: 'LinearRegression', predicted_return_percent: 0.45, trend: 'SIDEWAYS' },
  { model: 'RandomForest', predicted_return_percent: -0.29, trend: 'DOWN' },
  { model: 'SVM (SVR)', predicted_return_percent: -0.6, trend: 'DOWN' },
  { model: 'XGBoost', predicted_return_percent: -0.78, trend: 'DOWN' }
];

describe('summarizeModels', () => {
  it('counts the same rows the table shows (1 up, 1 sideways, 3 down) and leans bearish', () => {
    const s = summarizeModels(FPT);
    expect([s.up, s.flat, s.down, s.total]).toEqual([1, 1, 3, 5]);
    expect(s.bias).toBe('bearish');
    expect(s.agreement).toBe(60);
    expect(s.lstm).toEqual({ direction: 'up', pct: 4.49 });
  });

  it('is null without usable rows and ignores unknown trends', () => {
    expect(summarizeModels(undefined)).toBeNull();
    expect(summarizeModels([{ model: 'X', trend: '???' }])).toBeNull();
  });

  it('a tie between up and down is neutral', () => {
    expect(summarizeModels([{ model: 'A', trend: 'UP' }, { model: 'B', trend: 'DOWN' }]).bias).toBe('neutral');
  });
});

describe('AiInsightsDrawer with E02 model forecasts', () => {
  const state = {
    data: {
      bias: 'bearish', latest: { close: 100, ma20: 99, ma50: 110, rsi: 55, macdHistogram: -1, volume: 1, avgVolume: 1 },
      history: []
    }
  };

  it('shows the model consensus and the LSTM trend from the forecast table, not an empty dash', () => {
    renderWithAuth(
      <AiInsightsDrawer open onToggle={() => {}} state={state} symbol="FPT" models={FPT} />,
      { client: fakeClient({ 'GET /auth/me': ok({}) }) }
    );
    expect(screen.getByText('1 ↑ · 3 ↓ · 1 →')).toBeInTheDocument();
    expect(screen.getByText('Agreement across 5 models')).toBeInTheDocument();
    expect(screen.getByText(/\+4\.49%/)).toBeInTheDocument();
  });
});
