import 'package:flutter/material.dart';

extension ContextExtension on BuildContext {
  ThemeData get theme => Theme.of(this);
  ColorScheme get colors => Theme.of(this).colorScheme;
  TextTheme get textTheme => Theme.of(this).textTheme;
  Size get sizeOf => MediaQuery.sizeOf(this);
  double get bottomPadding => MediaQuery.viewInsetsOf(this).bottom;
  bool get isDarkMode => Theme.of(this).brightness == Brightness.dark;
}
