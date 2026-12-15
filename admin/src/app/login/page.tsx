'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import {
  apiClient,
  getAdminToken,
  setAdminToken,
  setAdminUser,
  type AdminUserInfo,
} from '@/lib/apiClient';
import {
  looksLikePhone,
  normalizePhone,
  validateEmailOrPhone,
  validatePassword,
} from '@/lib/validators';
import {
  AdminConsoleBadge,
  AuthBackButton,
  AuthModeToggle,
  AuthPillButton,
  AuthPillField,
  EdgeBlobLogo,
  OtpDigitRow,
} from '@/components/auth/MobileLoginWidgets';
import { LoginShowcasePanel } from '@/components/auth/LoginShowcasePanel';

type AuthView = 'login' | 'otp-verify' | 'forgot';
type AlertTone = 'error' | 'info' | 'success';

interface BannerState {
  tone: AlertTone;
  text: string;
}

const REMEMBER_IDENTIFIER_KEY = 'lsd_admin_saved_identifier';

const ALERT_STYLES: Record<AlertTone, string> = {
  error: 'border-[#D84040]/25 bg-[#D84040]/10 text-[#D84040]',
  info: 'border-[#E1E4E7] bg-[#24272B]/[0.05] text-[#24272B]',
  success: 'border-[#23865B]/25 bg-[#23865B]/10 text-[#23865B]',
};

