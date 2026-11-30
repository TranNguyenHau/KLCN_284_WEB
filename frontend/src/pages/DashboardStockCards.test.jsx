import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { ModelPerformanceCards } from './Dashboard.jsx';
import { USER, fakeClient, ok, renderWithAuth } from '../test/authTestUtils.jsx';

vi.mock('../services/api.js', () => ({
  api: { searchStocks: vi.fn(async () => [{ symbol: 'FPT', name: 'FPT Corp' }, { symbol: 'HPG', name: 'Hoa Phat' }]) }
}));

describe('dashboard stock cards', () => {
  it('one card per stock, each linking to that stock page', async () => {
    renderWithAuth(<ModelPerformanceCards />, { client: fakeClient({ 'GET /auth/me': ok(USER) }) });
    const list = await screen.findByTestId('model-stock-list');
    expect(await within(list).findByRole('link', { name: /HPG/ })).toHaveAttribute('href', '/stock/HPG');
    expect(within(list).getByRole('link', { name: /FPT/ })).toHaveAttribute('href', '/stock/FPT');
    expect(within(list).getAllByRole('link')).toHaveLength(2);
  });
});
