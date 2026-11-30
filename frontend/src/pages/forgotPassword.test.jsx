import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import ForgotPassword from './ForgotPassword.jsx';
import Login from './Login.jsx';
import Register from './Register.jsx';
import Users from './Users.jsx';
import { ADMIN, USER, fakeClient, httpError, ok, renderWithAuth } from '../test/authTestUtils.jsx';

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const posts = (client, url) => client.calls.filter((c) => c.method === 'POST' && c.url === url);
const anon = (extra = {}) => fakeClient({ 'GET /auth/me': httpError(401), ...extra });
const app = (
  <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
  </Routes>
);

describe('Forgot password goes to the administrator (no e-mail)', () => {
  it('the sign-in page links to /forgot-password', async () => {
    renderWithAuth(app, { client: anon(), route: '/login' });
    expect(await screen.findByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  });

  it('posts the username (or e-mail) as "identifier" and says the administrator was told', async () => {
    const client = anon({ 'POST /auth/forgot-password': ok('x') });
    renderWithAuth(app, { client, route: '/forgot-password' });
    type('Username or e-mail', 'staff');
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Request sent');
    expect(posts(client, '/auth/forgot-password')[0].body).toEqual({ identifier: 'staff' });
  });

  it('an empty field is rejected locally', async () => {
    const client = anon();
    renderWithAuth(app, { client, route: '/forgot-password' });
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(posts(client, '/auth/forgot-password')).toHaveLength(0);
  });

  it('registration only needs a well-formed e-mail and goes straight to the sign-in page', async () => {
    const client = anon({ 'POST /auth/register': ok({ ...USER, email_da_xac_thuc: true }) });
    renderWithAuth(app, { client, route: '/register' });
    type('Username', 'newbie');
    type('Email', 'newbie@example.test');
    type('Password', 'Pw-for-test1');
    type('Confirm password', 'Pw-for-test1');
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    await waitFor(() => expect(posts(client, '/auth/register')).toHaveLength(1));
    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });
});

describe('Users page: password requests and reset to 123456', () => {
  function setup() {
    let pending = [{ ma_nguoi_dung: 2, ten_dang_nhap: 'staff', email: 'staff@example.test', ngay_yeu_cau: '2026-11-30T08:00:00+00:00' }];
    const client = fakeClient({
      'GET /auth/me': ok(ADMIN),
      'GET /admin/users': () => ok([{ ...ADMIN }, { ...USER, ho_ten: null }]),
      'GET /admin/password-requests': () => ok(pending.map((p) => ({ ...p }))),
      'POST /admin/users/2/reset-password': () => { pending = []; return ok({ ma_nguoi_dung: 2, password: '123456' }); }
    });
    renderWithAuth(<Users />, { client });
    return client;
  }

  it('lists the pending request, resets after confirmation and the request disappears', async () => {
    const client = setup();
    const list = within(await screen.findByTestId('password-requests'));
    expect(list.getByText('staff')).toBeInTheDocument();
    fireEvent.click(list.getByRole('button', { name: 'Reset to 123456' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/Reset the password of staff to 123456\?/)).toBeInTheDocument();
    expect(posts(client, '/admin/users/2/reset-password')).toHaveLength(0);
    fireEvent.click(dialog.getByRole('button', { name: 'Reset to 123456' }));
    await waitFor(() => expect(posts(client, '/admin/users/2/reset-password')).toHaveLength(1));
    expect(await screen.findByTestId('no-password-requests')).toBeInTheDocument();
    expect(await screen.findByText(/staff's password is now 123456/)).toBeInTheDocument();
  });

  it('cancel does nothing; any account can also be reset from its row', async () => {
    const client = setup();
    fireEvent.click(await screen.findByRole('button', { name: 'Reset password staff' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(posts(client, '/admin/users/2/reset-password')).toHaveLength(0);
  });
});