export default function LoginPage() {
  const router = useRouter();

  const [view, setView] = useState<AuthView>('login');
  const [useOtp, setUseOtp] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [otpTarget, setOtpTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');

  const [resetSent, setResetSent] = useState(false);
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [identifierError, setIdentifierError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getAdminToken()) {
      router.replace('/dashboard');
      return;
    }
    const saved = window.localStorage.getItem(REMEMBER_IDENTIFIER_KEY);
    if (saved) {
      setIdentifier(saved);
    }
  }, [router]);

  const phoneDetected = looksLikePhone(identifier);
  const normalizedPhone = phoneDetected ? normalizePhone(identifier) : '';
  const showQuick91Suffix = phoneDetected && !identifier.trim().startsWith('+');

  const resolveIdentifier = () => {
    const trimmed = identifier.trim();
    return looksLikePhone(trimmed) ? normalizePhone(trimmed) : trimmed;
  };

  const completeAdminAuth = (payload: {
    user: AdminUserInfo;
    tokens: { accessToken: string; refreshToken?: string };
  }) => {
    const role = payload.user?.role ?? '';
    const allowedRoles = ['SUPER_ADMIN', 'ADMIN', 'OPERATOR_ADMIN', 'COUNTER_STAFF'];
    if (!allowedRoles.includes(role)) {
      setBanner({
        tone: 'error',
        text: 'Administrator or Counter Desk role is required to access this console.',
      });
      return false;
    }

    if (rememberMe) {
      window.localStorage.setItem(REMEMBER_IDENTIFIER_KEY, resolveIdentifier());
    } else {
      window.localStorage.removeItem(REMEMBER_IDENTIFIER_KEY);
    }

    setAdminUser(payload.user);
    setAdminToken(payload.tokens.accessToken, payload.tokens.refreshToken);
    router.replace(role === 'COUNTER_STAFF' ? '/counter' : '/dashboard');
    return true;
  };

  const extractErrorMessage = (err: unknown, fallback: string) => {
    return (
      (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message || fallback
    );
  };

  const handlePrimarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const idErr = validateEmailOrPhone(identifier);
    setIdentifierError(idErr);
    if (idErr) return;

    const resolved = resolveIdentifier();

    if (useOtp) {
      setPasswordError(null);
      setLoading(true);
      try {
        const channel = resolved.includes('@') ? 'EMAIL' : 'PHONE';
        const res = await apiClient.post('/auth/send-otp', {
          target: resolved,
          channel,
          purpose: 'LOGIN',
        });
        const devOtp = res.data?.data?.devOtp as string | undefined;
        setOtpTarget(resolved);
        setOtpCode(devOtp ?? '');
        setView('otp-verify');
        if (devOtp) {
          setBanner({ tone: 'info', text: `Dev Mock OTP: ${devOtp}` });
        }
      } catch (err) {
        setBanner({
          tone: 'error',
          text: extractErrorMessage(err, 'Unable to send OTP'),
        });
      } finally {
        setLoading(false);
      }
      return;
    }

    const passErr = validatePassword(password);
    setPasswordError(passErr);
    if (passErr) return;

    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', {
        identifier: resolved,
        password,
      });
      completeAdminAuth(res.data.data);
    } catch (err) {
      setBanner({
        tone: 'error',
        text: extractErrorMessage(err, 'Sign in failed'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOtpVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (otpCode.trim().length < 6) {
      setBanner({ tone: 'error', text: 'Enter the 6-digit verification code' });
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login', {
        identifier: otpTarget,
        otp: otpCode.trim(),
      });
      completeAdminAuth(res.data.data);
    } catch (err) {
      setBanner({
        tone: 'error',
        text: extractErrorMessage(err, 'Invalid or expired OTP'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const idErr = validateEmailOrPhone(identifier);
    setIdentifierError(idErr);
    if (idErr) return;

    const resolved = resolveIdentifier();
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', {
        identifier: resolved,
      });
      const devOtp = res.data?.data?.devOtp as string | undefined;
      setResetSent(true);
      if (devOtp) {
        setResetOtp(devOtp);
      }
      setBanner({
        tone: 'success',
        text: devOtp ? `Reset OTP sent (Mock: ${devOtp})` : 'Reset OTP sent',
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        text: extractErrorMessage(err, 'Unable to send reset OTP'),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (resetOtp.trim().length < 6) {
      setBanner({ tone: 'error', text: 'Enter the 6-digit reset OTP' });
      return;
    }

    const passErr = validatePassword(newPassword);
    setPasswordError(passErr);
    if (passErr) return;

    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', {
        identifier: resolveIdentifier(),
        otp: resetOtp.trim(),
        newPassword,
      });
      setView('login');
      setUseOtp(false);
      setResetSent(false);
      setResetOtp('');
      setNewPassword('');
      setPassword('');
      setBanner({
        tone: 'success',
        text: 'Password updated! Sign in with your new password.',
      });
    } catch (err) {
      setBanner({
        tone: 'error',
        text: extractErrorMessage(err, 'Password reset failed'),
      });
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAdmin = () => {
    setView('login');
    setUseOtp(false);
    setIdentifier('admin@lsdtravels.com');
    setPassword('Admin@12345');
    setIdentifierError(null);
    setPasswordError(null);
    setBanner(null);
  };

  const renderBanner = () => {
    if (!banner) return null;
    return (
      <div
        className={`mb-4 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[13px] font-semibold ${ALERT_STYLES[banner.tone]}`}
        role="alert"
      >
        {banner.tone === 'error' ? (
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
        ) : banner.tone === 'success' ? (
          <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
        ) : (
          <Info size={17} className="mt-0.5 shrink-0" />
        )}
        <span>{banner.text}</span>
      </div>
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-3 py-5 sm:px-5 sm:py-7">
      <div className="grid w-full max-w-[430px] grid-cols-1 items-center gap-8 lg:max-w-[1020px] lg:grid-cols-[minmax(0,1fr)_430px] lg:gap-14">
        {/* Left side: Lottie animation showcase (cardless) */}
        <LoginShowcasePanel />

        {/* Right side: Bus mobile-inspired login form (cardless) */}
        <section className="animate-auth-enter order-1 flex flex-col items-center lg:order-2">
          <div className="w-full max-w-[430px] py-3">
            <div className="flex items-center justify-between pr-5">
              <EdgeBlobLogo label="LSD TRAVELS" />
              {view === 'login' ? (
                <AdminConsoleBadge />
              ) : (
                <AuthBackButton
                  onClick={() => {
                    setView('login');
                    setResetSent(false);
                    setBanner(null);
                    setPasswordError(null);
                  }}
                />
              )}
            </div>

            <div className="px-4 pt-5 sm:px-6">
              {view === 'login' && (
                <>
                  <h1 className="m-0 text-center font-display text-2xl font-bold text-[#24272B]">
                    Welcome back
                  </h1>
                  <p className="mx-auto mt-2 max-w-[320px] text-center text-sm leading-relaxed text-[#737980]">
                    Access fleet overview, schedules, and bookings by signing in.
                  </p>

                  <AuthModeToggle
                    useOtp={useOtp}
                    onChange={(val) => {
                      setUseOtp(val);
                      setBanner(null);
                      setPasswordError(null);
                    }}
                  />

                  {renderBanner()}

                  <form onSubmit={handlePrimarySubmit} noValidate>
                    <AuthPillField
                      id="admin-identifier"
                      label={useOtp ? 'Mobile or Email' : 'Email or Mobile'}
                      value={identifier}
                      onChange={(val) => {
                        setIdentifier(val);
                        if (identifierError) setIdentifierError(null);
                      }}
                      placeholder="name@email.com or 9876543210"
                      autoComplete="username"
                      showCountryPrefix={phoneDetected}
                      onCountryPrefixClick={() => {
                        if (normalizedPhone) setIdentifier(normalizedPhone);
                      }}
                      suffixAction={
                        showQuick91Suffix ? (
                          <button
                            type="button"
                            className="shrink-0 cursor-pointer rounded-full border-0 bg-transparent px-2 py-1.5 text-[13px] font-bold text-[#C62835]"
                            onClick={() => setIdentifier(normalizedPhone)}
                          >
                            +91
                          </button>
                        ) : null
                      }
                      helperText={
                        phoneDetected
                          ? `Suggested format: ${normalizedPhone}`
                          : useOtp
                            ? 'Tap +91 or enter 10-digit mobile / email'
                            : null
                      }
                      errorText={identifierError}
                    />

                    {!useOtp && (
                      <>
                        <AuthPillField
                          id="admin-password"
                          label="Password"
                          value={password}
                          onChange={(val) => {
                            setPassword(val);
                            if (passwordError) setPasswordError(null);
                          }}
                          placeholder="Enter your password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          errorText={passwordError}
                          suffixAction={
                            <button
                              type="button"
                              className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-1.5 text-[#737980] hover:text-[#24272B]"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                              {showPassword ? <Eye size={19} /> : <EyeOff size={19} />}
                            </button>
                          }
                        />

                        <div className="mx-0.5 mb-[18px] mt-1 flex items-center justify-between gap-2">
                          <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-[#737980]">
                            <input
                              type="checkbox"
                              className="h-[17px] w-[17px] cursor-pointer rounded-[5px] accent-[#C62835]"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                            />
                            <span>Remember me</span>
                          </label>

                          <button
                            type="button"
                            className="cursor-pointer border-0 bg-transparent px-1.5 py-1 text-[13px] font-semibold text-[#C62835] hover:underline"
                            onClick={() => {
                              setView('forgot');
                              setBanner(null);
                              setIdentifierError(null);
                              setPasswordError(null);
                            }}
                          >
                            Forgot password?
                          </button>
                        </div>
                      </>
                    )}

                    <div className={useOtp ? 'mt-[22px]' : ''}>
                      <AuthPillButton
                        label={useOtp ? 'Send OTP' : 'Sign in'}
                        loading={loading}
                      />
                    </div>
                  </form>
                </>
              )}

              {view === 'otp-verify' && (
                <>
                  <h1 className="m-0 text-center font-display text-2xl font-bold text-[#24272B]">
                    Verify OTP
                  </h1>
                  <p className="mx-auto mt-2 max-w-[320px] text-center text-sm leading-relaxed text-[#737980]">
                    Enter the 6-digit code sent to <strong>{otpTarget}</strong>.
                  </p>

                  <div className="h-[22px]" />
                  {renderBanner()}

                  <form onSubmit={handleOtpVerifySubmit}>
                    <OtpDigitRow value={otpCode} onChange={setOtpCode} />
                    <AuthPillButton label="Verify & Sign in" loading={loading} />
                  </form>
                </>
              )}

              {view === 'forgot' && (
                <>
                  <h1 className="m-0 text-center font-display text-2xl font-bold text-[#24272B]">
                    Reset Password
                  </h1>
                  <p className="mx-auto mt-2 max-w-[320px] text-center text-sm leading-relaxed text-[#737980]">
                    {resetSent
                      ? `Enter the OTP sent to ${resolveIdentifier()} and choose a new password.`
                      : 'Enter your admin email or mobile number to receive a reset OTP.'}
                  </p>

                  <div className="h-[22px]" />
                  {renderBanner()}

                  {!resetSent ? (
                    <form onSubmit={handleSendResetOtp} noValidate>
                      <AuthPillField
                        id="reset-identifier"
                        label="Email or Mobile"
                        value={identifier}
                        onChange={(val) => {
                          setIdentifier(val);
                          if (identifierError) setIdentifierError(null);
                        }}
                        placeholder="name@email.com or 9876543210"
                        showCountryPrefix={phoneDetected}
                        onCountryPrefixClick={() => {
                          if (normalizedPhone) setIdentifier(normalizedPhone);
                        }}
                        errorText={identifierError}
                      />
                      <AuthPillButton label="Send Reset OTP" loading={loading} />
                    </form>
                  ) : (
                    <form onSubmit={handleResetPasswordSubmit} noValidate>
                      <OtpDigitRow value={resetOtp} onChange={setResetOtp} />
                      <AuthPillField
                        id="reset-new-password"
                        label="New Password"
                        value={newPassword}
                        onChange={(val) => {
                          setNewPassword(val);
                          if (passwordError) setPasswordError(null);
                        }}
                        placeholder="Minimum 6 characters"
                        type={showNewPassword ? 'text' : 'password'}
                        errorText={passwordError}
                        suffixAction={
                          <button
                            type="button"
                            className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-1.5 text-[#737980] hover:text-[#24272B]"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                          >
                            {showNewPassword ? <Eye size={19} /> : <EyeOff size={19} />}
                          </button>
                        }
                      />
                      <AuthPillButton label="Update Password" loading={loading} />
                    </form>
                  )}
                </>
              )}
            </div>
          </div>

          {view === 'login' && (
            <div className="mt-3 text-center">
              <button
                type="button"
                className="cursor-pointer rounded-full border border-[#E1E4E7] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#555A60] transition hover:border-[#24272B] hover:text-[#24272B]"
                onClick={fillDemoAdmin}
              >
                Fill Demo Admin (admin@lsdtravels.com)
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
