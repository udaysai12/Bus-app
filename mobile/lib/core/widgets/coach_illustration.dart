import 'package:flutter/material.dart';
import '../theme/app_colors.dart';

class CoachIllustration extends StatelessWidget {
  const CoachIllustration({super.key, this.height = 140});

  final double height;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      width: double.infinity,
      child: CustomPaint(painter: _LuxuryCoachPainter()),
    );
  }
}

class _LuxuryCoachPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final bodyLeft = w * 0.08;
    final bodyRight = w * 0.92;
    final bodyTop = h * 0.16;
    final bodyBottom = h * 0.78;

    // Ground shadow
    final shadowPaint = Paint()
      ..color = Colors.black.withValues(alpha: 0.12)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 8);
    canvas.drawOval(
      Rect.fromLTRB(bodyLeft + 10, bodyBottom + 2, bodyRight - 10, bodyBottom + 14),
      shadowPaint,
    );

    // Main charcoal luxury body
    final bodyRect = RRect.fromLTRBAndCorners(
      bodyLeft,
      bodyTop,
      bodyRight,
      bodyBottom,
      topLeft: const Radius.circular(14),
      topRight: const Radius.circular(28),
      bottomLeft: const Radius.circular(10),
      bottomRight: const Radius.circular(14),
    );
    final bodyPaint = Paint()..color = AppColors.primaryCharcoal;
    canvas.drawRRect(bodyRect, bodyPaint);

    // Silver panoramic window strip
    final winRect = RRect.fromLTRBAndCorners(
      bodyLeft + 12,
      bodyTop + 12,
      bodyRight - 14,
      bodyTop + (bodyBottom - bodyTop) * 0.52,
      topLeft: const Radius.circular(8),
      topRight: const Radius.circular(18),
      bottomLeft: const Radius.circular(4),
      bottomRight: const Radius.circular(4),
    );
    canvas.drawRRect(winRect, Paint()..color = const Color(0xFF3A4048));

    // Subtle crimson accent stripe
    final stripeY = bodyTop + (bodyBottom - bodyTop) * 0.62;
    canvas.drawRRect(
      RRect.fromLTRBR(bodyLeft + 10, stripeY, bodyRight - 8, stripeY + 6, const Radius.circular(3)),
      Paint()..color = AppColors.accentRed,
    );

    // Window mullions
    final dividerPaint = Paint()
      ..color = AppColors.silverGrey.withValues(alpha: 0.45)
      ..strokeWidth = 2;
    final winWidth = (bodyRight - 14) - (bodyLeft + 12);
    for (int i = 1; i <= 4; i++) {
      final x = bodyLeft + 12 + (winWidth * i / 5);
      canvas.drawLine(
        Offset(x, bodyTop + 14),
        Offset(x, bodyTop + (bodyBottom - bodyTop) * 0.50),
        dividerPaint,
      );
    }

    // Headlight
    canvas.drawRRect(
      RRect.fromLTRBR(bodyRight - 14, bodyBottom - 20, bodyRight - 3, bodyBottom - 10,
          const Radius.circular(4)),
      Paint()..color = const Color(0xFFFDE68A),
    );

    // Alloy wheels
    for (final wx in [bodyLeft + (bodyRight - bodyLeft) * 0.24, bodyLeft + (bodyRight - bodyLeft) * 0.76]) {
      canvas.drawCircle(Offset(wx, bodyBottom + 2), h * 0.12, Paint()..color = const Color(0xFF16181B));
      canvas.drawCircle(Offset(wx, bodyBottom + 2), h * 0.065, Paint()..color = AppColors.silverGrey);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
