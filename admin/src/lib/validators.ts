export function looksLikePhone(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.includes('@')) return false;
  if (/^[a-zA-Z]/.test(value)) return false;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 6 && /^[\d\s+\-()]+$/.test(value);
}

export function normalizePhone(raw: string): string {
  const value = raw.trim();
  const digits = value.replace(/\D/g, '');
  if (value.startsWith('+')) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return digits ? `+${digits}` : value;
}

export function validateEmailOrPhone(raw: string): string | null {
  const value = raw.trim();
  if (!value) return 'Enter your email or mobile number';
  if (value.includes('@')) {
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRe.test(value) ? null : 'Enter a valid email address';
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return 'Enter a valid email or 10-digit mobile number';
  }
  return null;
}

export function validatePassword(raw: string): string | null {
  if (!raw) return 'Enter your password';
  if (raw.length < 6) return 'Password must be at least 6 characters';
  return null;
}

