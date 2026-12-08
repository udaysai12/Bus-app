import 'package:intl/intl.dart';

abstract final class AppFormatters {
  static final NumberFormat _inr = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 0,
  );

  static String currency(num amount) => _inr.format(amount);

  static String currencyExact(num amount) =>
      NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 2).format(amount);

  static String duration(int totalMinutes) {
    final hrs = totalMinutes ~/ 60;
    final mins = totalMinutes % 60;
    return '${hrs}h ${mins.toString().padLeft(2, '0')}m';
  }
}
