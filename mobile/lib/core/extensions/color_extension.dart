import 'package:flutter/material.dart';

extension ColorExtension on Color {
  Color get textColor => computeLuminance() > 0.5 ? const Color(0xFF24272B) : Colors.white;
  Brightness get statusBarIconBrightness =>
      computeLuminance() > 0.5 ? Brightness.dark : Brightness.light;
}
