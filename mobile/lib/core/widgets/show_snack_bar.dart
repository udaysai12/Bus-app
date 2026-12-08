import 'dart:async';
import 'package:flutter/material.dart';
import '../../app/routes/route_names.dart';
import '../theme/app_colors.dart';

class ShowSnackBar {
  ShowSnackBar({
    required String text,
    Color backgroundColor = AppColors.primaryCharcoal,
    Color textColor = Colors.white,
    IconData? icon,
    Duration duration = const Duration(seconds: 3),
  }) {
    final overlay = AppRoutes.navigatorKey.currentState?.overlay;
    if (overlay == null) return;

    _currentEntry?.remove();
    _timer?.cancel();

    late OverlayEntry entry;
    entry = OverlayEntry(
      builder: (context) {
        final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
        return Positioned(
          left: 16,
          right: 16,
          bottom: bottomInset + 24,
          child: Material(
            color: Colors.transparent,
            child: TweenAnimationBuilder<double>(
              tween: Tween(begin: 0.0, end: 1.0),
              duration: const Duration(milliseconds: 220),
              builder: (context, value, child) {
                return Opacity(
                  opacity: value,
                  child: Transform.translate(
                    offset: Offset(0, 16 * (1 - value)),
                    child: child,
                  ),
                );
              },
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  color: backgroundColor,
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x33000000),
                      blurRadius: 12,
                      offset: Offset(0, 6),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    if (icon != null) ...[
                      Icon(icon, color: textColor, size: 20),
                      const SizedBox(width: 10),
                    ],
                    Expanded(
                      child: Text(
                        text,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: textColor,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                    GestureDetector(
                      onTap: () {
                        entry.remove();
                        if (_currentEntry == entry) _currentEntry = null;
                      },
                      child: Icon(Icons.close, color: textColor.withValues(alpha: 0.8), size: 18),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );

    _currentEntry = entry;
    overlay.insert(entry);
    _timer = Timer(duration, () {
      if (_currentEntry == entry) {
        entry.remove();
        _currentEntry = null;
      }
    });
  }

  static OverlayEntry? _currentEntry;
  static Timer? _timer;

  static void success(String text) => ShowSnackBar(
        text: text,
        backgroundColor: AppColors.success,
        icon: Icons.check_circle_outline,
      );

  static void error(String text) => ShowSnackBar(
        text: text,
        backgroundColor: AppColors.error,
        icon: Icons.error_outline,
      );

  static void warning(String text, {Duration duration = const Duration(seconds: 4)}) =>
      ShowSnackBar(
        text: text,
        backgroundColor: AppColors.primaryCharcoal,
        icon: Icons.hourglass_top_rounded,
        duration: duration,
      );

  static void info(String text) => ShowSnackBar(
        text: text,
        backgroundColor: AppColors.primaryCharcoal,
        icon: Icons.info_outline,
      );
}
