import 'package:intl/intl.dart';

extension DateTimeExtension on DateTime {
  DateTime get normalize => DateTime(year, month, day);

  String get formattedDate => DateFormat('d MMM yyyy').format(toLocal());
  String get formattedDayDate => DateFormat('EEE, d MMM').format(toLocal());
  String get formattedTime => DateFormat('hh:mm a').format(toLocal());
  String get apiDate => DateFormat('yyyy-MM-dd').format(toLocal());
}
