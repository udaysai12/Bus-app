import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

enum OnboardingSlideType { dateAndTime, destination, bookBus }

class OnboardingWaveBackground extends StatelessWidget {
  const OnboardingWaveBackground({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Positioned.fill(
          child: CustomPaint(painter: _WaveBackdropPainter()),
        ),
        child,
      ],
    );
  }
}

class OnboardingArtwork extends StatelessWidget {
  const OnboardingArtwork({
    super.key,
    required this.type,
    this.maxHeight = 230,
  });

  final OnboardingSlideType type;
  final double maxHeight;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: maxHeight,
      width: (maxHeight * 1.22).clamp(160.0, 280.0),
      child: CustomPaint(
        painter: switch (type) {
          OnboardingSlideType.dateAndTime => _DateCalendarPainter(),
          OnboardingSlideType.destination => _DestinationBridgePainter(),
          OnboardingSlideType.bookBus => _BusTicketPainter(),
        },
      ),
    );
  }
}

class _WaveBackdropPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    canvas.drawRect(Offset.zero & size, Paint()..color = Colors.white);

    // Subtle top-left soft silver sheen
    final topOval = Path()
      ..moveTo(0, 0)
      ..lineTo(w * 0.42, 0)
      ..quadraticBezierTo(w * 0.48, h * 0.22, 0, h * 0.34)
      ..close();
    canvas.drawPath(
      topOval,
      Paint()..color = AppColors.background.withValues(alpha: 0.75),
    );

    // Soft wave layer 1 (Light Background #F3F4F5)
    final wave1 = Path()
      ..moveTo(0, h * 0.62)
      ..quadraticBezierTo(w * 0.24, h * 0.54, w * 0.52, h * 0.62)
      ..quadraticBezierTo(w * 0.80, h * 0.70, w, h * 0.60)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(wave1, Paint()..color = AppColors.background);

    // Soft wave layer 2 (Light Silver subtle tint)
    final wave2 = Path()
      ..moveTo(0, h * 0.74)
      ..quadraticBezierTo(w * 0.28, h * 0.66, w * 0.58, h * 0.75)
      ..quadraticBezierTo(w * 0.84, h * 0.82, w, h * 0.72)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      wave2,
      Paint()..color = AppColors.lightSilver.withValues(alpha: 0.45),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

void _drawCenterBlob(Canvas canvas, Size size) {
  final w = size.width;
  final h = size.height;
  final blob = Path()
    ..moveTo(w * 0.32, h * 0.16)
    ..cubicTo(w * 0.56, h * 0.04, w * 0.94, h * 0.14, w * 0.92, h * 0.46)
    ..cubicTo(w * 0.90, h * 0.78, w * 0.54, h * 0.90, w * 0.26, h * 0.82)
    ..cubicTo(w * 0.08, h * 0.76, w * 0.12, h * 0.28, w * 0.32, h * 0.16)
    ..close();

  canvas.drawPath(
    blob,
    Paint()..color = AppColors.lightSilver.withValues(alpha: 0.48),
  );

  // Subtle decorative motion lines & sparkles
  final accentLine = Paint()
    ..color = AppColors.accentRed.withValues(alpha: 0.22)
    ..strokeWidth = 2.5
    ..strokeCap = StrokeCap.round;
  canvas.drawLine(Offset(w * 0.06, h * 0.62), Offset(w * 0.20, h * 0.62), accentLine);
  canvas.drawLine(Offset(w * 0.76, h * 0.30), Offset(w * 0.92, h * 0.30), accentLine);

  final dotPaint = Paint()..color = AppColors.silverGrey.withValues(alpha: 0.6);
  canvas.drawCircle(Offset(w * 0.16, h * 0.24), 3, dotPaint);
  canvas.drawCircle(Offset(w * 0.84, h * 0.70), 3.5, dotPaint);
  canvas.drawCircle(Offset(w * 0.24, h * 0.86), 2.5, Paint()..color = AppColors.accentRed.withValues(alpha: 0.45));
}

Paint _strokePaint([double width = 2.0, Color color = AppColors.primaryCharcoal]) {
  return Paint()
    ..color = color
    ..style = PaintingStyle.stroke
    ..strokeWidth = width
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round;
}

