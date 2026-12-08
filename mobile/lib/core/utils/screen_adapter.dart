import 'package:flutter/material.dart';

class ScreenAdapter {
  const ScreenAdapter._();

  static const double _designWidth = 375.0;
  static const double _designHeight = 812.0;

  static double rw(BuildContext context, double value) {
    final width = MediaQuery.sizeOf(context).width.clamp(320.0, 500.0);
    return value * (width / _designWidth);
  }

  static double rh(BuildContext context, double value) {
    final height = MediaQuery.sizeOf(context).height.clamp(568.0, 960.0);
    return value * (height / _designHeight);
  }

  static double rsp(BuildContext context, double size) {
    final width = MediaQuery.sizeOf(context).width.clamp(320.0, 480.0);
    return (size * (width / _designWidth)).clamp(size * 0.85, size * 1.15);
  }
}

extension ResponsiveContextExtension on BuildContext {
  double rw(double value) => ScreenAdapter.rw(this, value);
  double rh(double value) => ScreenAdapter.rh(this, value);
  double rsp(double size) => ScreenAdapter.rsp(this, size);

  T responsive<T>({required T compact, required T standard, T? tablet}) {
    final width = MediaQuery.sizeOf(this).width;
    if (width >= 600 && tablet != null) return tablet;
    if (width < 360) return compact;
    return standard;
  }
}
