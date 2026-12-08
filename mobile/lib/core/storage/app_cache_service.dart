import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class _MemoryCacheEntry {
  const _MemoryCacheEntry({
    required this.data,
    required this.expiresAtMs,
  });

  final dynamic data;
  final int expiresAtMs;

  bool get isExpired => DateTime.now().millisecondsSinceEpoch > expiresAtMs;
}

class AppCacheService {
  AppCacheService({Future<SharedPreferences> Function()? prefsProvider})
      : _prefsProvider = prefsProvider ?? SharedPreferences.getInstance;

  static const String _diskPrefix = 'lsd_cache_';
  static const int _maxMemoryEntries = 60;
  static const List<String> _userScopedPrefixes = [
    'user_me',
    'bookings_',
    'passengers_',
    'notifications_',
  ];

  final Future<SharedPreferences> Function() _prefsProvider;
  final Map<String, _MemoryCacheEntry> _memory = {};

  Future<dynamic> get(String key, {bool allowExpired = false}) async {
    final mem = _memory[key];
    if (mem != null) {
      if (!mem.isExpired || allowExpired) {
        return mem.data;
      }
      _memory.remove(key);
    }

    try {
      final prefs = await _prefsProvider();
      final raw = prefs.getString('$_diskPrefix$key');
      if (raw == null || raw.isEmpty) return null;

      final decoded = jsonDecode(raw);
      if (decoded is! Map<String, dynamic>) {
        await prefs.remove('$_diskPrefix$key');
        return null;
      }

      final expiresAtMs = (decoded['expiresAt'] as num?)?.toInt() ?? 0;
      final data = decoded['data'];
      final expired = DateTime.now().millisecondsSinceEpoch > expiresAtMs;
      if (expired && !allowExpired) {
        await prefs.remove('$_diskPrefix$key');
        return null;
      }

      _putMemory(key, data, expiresAtMs);
      return data;
    } catch (_) {
      return null;
    }
  }

  Future<void> set(
    String key,
    dynamic data, {
    Duration ttl = const Duration(minutes: 5),
    bool persist = true,
  }) async {
    final expiresAtMs = DateTime.now().add(ttl).millisecondsSinceEpoch;
    _putMemory(key, data, expiresAtMs);

    if (!persist) return;
    try {
      final prefs = await _prefsProvider();
      final payload = jsonEncode({'expiresAt': expiresAtMs, 'data': data});
      await prefs.setString('$_diskPrefix$key', payload);
    } catch (_) {
      // Best-effort disk persistence; L1 in-memory cache already updated.
    }
  }

  Future<void> invalidate(String key) async {
    _memory.remove(key);
    try {
      final prefs = await _prefsProvider();
      await prefs.remove('$_diskPrefix$key');
    } catch (_) {}
  }

  Future<void> invalidatePrefix(String prefix) async {
    _memory.removeWhere((k, _) => k.startsWith(prefix));
    try {
      final prefs = await _prefsProvider();
      final fullPrefix = '$_diskPrefix$prefix';
      for (final key in prefs.getKeys().toList()) {
        if (key.startsWith(fullPrefix)) {
          await prefs.remove(key);
        }
      }
    } catch (_) {}
  }

  Future<void> clearUserScoped() async {
    for (final prefix in _userScopedPrefixes) {
      await invalidatePrefix(prefix);
    }
  }

  Future<void> clearAll() async {
    _memory.clear();
    try {
      final prefs = await _prefsProvider();
      for (final key in prefs.getKeys().toList()) {
        if (key.startsWith(_diskPrefix)) {
          await prefs.remove(key);
        }
      }
    } catch (_) {}
  }

  void _putMemory(String key, dynamic data, int expiresAtMs) {
    if (_memory.length >= _maxMemoryEntries && !_memory.containsKey(key)) {
      _memory.remove(_memory.keys.first);
    }
    _memory[key] = _MemoryCacheEntry(data: data, expiresAtMs: expiresAtMs);
  }
}
