import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class LocalStorageService {
  LocalStorageService();

  static const String _onboardingKey = 'lsd_onboarding_done';
  static const String _recentSearchesKey = 'lsd_recent_searches';
  static const String _darkModeKey = 'lsd_dark_mode';
  static const String _languageKey = 'lsd_language';

  Future<SharedPreferences> get _prefs => SharedPreferences.getInstance();

  Future<bool> isOnboardingDone() async => (await _prefs).getBool(_onboardingKey) ?? false;

  Future<void> setOnboardingDone() async => (await _prefs).setBool(_onboardingKey, true);

  Future<bool> isDarkMode() async => (await _prefs).getBool(_darkModeKey) ?? false;

  Future<void> setDarkMode(bool enabled) async => (await _prefs).setBool(_darkModeKey, enabled);

  Future<String> getPreferredLanguage() async =>
      (await _prefs).getString(_languageKey) ?? 'en';

  Future<void> setPreferredLanguage(String code) async =>
      (await _prefs).setString(_languageKey, code);

  Future<List<Map<String, dynamic>>> getRecentSearches() async {
    final raw = (await _prefs).getString(_recentSearchesKey);
    if (raw == null || raw.isEmpty) return [];
    final decoded = jsonDecode(raw) as List<dynamic>;
    return decoded.cast<Map<String, dynamic>>();
  }

  Future<void> saveRecentSearch(Map<String, dynamic> search) async {
    final list = await getRecentSearches();
    list.removeWhere(
      (item) =>
          item['originCityId'] == search['originCityId'] &&
          item['destinationCityId'] == search['destinationCityId'],
    );
    list.insert(0, search);
    final trimmed = list.take(6).toList();
    await (await _prefs).setString(_recentSearchesKey, jsonEncode(trimmed));
  }
}
