abstract final class AppValidators {
  static String? requiredField(String? value, [String label = 'Field']) {
    if (value == null || value.trim().isEmpty) {
      return '$label is required';
    }
    return null;
  }

  static String? email(String? value) {
    if (value == null || value.trim().isEmpty) return 'Email is required';
    final reg = RegExp(r'^[\w\.-]+@[\w\.-]+\.\w{2,}$');
    if (!reg.hasMatch(value.trim())) return 'Enter a valid email address';
    return null;
  }

  /// Strips spaces/dashes and normalizes 10-digit Indian numbers to `+91XXXXXXXXXX`.
  static String normalizePhone(String raw) {
    final cleaned = raw.trim().replaceAll(RegExp(r'[\s\-()]'), '');
    if (RegExp(r'^[6-9]\d{9}$').hasMatch(cleaned)) {
      return '+91$cleaned';
    }
    if (RegExp(r'^0[6-9]\d{9}$').hasMatch(cleaned)) {
      return '+91${cleaned.substring(1)}';
    }
    if (RegExp(r'^91[6-9]\d{9}$').hasMatch(cleaned)) {
      return '+$cleaned';
    }
    return cleaned;
  }

  static bool looksLikePhone(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty || trimmed.contains('@')) return false;
    return RegExp(r'^[\d\s+\-()]+$').hasMatch(trimmed);
  }

  static String? phone(String? value) {
    if (value == null || value.trim().isEmpty) return 'Mobile number is required';
    final normalized = normalizePhone(value);
    final reg = RegExp(r'^\+?[1-9]\d{9,14}$');
    if (!reg.hasMatch(normalized)) {
      return 'Use +91 followed by 10 digits (e.g. +919876543210)';
    }
    return null;
  }

  static String? emailOrPhone(String? value) {
    if (value == null || value.trim().isEmpty) {
      return 'Email or mobile number is required';
    }
    final trimmed = value.trim();
    if (trimmed.contains('@')) return email(trimmed);
    if (looksLikePhone(trimmed)) return phone(trimmed);
    return 'Enter a valid email or +91 10-digit mobile number';
  }

  static String? password(String? value) {
    if (value == null || value.length < 6) {
      return 'Password must be at least 6 characters';
    }
    return null;
  }

  static String? age(String? value) {
    final parsed = int.tryParse((value ?? '').trim());
    if (parsed == null || parsed < 1 || parsed > 120) {
      return 'Enter valid age (1–120)';
    }
    return null;
  }
}