class _DateCalendarPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    _drawCenterBlob(canvas, size);
    final w = size.width;
    final h = size.height;
    final stroke = _strokePaint(2.1);

    // Calendar body
    final calRect = RRect.fromLTRBR(w * 0.24, h * 0.22, w * 0.68, h * 0.70, const Radius.circular(14));
    canvas.drawRRect(calRect, Paint()..color = Colors.white);
    canvas.drawRRect(calRect, stroke);

    // Header divider & rings
    canvas.drawLine(Offset(w * 0.24, h * 0.34), Offset(w * 0.68, h * 0.34), stroke);
    for (final rx in [0.34, 0.46, 0.58]) {
      canvas.drawLine(Offset(w * rx, h * 0.17), Offset(w * rx, h * 0.27), stroke);
    }

    // Calendar date circles & selected Accent Red tile
    for (int r = 0; r < 3; r++) {
      for (int c = 0; c < 4; c++) {
        final cx = w * (0.31 + c * 0.095);
        final cy = h * (0.43 + r * 0.095);
        if (r == 2 && c == 2) {
          final box = RRect.fromRectAndRadius(
            Rect.fromCenter(center: Offset(cx, cy), width: 18, height: 18),
            const Radius.circular(4),
          );
          canvas.drawRRect(box, Paint()..color = AppColors.accentRed.withValues(alpha: 0.18));
          canvas.drawRRect(box, _strokePaint(2.0, AppColors.accentRed));
          canvas.drawCircle(Offset(cx, cy), 3.2, Paint()..color = AppColors.accentRed);
        } else {
          canvas.drawCircle(Offset(cx, cy), 3.0, _strokePaint(1.6));
        }
      }
    }

    // Overlapping alarm clock bottom-right
    final clockCenter = Offset(w * 0.70, h * 0.63);
    canvas.drawCircle(clockCenter, 26, Paint()..color = Colors.white);
    canvas.drawCircle(clockCenter, 26, stroke);
    canvas.drawLine(clockCenter, Offset(clockCenter.dx, clockCenter.dy - 14), stroke);
    canvas.drawLine(clockCenter, Offset(clockCenter.dx + 10, clockCenter.dy + 4),
        _strokePaint(2.0, AppColors.accentRed));
    canvas.drawArc(Rect.fromCircle(center: clockCenter, radius: 31), -2.6, 0.7, false, stroke);
    canvas.drawArc(Rect.fromCircle(center: clockCenter, radius: 31), -1.2, 0.7, false, stroke);

    // Stylized tapping hand bottom-left
    final handPath = Path()
      ..moveTo(w * 0.22, h * 0.84)
      ..lineTo(w * 0.30, h * 0.70)
      ..lineTo(w * 0.35, h * 0.74)
      ..lineTo(w * 0.42, h * 0.64)
      ..lineTo(w * 0.46, h * 0.67)
      ..lineTo(w * 0.37, h * 0.84)
      ..close();
    canvas.drawPath(handPath, Paint()..color = Colors.white);
    canvas.drawPath(handPath, stroke);
    canvas.drawRRect(
      RRect.fromLTRBR(w * 0.16, h * 0.80, w * 0.32, h * 0.90, const Radius.circular(6)),
      Paint()..color = AppColors.accentRed,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _DestinationBridgePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    _drawCenterBlob(canvas, size);
    final w = size.width;
    final h = size.height;
    final stroke = _strokePaint(1.9);

    // Bridge road deck
    canvas.drawLine(Offset(w * 0.10, h * 0.67), Offset(w * 0.90, h * 0.67), stroke);
    canvas.drawLine(Offset(w * 0.10, h * 0.72), Offset(w * 0.90, h * 0.72), stroke);

    // Twin landmark towers
    for (final tx in [0.33, 0.67]) {
      final left = w * tx - 14;
      final right = w * tx + 14;
      final tower = Rect.fromLTRB(left, h * 0.34, right, h * 0.75);
      canvas.drawRect(tower, Paint()..color = Colors.white);
      canvas.drawRect(tower, stroke);
      // Spire roof
      final spire = Path()
        ..moveTo(left - 2, h * 0.34)
        ..lineTo(w * tx, h * 0.22)
        ..lineTo(right + 2, h * 0.34)
        ..close();
      canvas.drawPath(spire, Paint()..color = AppColors.accentRed.withValues(alpha: 0.16));
      canvas.drawPath(spire, stroke);
    }

    // Upper walkway + suspension cables
    canvas.drawRect(Rect.fromLTRB(w * 0.33 + 14, h * 0.41, w * 0.67 - 14, h * 0.45), stroke);
    final leftCable = Path()
      ..moveTo(w * 0.12, h * 0.67)
      ..quadraticBezierTo(w * 0.23, h * 0.62, w * 0.33 - 14, h * 0.36);
    final rightCable = Path()
      ..moveTo(w * 0.88, h * 0.67)
      ..quadraticBezierTo(w * 0.77, h * 0.62, w * 0.67 + 14, h * 0.36);
    canvas.drawPath(leftCable, stroke);
    canvas.drawPath(rightCable, stroke);

    // Water ripples
    canvas.drawLine(Offset(w * 0.22, h * 0.80), Offset(w * 0.78, h * 0.80), _strokePaint(1.6, AppColors.secondaryGraphite));
    canvas.drawLine(Offset(w * 0.34, h * 0.86), Offset(w * 0.66, h * 0.86), _strokePaint(1.6, AppColors.accentRed));

    // Clouds
    _drawCloud(canvas, Offset(w * 0.17, h * 0.40), stroke);
    _drawCloud(canvas, Offset(w * 0.84, h * 0.38), stroke);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _BusTicketPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    _drawCenterBlob(canvas, size);
    final w = size.width;
    final h = size.height;
    final stroke = _strokePaint(2.0);

    // Road line
    canvas.drawLine(Offset(w * 0.14, h * 0.79), Offset(w * 0.88, h * 0.79), stroke);
    canvas.drawLine(Offset(w * 0.34, h * 0.85), Offset(w * 0.76, h * 0.85),
        _strokePaint(1.6, AppColors.accentRed));

    // Line-art Bus body
    final busRect = RRect.fromLTRBAndCorners(
      w * 0.29,
      h * 0.32,
      w * 0.83,
      h * 0.71,
      topLeft: const Radius.circular(18),
      topRight: const Radius.circular(12),
      bottomLeft: const Radius.circular(10),
      bottomRight: const Radius.circular(10),
    );
    canvas.drawRRect(busRect, Paint()..color = Colors.white);
    canvas.drawRRect(busRect, stroke);

    // Windows strip
    for (int i = 0; i < 4; i++) {
      final wx = w * (0.33 + i * 0.115);
      final win = RRect.fromLTRBR(wx, h * 0.38, wx + w * 0.095, h * 0.54, const Radius.circular(4));
      canvas.drawRRect(win, Paint()..color = AppColors.background);
      canvas.drawRRect(win, stroke);
    }

    // Accent Red side stripe
    canvas.drawLine(
      Offset(w * 0.31, h * 0.60),
      Offset(w * 0.81, h * 0.60),
      _strokePaint(3.0, AppColors.accentRed),
    );

    // Wheels
    for (final cx in [w * 0.42, w * 0.70]) {
      canvas.drawCircle(Offset(cx, h * 0.72), 16, Paint()..color = Colors.white);
      canvas.drawCircle(Offset(cx, h * 0.72), 16, stroke);
      canvas.drawCircle(Offset(cx, h * 0.72), 6, _strokePaint(1.8, AppColors.accentRed));
    }

    // Stylized traveler leaning on the left of the coach
    final head = Offset(w * 0.19, h * 0.43);
    canvas.drawCircle(head, 9, Paint()..color = AppColors.primaryCharcoal);
    final torso = RRect.fromLTRBR(w * 0.15, h * 0.48, w * 0.24, h * 0.64, const Radius.circular(6));
    canvas.drawRRect(torso, Paint()..color = AppColors.accentRed);
    canvas.drawLine(Offset(w * 0.18, h * 0.64), Offset(w * 0.18, h * 0.79), _strokePaint(3.0));
    canvas.drawLine(Offset(w * 0.21, h * 0.64), Offset(w * 0.24, h * 0.79), _strokePaint(3.0));

    _drawCloud(canvas, Offset(w * 0.82, h * 0.26), stroke);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

void _drawCloud(Canvas canvas, Offset center, Paint stroke) {
  final path = Path()
    ..moveTo(center.dx - 16, center.dy + 6)
    ..arcToPoint(Offset(center.dx - 8, center.dy - 6), radius: const Radius.circular(8))
    ..arcToPoint(Offset(center.dx + 8, center.dy - 6), radius: const Radius.circular(9))
    ..arcToPoint(Offset(center.dx + 16, center.dy + 6), radius: const Radius.circular(8))
    ..close();
  canvas.drawPath(path, Paint()..color = Colors.white);
  canvas.drawPath(path, stroke);
}
