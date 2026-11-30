import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import Login from './Login.jsx';
import Register from './Register.jsx';
import VerifyEmail from './VerifyEmail.jsx';
import ForgotPassword from './ForgotPassword.jsx';
import ResetPassword from './ResetPassword.jsx';
import { USER, fakeClient, httpError, networkError, ok, renderWithAuth } from '../test/authTestUtils.jsx';

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const posts = (client, url) => client.calls.filter((c) => c.method === 'POST' && c.url === url);
const anon = (extra = {}) => fakeClient({ 'GET /auth/me': httpError(401), ...extra });

const app = (
  <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/verify-email" element={<VerifyEmail />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />
  </Routes>
);

const TOKEN = 'tok_' + 'a'.repeat(30);

describe('Login: forgot password link and unverified e-mail', () => {
  it('links to /forgot-password', async () => {
    renderWithAuth(app, { client: anon(), route: '/login' });
    expect(await screen.findByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password');
  });

  it('403 shows the resend form, prefilled when an e-mail was typed, and resend posts it', async () => {
    const client = anon({ 'POST /auth/login': httpError(403), 'POST /auth/resend-verification': ok('x') });
    renderWithAuth(app, { client, route: '/login' });
    type('Username or email', 'Staff@Example.test');
    type('Password', 'Pw-for-test1');
    click('Sign in');
    expect(await screen.findByText('Email not verified', { selector: 'p.font-medium' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email to receive the link')).toHaveValue('staff@example.test');
    click('Resend verification email');
    expect(await screen.findByText('If the email is valid, we sent a verification link.')).toBeInTheDocument();
    expect(posts(client, '/auth/resend-verification')[0].body).toEqual({ email: 'staff@example.test' });
  });

  it('shows the notices passed by the verify and reset pages', async () => {
    renderWithAuth(app, { client: anon(), route: { pathname: '/login', state: { verified: true } } });
    expect(await screen.findByRole('status')).toHaveTextContent('Email verified');
  });
});

describe('Register: check your inbox', () => {
  const fill = () => {
    type('Username', 'newbie');
    type('Email', 'N@Example.test');
    type('Password', 'Pw-for-test1');
    type('Confirm password', 'Pw-for-test1');
  };

  it('server says the e-mail is unverified → inbox screen with the address, and resend works', async () => {
    const client = anon({
      'POST /auth/register': ok({ ...USER, email_da_xac_thuc: false }, 201),
      'POST /auth/resend-verification': ok('x')
    });
    renderWithAuth(app, { client, route: '/register' });
    fill();
    click('Create account');
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
    expect(screen.getByText(/n@example\.test/)).toBeInTheDocument();
    click('Resend verification email');
    expect(await screen.findByText('If the email is valid, we sent the verification link again.')).toBeInTheDocument();
    expect(posts(client, '/auth/resend-verification')[0].body).toEqual({ email: 'n@example.test' });
  });

  it('server already marks the account verified (switch off) → old flow: go to /login', async () => {
    const client = anon({ 'POST /auth/register': ok({ ...USER, email_da_xac_thuc: true }, 201) });
    renderWithAuth(app, { client, route: '/register' });
    fill();
    click('Create account');
    expect(await screen.findByRole('status')).toHaveTextContent('Account created');
  });
});

describe('VerifyEmail page', () => {
  it('posts the token exactly once and shows success', async () => {
    const client = anon({ 'POST /auth/verify-email': ok('ok') });
    renderWithAuth(app, { client, route: `/verify-email?token=${TOKEN}` });
    expect(await screen.findByText('Email verified')).toBeInTheDocument();
    expect(posts(client, '/auth/verify-email')).toHaveLength(1);
    expect(posts(client, '/auth/verify-email')[0].body).toEqual({ token: TOKEN });
  });

  it('expired or used link (400) → invalid-link message, server text never shown', async () => {
    renderWithAuth(app, { client: anon({ 'POST /auth/verify-email': httpError(400) }), route: `/verify-email?token=${TOKEN}` });
    expect(await screen.findByText('Invalid link')).toBeInTheDocument();
    expect(screen.queryByText(/must never be shown/)).not.toBeInTheDocument();
  });

  it('no token in the link → message, and the server is not called', async () => {
    const client = anon();
    renderWithAuth(app, { client, route: '/verify-email' });
    expect(await screen.findByText('The verification code is missing from the link.')).toBeInTheDocument();
    expect(posts(client, '/auth/verify-email')).toHaveLength(0);
  });
});

describe('ForgotPassword page', () => {
  it('posts the lower-cased e-mail and shows the same "check your inbox" screen', async () => {
    const client = anon({ 'POST /auth/forgot-password': ok('x') });
    renderWithAuth(app, { client, route: '/forgot-password' });
    type('Email', ' Who@Example.test ');
    click('Send reset link');
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
    expect(posts(client, '/auth/forgot-password')[0].body).toEqual({ email: 'who@example.test' });
  });

  it('rejects a malformed e-mail locally', async () => {
    const client = anon();
    renderWithAuth(app, { client, route: '/forgot-password' });
    type('Email', 'nope');
    click('Send reset link');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email address.');
    expect(posts(client, '/auth/forgot-password')).toHaveLength(0);
  });

  it('429 shows the wait time; a network failure shows its own message', async () => {
    let answer = httpError(429, { headers: { 'retry-after': '120' } });
    renderWithAuth(app, { client: anon({ 'POST /auth/forgot-password': () => answer }), route: '/forgot-password' });
    type('Email', 'who@example.test');
    click('Send reset link');
    expect(await screen.findByRole('alert')).toHaveTextContent('120');
    answer = networkError();
    click('Send reset link');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Cannot reach the server.'));
  });
});

describe('ResetPassword page', () => {
  const route = `/reset-password?token=${TOKEN}`;

  it('posts token and new password, then goes to /login with the success notice', async () => {
    const client = anon({ 'POST /auth/reset-password': ok('ok') });
    renderWithAuth(app, { client, route });
    type('New password', 'Brand-new-pw-1');
    type('Repeat new password', 'Brand-new-pw-1');
    click('Reset password');
    expect(await screen.findByRole('status')).toHaveTextContent('Password reset');
    expect(posts(client, '/auth/reset-password')[0].body).toEqual({ token: TOKEN, password: 'Brand-new-pw-1' });
  });

  it('rejects short or mismatched passwords locally', async () => {
    const client = anon();
    renderWithAuth(app, { client, route });
    type('New password', 'short');
    type('Repeat new password', 'short');
    click('Reset password');
    expect(await screen.findByRole('alert')).toHaveTextContent('Password must be 8-128 characters with upper and lower case letters, a digit and a special character.');
    type('New password', 'Brand-new-pw-1');
    type('Repeat new password', 'Different-pw-2');
    click('Reset password');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The passwords do not match.'));
    expect(posts(client, '/auth/reset-password')).toHaveLength(0);
  });

  it('expired or used link (400) → invalid-link view with a way to request a new one', async () => {
    renderWithAuth(app, { client: anon({ 'POST /auth/reset-password': httpError(400) }), route });
    type('New password', 'Brand-new-pw-1');
    type('Repeat new password', 'Brand-new-pw-1');
    click('Reset password');
    expect(await screen.findByText('Invalid link')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute('href', '/forgot-password');
  });

  it('no token → incomplete-link view, no form', async () => {
    renderWithAuth(app, { client: anon(), route: '/reset-password' });
    expect(await screen.findByText('The link is incomplete. Request a new one.')).toBeInTheDocument();
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });
});
