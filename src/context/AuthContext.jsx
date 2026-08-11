/* oxlint-disable react/only-export-components */
import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import authService from '../services/authService';

const ROLE_DASHBOARD_MAP = {
  employee: '/app/dashboard/employee',
  host: '/app/dashboard/host',
  admin: '/app/dashboard/admin',
  hr: '/app/dashboard/hr',
  manager: '/app/dashboard/manager',
  executive: '/app/dashboard/executive',
  ceo: '/app/dashboard/ceo',
};

// SSO providers remain a UI-only demo: wiring these up for real requires
// registering OAuth apps with each provider (Google, Microsoft, Okta, etc.)
// and is a separate integration project, not something fixable from here.
export const SSO_PROVIDERS = {
  Google: { email: 'user@gmail.com', label: 'Google' },
  GitHub: { email: 'user@github.com', label: 'GitHub' },
  Microsoft: { email: 'user@outlook.com', label: 'Microsoft' },
  Okta: { email: 'user@okta.com', label: 'Okta' },
  'Azure AD': { email: 'user@azure.com', label: 'Azure AD' },
  'SAML SSO': { email: 'user@enterprise.com', label: 'SAML SSO' },
  PingOne: { email: 'user@pingone.com', label: 'PingOne' },
  OneLogin: { email: 'user@onelogin.com', label: 'OneLogin' },
  Auth0: { email: 'user@auth0.com', label: 'Auth0' },
  'Network SSO': { email: 'user@corpnet.com', label: 'Network SSO' },
};

function loadPersistedAuth() {
  try {
    const stored = localStorage.getItem('connectly-auth');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && parsed.user) {
        return parsed.user;
      }
    }
  } catch {}
  return null;
}

function isVerified() {
  try {
    const stored = localStorage.getItem('connectly-auth');
    if (stored) {
      const parsed = JSON.parse(stored);
      return !!parsed.verified;
    }
  } catch {}
  return false;
}

const AuthContext = createContext();

function notifyAuthChanged() {
  try {
    window.dispatchEvent(new Event('connectly-auth-changed'));
  } catch {
    // noop
  }
}

function persistAuth(patch) {
  try {
    const stored = localStorage.getItem('connectly-auth');
    const parsed = stored ? JSON.parse(stored) : {};
    localStorage.setItem('connectly-auth', JSON.stringify({ ...parsed, ...patch }));
  } catch {
    localStorage.setItem('connectly-auth', JSON.stringify(patch));
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadPersistedAuth);
  const [isAuthenticated, setIsAuthenticated] = useState(!!loadPersistedAuth());
  const [isVerifiedState, setIsVerifiedState] = useState(isVerified);

  useEffect(() => {
    if (user) {
      persistAuth({ user, rememberMe: true, verified: isVerifiedState });
    }
  }, [user, isVerifiedState]);

  // Real login against the MySQL-backed backend. The API always requires an
  // OTP step after a valid password (see backend authController), matching
  // the existing login -> OTP -> 2FA -> dashboard flow in the UI.
  const login = useCallback(async (email, password, rememberMe = false) => {
    try {
      const data = await authService.login(email, password);
      setUser(data.user);
      setIsAuthenticated(true);
      setIsVerifiedState(false); // must still pass OTP + 2FA
      persistAuth({ user: data.user, rememberMe, verified: false, onboardingComplete: true });
      notifyAuthChanged();
      // devOtp is only ever sent by the backend outside production (see authController.js)
      return { success: true, user: data.user, redirect: data.redirect || '/auth/otp-verification', devOtp: data.devOtp };
    } catch (err) {
      return { success: false, error: err.message || 'Invalid credentials' };
    }
  }, []);

  const verifyOtp = useCallback(async (email, code) => {
    try {
      await authService.verifyOTP(email, code);
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Incorrect code' };
    }
  }, []);

  const resendOtp = useCallback(async () => {
    try {
      const data = await authService.resendOtp();
      return { success: true, devOtp: data.devOtp };
    } catch (err) {
      return { success: false, error: err.message || 'Could not resend code' };
    }
  }, []);

  const verify2FA = useCallback(async (code) => {
    try {
      await authService.verify2FA(code);
      setIsVerifiedState(true);
      persistAuth({ verified: true });
      notifyAuthChanged();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Verification failed' };
    }
  }, []);

  // Retained for the signup page's "click the link we emailed you" demo step.
  // No backend call needed: signup already creates the real DB row up front.
  const verifyEmail = useCallback(() => {}, []);

  // SSO stays a UI-only demo (see note on SSO_PROVIDERS above) — it never
  // touches the database and just simulates a successful provider round-trip.
  const ssoLogin = useCallback((provider) => {
    const meta = SSO_PROVIDERS[provider];
    const email = meta ? meta.email : `user@${provider.toLowerCase().replace(/\s+/g, '')}.com`;
    return { success: false, error: `${provider} SSO isn't connected to a real identity provider yet — use email/password to create a real account.`, email };
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setIsAuthenticated(false);
    setIsVerifiedState(false);
    authService.logout();
    notifyAuthChanged();
  }, []);

  // Real signup against the MySQL-backed backend — creates an actual `users` row.
  const register = useCallback(async (data) => {
    try {
      const res = await authService.signup({
        name: data.name,
        email: data.email,
        password: data.password,
        department: data.department || 'General',
        role: data.role || 'employee',
        title: data.title || 'Team Member',
      });
      return { success: true, user: res.user, redirect: '/auth/login' };
    } catch (err) {
      return { success: false, error: err.message || 'Registration failed' };
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isVerified: isVerifiedState, verify2FA, verifyOtp, resendOtp, verifyEmail, ssoLogin, login, logout, register, setUser, ROLE_DASHBOARD_MAP }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
