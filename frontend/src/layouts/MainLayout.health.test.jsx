import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import MainLayout from './MainLayout.jsx';
import { USER, fakeClient, ok, renderWithAuth } from '../test/authTestUtils.jsx';

vi.mock('../components/AlphaChat.jsx', () => ({ default: () => null }));
vi.mock('../components/CommandPalette.jsx', () => ({ default: () => null }));
vi.mock('../components/TickerTape.jsx', () => ({ default: () => null }));
vi.mock('../components/Footer', () => ({ default: () => null }));

let healthAnswer;
vi.mock('../services/api.js', () => ({
  api: { health: () => healthAnswer(), overview: () => Promise.resolve({ indices: [] }) }
}));

beforeAll(() => { window.scrollTo = vi.fn(); });
beforeEach(() => { healthAnswer = () => Promise.resolve({ down: true }); });

const app = (
  <Routes>
    <Route element={<MainLayout />}>
      <Route index element={<p>HOME CONTENT</p>} />
    </Route>
  </Routes>
);
const show = (e02, extra = {}) => {
  healthAnswer = () => Promise.resolve({ status: 'ok', e02, ...extra });
  renderWithAuth(app, { client: fakeClient({ 'GET /auth/me': ok(USER) }) });
};

describe('MainLayout: forecast service status pill (E02, not the legacy LSTM service)', () => {
  it('ready when Flask reports the database and the model bundle are fine', async () => {
    show({ online: true, ready: true });
    expect(await screen.findByText('E02 forecast ready')).toBeInTheDocument();
    expect(screen.queryByText(/LSTM model not loaded/)).not.toBeInTheDocument();
  });

  it('not ready when Flask answers but the database or bundle is faulty', async () => {
    show({ online: true, ready: false });
    expect(await screen.findByText('E02 forecast not ready (database or models)')).toBeInTheDocument();
  });

  it('offline when Flask cannot be reached', async () => {
    show({ online: false, ready: false });
    expect(await screen.findByText('E02 forecast service offline')).toBeInTheDocument();
  });

  it('an old backend answer without "e02" is shown as offline, never as the old LSTM message', async () => {
    show(undefined, { ml: { online: true, modelReady: false } });
    expect(await screen.findByText('E02 forecast service offline')).toBeInTheDocument();
  });
});
