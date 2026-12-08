class EnvConfig {
  const EnvConfig._();

  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'https://5z3nxr3m-4000.inc1.devtunnels.ms/api/v1',
  );

  static const String socketUrl = String.fromEnvironment(
    'SOCKET_URL',
    defaultValue: 'https://5z3nxr3m-4000.inc1.devtunnels.ms',
  );

  static const String appName = 'LSD Travels';
  static const String tagline = 'Signature Luxury Coach Travel';
  static const bool isProd = bool.fromEnvironment('IS_PROD', defaultValue: false);
}
