import 'package:flutter/material.dart';
import '../theme/app_colors.dart';

enum EdgeBlobSide { left, right }

class EdgeBlobBadge extends StatelessWidget {
  const EdgeBlobBadge({
    super.key,
    required this.label,
    this.side = EdgeBlobSide.left,
    this.color = AppColors.primaryCharcoal,
    this.textColor = Colors.white,
    this.onTap,
    this.horizontalPadding = 22,
    this.verticalPadding = 12,
    this.fontSize = 14,
    this.letterSpacing = 0.8,
  });

  final String label;
  final EdgeBlobSide side;
  final Color color;
  final Color textColor;
  final VoidCallback? onTap;
  final double horizontalPadding;
  final double verticalPadding;
  final double fontSize;
  final double letterSpacing;

  @override
  Widget build(BuildContext context) {
    final content = CustomPaint(
      painter: _EdgeBlobPainter(color: color, side: side),
      child: Padding(
        padding: EdgeInsets.only(
          left: side == EdgeBlobSide.left ? 18 : horizontalPadding + 6,
          right: side == EdgeBlobSide.right ? 20 : horizontalPadding + 6,
          top: verticalPadding,
          bottom: verticalPadding,
        ),
        child: Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: textColor,
            fontWeight: FontWeight.w800,
            fontSize: fontSize,
            letterSpacing: letterSpacing,
          ),
        ),
      ),
    );

    if (onTap == null) return content;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(28),
        child: content,
      ),
    );
  }
}

class _EdgeBlobPainter extends CustomPainter {
  const _EdgeBlobPainter({required this.color, required this.side});

  final Color color;
  final EdgeBlobSide side;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final path = Path();

    if (side == EdgeBlobSide.right) {
      // Flush on right edge (x = w), bulbous rounded lobe on left
      path
        ..moveTo(w, h * 0.14)
        ..quadraticBezierTo(w * 0.68, h * 0.16, w * 0.48, h * 0.04)
        ..cubicTo(w * 0.16, -h * 0.04, 0, h * 0.22, 0, h * 0.50)
        ..cubicTo(0, h * 0.80, w * 0.16, h * 1.04, w * 0.48, h * 0.96)
        ..quadraticBezierTo(w * 0.70, h * 0.86, w, h * 0.90)
        ..close();
    } else {
      // Flush on left edge (x = 0), bulbous rounded lobe on right
      path
        ..moveTo(0, h * 0.14)
        ..quadraticBezierTo(w * 0.32, h * 0.16, w * 0.52, h * 0.04)
        ..cubicTo(w * 0.84, -h * 0.04, w, h * 0.22, w, h * 0.50)
        ..cubicTo(w, h * 0.80, w * 0.84, h * 1.04, w * 0.52, h * 0.96)
        ..quadraticBezierTo(w * 0.30, h * 0.86, 0, h * 0.90)
        ..close();
    }

    canvas.drawShadow(path, Colors.black.withValues(alpha: 0.22), 6, false);
    canvas.drawPath(path, Paint()..color = color);
  }

  @override
  bool shouldRepaint(covariant _EdgeBlobPainter oldDelegate) =>
      oldDelegate.color != color || oldDelegate.side != side;
}
