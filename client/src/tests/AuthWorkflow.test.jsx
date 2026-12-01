import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { ThemeProvider } from '../context/ThemeContext';
import { LoginPage } from '../pages/LoginPage/LoginPage';
import { RegisterPage } from '../pages/RegisterPage/RegisterPage';
import { ProtectedRoute } from '../components/common/ProtectedRoute/ProtectedRoute';
import { AdminRoute } from '../components/common/AdminRoute/AdminRoute';
import { UserAvatar } from '../components/common/Avatar/UserAvatar';
import { Navbar } from '../components/common/Navbar/Navbar';
import { authService } from '../services/authService';
import { ApiError } from '../services/api';

vi.mock('../services/authService', () => ({
  authService: {
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn(),
    verifyAdminAccess: vi.fn()
  }
}));

function renderAuthApp({ initialEntries = ['/login'], autoRestore = false, initialUser = null } = {}) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider initialUser={initialUser} autoRestore={autoRestore}>
          <MemoryRouter initialEntries={initialEntries}>
            <Navbar />
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <div>Protected Dashboard Content</div>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <div>Admin Control Center</div>
                  </AdminRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Phase 04: End-to-End Frontend Authentication Flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage?.clear();
    window.sessionStorage?.clear();
  });

  describe('User Registration Workflow', () => {
    it('validates all registration fields and password confirmation client-side', () => {
      renderAuthApp({ initialEntries: ['/register'] });

      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      expect(screen.getByText(/Full name is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Username is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Email address is required/i)).toBeInTheDocument();
      expect(screen.getByText(/Password is required/i)).toBeInTheDocument();
      expect(screen.getByText(/You must agree to the Terms of Service/i)).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Ada Lovelace' } });
      fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'ada' } });
      fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'ada@example.com' } });
      fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Password123!' } });
      fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Mismatch123!' } });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
      expect(authService.register).not.toHaveBeenCalled();
    });

    it('registers a new user, redirects to dashboard, and never stores password in storage', async () => {
      authService.register.mockResolvedValueOnce({
        user: {
          _id: 'u1',
          name: 'Ada Lovelace',
          username: 'adalovelace',
          email: 'ada@example.com',
          role: 'user',
          avatar: ''
        }
      });

      renderAuthApp({ initialEntries: ['/register'] });

      fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Ada Lovelace' } });
      fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'adalovelace' } });
      fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'ada@example.com' } });
      fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'SuperSecret123!' } });
      fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'SuperSecret123!' } });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      await waitFor(() => {
        expect(authService.register).toHaveBeenCalledWith({
          name: 'Ada Lovelace',
          username: 'adalovelace',
          email: 'ada@example.com',
          password: 'SuperSecret123!'
        });
      });

      expect(await screen.findByText('Protected Dashboard Content')).toBeInTheDocument();
      const localDump = JSON.stringify(Object.keys(window.localStorage || {}).map((k) => window.localStorage.getItem(k)));
      const sessionDump = JSON.stringify(Object.keys(window.sessionStorage || {}).map((k) => window.sessionStorage.getItem(k)));
      expect(localDump).not.toContain('SuperSecret123!');
      expect(sessionDump).not.toContain('SuperSecret123!');
    });

    it('surfaces server duplicate email conflicts accurately', async () => {
      authService.register.mockRejectedValueOnce(
        new ApiError('Email is already registered', 409, 'DUPLICATE_EMAIL')
      );

      renderAuthApp({ initialEntries: ['/register'] });

      fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Ada' } });
      fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'ada_coder' } });
      fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'ada@example.com' } });
      fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'Password123!' } });
      fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Password123!' } });
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

      expect(await screen.findByText(/Email address is already in use/i)).toBeInTheDocument();
      expect(screen.getByText(/This email address is already registered/i)).toBeInTheDocument();
    });
  });

  describe('User Login & Remember Me Workflow', () => {
    it('supports password visibility toggle and rememberMe state during login', async () => {
      authService.login.mockResolvedValueOnce({
        user: { _id: 'u1', name: 'Ada', username: 'ada', email: 'ada@example.com', role: 'user' }
      });

      renderAuthApp({ initialEntries: ['/login'] });

      const passwordInput = screen.getByLabelText(/^Password$/i);
      expect(passwordInput).toHaveAttribute('type', 'password');

      const toggleBtn = screen.getByRole('button', { name: /Reveal secret value/i });
      fireEvent.click(toggleBtn);
      expect(passwordInput).toHaveAttribute('type', 'text');

      fireEvent.change(screen.getByLabelText(/Email or Username/i), { target: { value: 'ada@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'Password123!' } });

      // Uncheck Remember me
      const rememberCheckbox = screen.getByRole('checkbox', { name: /Remember me/i });
      fireEvent.click(rememberCheckbox);

      fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

      await waitFor(() => {
        expect(authService.login).toHaveBeenCalledWith({
          email: 'ada@example.com',
          password: 'Password123!',
          rememberMe: false
        });
      });

      expect(await screen.findByText('Protected Dashboard Content')).toBeInTheDocument();
    });

    it('displays generic error alert on failed login credentials', async () => {
      authService.login.mockRejectedValueOnce(
        new ApiError('Invalid email or password', 401, 'INVALID_CREDENTIALS')
      );

      renderAuthApp({ initialEntries: ['/login'] });

      fireEvent.change(screen.getByLabelText(/Email or Username/i), { target: { value: 'ada@example.com' } });
      fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'WrongPass!' } });
      fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/Invalid email or password/i);
    });
  });

  describe('Session Persistence, Logout & Unauthorized Access Handling', () => {
    it('shows session loading state while restoring session and renders protected route on success', async () => {
      let resolveSession;
      authService.getCurrentUser.mockImplementationOnce(
        () => new Promise((resolve) => { resolveSession = resolve; })
      );

      renderAuthApp({ initialEntries: ['/dashboard'], autoRestore: true });

      expect(screen.getByText(/Verifying session.../i)).toBeInTheDocument();

      resolveSession({ _id: 'u1', name: 'Ada', username: 'ada', role: 'user' });

      expect(await screen.findByText('Protected Dashboard Content')).toBeInTheDocument();
    });

    it('shows Session Expired prompt when backend reports expired or revoked session', async () => {
      authService.getCurrentUser.mockRejectedValueOnce(
        new ApiError('Session expired', 401, 'SESSION_EXPIRED')
      );

      renderAuthApp({ initialEntries: ['/dashboard'], autoRestore: true });

      expect(await screen.findByText('Session Expired')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Sign In Again/i })).toBeInTheDocument();
    });

    it('blocks unauthenticated user on ProtectedRoute and allows logout flow', async () => {
      authService.logout.mockResolvedValueOnce();

      renderAuthApp({
        initialEntries: ['/dashboard'],
        initialUser: { _id: 'u1', name: 'Ada', username: 'ada', role: 'user' }
      });

      expect(screen.getByText('Protected Dashboard Content')).toBeInTheDocument();

      // Click sign out in Navbar
      const signOutBtn = screen.getByRole('button', { name: /Sign out/i });
      fireEvent.click(signOutBtn);

      await waitFor(() => {
        expect(authService.logout).toHaveBeenCalledTimes(1);
      });

      expect(await screen.findByText('Authentication Required')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Log in/i })).toBeInTheDocument();
    });

    it('enforces role-based authorization on AdminRoute (403 for user, allowed for admin)', () => {
      const { unmount } = renderAuthApp({
        initialEntries: ['/admin'],
        initialUser: { _id: 'u1', name: 'Regular User', username: 'user1', role: 'user' }
      });

      expect(screen.getByText('403 — Access Denied')).toBeInTheDocument();
      expect(screen.queryByText('Admin Control Center')).not.toBeInTheDocument();
      unmount();

      renderAuthApp({
        initialEntries: ['/admin'],
        initialUser: { _id: 'a1', name: 'Admin User', username: 'admin1', role: 'admin' }
      });

      expect(screen.getByText('Admin Control Center')).toBeInTheDocument();
    });

    it('redirects authenticated users away from /login and /register', () => {
      renderAuthApp({
        initialEntries: ['/login'],
        initialUser: { _id: 'u1', name: 'Ada', username: 'ada', role: 'user' }
      });

      expect(screen.getByText('Protected Dashboard Content')).toBeInTheDocument();
    });

    it('sanitizes unsafe avatar URLs (javascript:, //protocol-relative) in UserAvatar to prevent XSS', () => {
      const { container, rerender } = render(
        <UserAvatar src="javascript:alert(1)" name="Alice" username="alice" />
      );
      expect(container.querySelector('img')).toBeNull();
      expect(screen.getByText('A')).toBeInTheDocument();

      rerender(<UserAvatar src="//evil.example.com/a.png" name="Alice" username="alice" />);
      expect(container.querySelector('img')).toBeNull();

      rerender(<UserAvatar src="https://example.com/avatar.png" name="Alice" username="alice" />);
      const img = container.querySelector('img');
      expect(img).not.toBeNull();
      expect(img.getAttribute('src')).toBe('https://example.com/avatar.png');
    });
  });
});
