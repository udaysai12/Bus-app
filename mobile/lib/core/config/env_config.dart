class EnvConfig {
  const EnvConfig._();

  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://bus-app-8xz6.onrender.com/api/v1',
  );

  static const String socketUrl = String.fromEnvironment(
    'SOCKET_URL',
    defaultValue: 'https://bus-app-8xz6.onrender.com',
  );

  static const String appName = 'LSD Travels';
  static const String tagline = 'Signature Luxury Coach Travel';
  static const bool isProd = bool.fromEnvironment('IS_PROD', defaultValue: false);
}
