import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

class OfferTicketCard extends StatelessWidget {
  const OfferTicketCard({
    super.key,
    required this.offer,
    required this.isFeatured,
    required this.isCopied,
    required this.showEmblem,
    required this.onTap,
    this.idleLabel,
    this.activeLabel,
    this.idleIcon,
  });

  final Map<String, dynamic> offer;
  final bool isFeatured;
  final bool isCopied;
  final bool showEmblem;
  final VoidCallback onTap;
  final String? idleLabel;
  final String? activeLabel;
  final IconData? idleIcon;

  String _formatValidity(String? iso) {
    if (iso == null || iso.isEmpty) return '';
    final dt = DateTime.tryParse(iso)?.toLocal();
    if (dt == null) return '';
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return 'Valid through ${dt.day} ${months[dt.month - 1]}';
  }

  String _buildEyebrowTag() {
    if (offer['firstBookingOnly'] == true) {
      return 'FIRST-RIDE GIFT';
    }
    final type = offer['discountType']?.toString().toUpperCase() ?? '';
    final val = (offer['discountValue'] as num?)?.toDouble();
    if (val != null && val > 0) {
      return type == 'PERCENTAGE'
          ? 'SAVE ${val.round()}% ON RIDES'
          : 'FLAT ₹${val.round()} PRIVILEGE';
    }
    return isFeatured ? 'SPOTLIGHT TRAVEL PASS' : 'CURATED JOURNEY PERK';
  }

  String _buildMetaLine() {
    final parts = <String>[];
    final minAmount = (offer['minBookingAmount'] as num?)?.toDouble() ?? 0;
    final maxDiscount = (offer['maxDiscount'] as num?)?.toDouble();
    final firstOnly = offer['firstBookingOnly'] == true;
    final perUserLimit = (offer['perUserLimit'] as num?)?.toInt();
    final remainingForUser = (offer['remainingForUser'] as num?)?.toInt();
    final remainingTotal = (offer['remainingTotalCount'] as num?)?.toInt();
    final usageLimit = (offer['usageLimit'] as num?)?.toInt();
    final usedCount = (offer['usedCount'] as num?)?.toInt() ?? 0;
    final seatType = offer['seatType']?.toString();
    final operatorName = (offer['operator'] as Map?)?['name']?.toString();
    final validity = _formatValidity(offer['validUntil']?.toString());
    final description = offer['description']?.toString().trim() ?? '';

    if (minAmount > 0) {
      parts.add('Min fare ₹${minAmount.round()}');
    }
    if (maxDiscount != null && maxDiscount > 0) {
      parts.add('Up to ₹${maxDiscount.round()}');
    }
    if (perUserLimit != null && perUserLimit > 0) {
      if (remainingForUser != null) {
        parts.add('$remainingForUser/$perUserLimit left for you');
      } else {
        parts.add('Max ${perUserLimit}x per user');
      }
    }
    if (remainingTotal != null && usageLimit != null && usageLimit < 1000) {
      parts.add('$remainingTotal/$usageLimit slots left');
    } else if (usageLimit != null && usageLimit < 1000) {
      parts.add('${(usageLimit - usedCount).clamp(0, usageLimit)}/$usageLimit slots');
    }
    if (seatType != null && seatType.isNotEmpty) {
      parts.add('$seatType seats');
    }
    if (operatorName != null && operatorName.isNotEmpty) {
      parts.add(operatorName);
    }
    if (firstOnly) {
      parts.add('New user only');
    }
    if (parts.isEmpty && description.isNotEmpty) {
      return description;
    }
    if (validity.isNotEmpty) {
      parts.add(validity);
    }
    return parts.join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final code = (offer['code']?.toString() ?? 'OFFER').toUpperCase();
    final title = offer['title']?.toString().trim() ?? '';
    final eyebrow = _buildEyebrowTag();
    final metaLine = _buildMetaLine();

    final fillColor = isFeatured ? AppColors.accentRed : scheme.surface;
    final borderColor = isFeatured
        ? Colors.transparent
        : isCopied
            ? AppColors.accentRed
            : scheme.outline;

    final codeColor = isFeatured ? Colors.white : scheme.onSurface;
    final headlineColor = isFeatured ? Colors.white : scheme.onSurface;
    final subColor = isFeatured ? Colors.white.withValues(alpha: 0.85) : scheme.onSurfaceVariant;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: RepaintBoundary(
          child: CustomPaint(
            painter: _TicketCardPainter(
              fillColor: fillColor,
              borderColor: borderColor,
              dashed: !isFeatured,
              cornerRadius: 18,
              notchRadius: 7,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 18),
              child: isFeatured
                  ? _FeaturedContent(
                      eyebrow: eyebrow,
                      code: code,
                      title: title,
                      metaLine: metaLine,
                      isCopied: isCopied,
                      codeColor: codeColor,
                      headlineColor: headlineColor,
                      subColor: subColor,
                      activeLabel: activeLabel ?? 'Copied',
                      idleLabel: idleLabel ?? 'Copy',
                      idleIcon: idleIcon ?? Icons.content_copy_rounded,
                    )
                  : _StandardContent(
                      eyebrow: eyebrow,
                      code: code,
                      title: title,
                      metaLine: metaLine,
                      isCopied: isCopied,
                      showEmblem: showEmblem,
                      codeColor: codeColor,
                      headlineColor: headlineColor,
                      subColor: subColor,
                      activeLabel: activeLabel ?? 'Copied',
                      idleLabel: idleLabel ?? 'Copy code',
                      onCopyTap: onTap,
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

class _FeaturedContent extends StatelessWidget {
  const _FeaturedContent({
    required this.eyebrow,
    required this.code,
    required this.title,
    required this.metaLine,
    required this.isCopied,
    required this.codeColor,
    required this.headlineColor,
    required this.subColor,
    required this.activeLabel,
    required this.idleLabel,
    required this.idleIcon,
  });

  final String eyebrow;
  final String code;
  final String title;
  final String metaLine;
  final bool isCopied;
  final Color codeColor;
  final Color headlineColor;
  final Color subColor;
  final String activeLabel;
  final String idleLabel;
  final IconData idleIcon;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.18),
            borderRadius: BorderRadius.circular(6),
          ),
          child: Text(
            eyebrow,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 9.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.9,
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: Text(
                code,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: codeColor,
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.0,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isCopied ? Icons.check_rounded : idleIcon,
                  size: 16,
                  color: Colors.white,
                ),
                const SizedBox(width: 5),
                Text(
                  isCopied ? activeLabel : idleLabel,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 8),
        Text(
          title,
          style: TextStyle(
            color: headlineColor,
            fontSize: 15,
            fontWeight: FontWeight.w700,
            height: 1.25,
          ),
        ),
        if (metaLine.isNotEmpty) ...[
          const SizedBox(height: 5),
          Text(
            metaLine,
            style: TextStyle(
              color: subColor,
              fontSize: 12.5,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ],
    );
  }
}

class _StandardContent extends StatelessWidget {
  const _StandardContent({
    required this.eyebrow,
    required this.code,
    required this.title,
    required this.metaLine,
    required this.isCopied,
    required this.showEmblem,
    required this.codeColor,
    required this.headlineColor,
    required this.subColor,
    required this.activeLabel,
    required this.idleLabel,
    required this.onCopyTap,
  });

  final String eyebrow;
  final String code;
  final String title;
  final String metaLine;
  final bool isCopied;
  final bool showEmblem;
  final Color codeColor;
  final Color headlineColor;
  final Color subColor;
  final String activeLabel;
  final String idleLabel;
  final VoidCallback onCopyTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final pillColor = isCopied ? AppColors.accentRed : scheme.onSurface;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (showEmblem) ...[
          _OfferEmblem(isCopied: isCopied),
          const SizedBox(width: 14),
        ],
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                eyebrow,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: AppColors.accentRed,
                  fontSize: 9.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.9,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                code,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: codeColor,
                  fontSize: 19,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.8,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                title,
                style: TextStyle(
                  color: headlineColor,
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  height: 1.25,
                ),
              ),
              if (metaLine.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(
                  metaLine,
                  style: TextStyle(
                    color: subColor,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w400,
                    height: 1.3,
                  ),
                ),
              ],
            ],
          ),
        ),
        if (!showEmblem || isCopied) ...[
          const SizedBox(width: 12),
          InkWell(
            onTap: onCopyTap,
            borderRadius: BorderRadius.circular(24),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: isCopied
                    ? AppColors.accentRed.withValues(alpha: 0.12)
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: pillColor, width: 1.2),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (isCopied) ...[
                    const Icon(Icons.check_rounded, size: 15, color: AppColors.accentRed),
                    const SizedBox(width: 4),
                  ],
                  Text(
                    isCopied ? activeLabel : idleLabel,
                    style: TextStyle(
                      color: pillColor,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _OfferEmblem extends StatelessWidget {
  const _OfferEmblem({required this.isCopied});

  final bool isCopied;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final outerBg = isCopied ? AppColors.accentRed : AppColors.primaryCharcoal;
    final innerRing = isCopied
        ? Colors.white.withValues(alpha: 0.25)
        : AppColors.accentRed.withValues(alpha: 0.22);

    return Container(
      width: 52,
      height: 52,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: outerBg,
        border: Border.all(color: scheme.outlineVariant, width: 2),
      ),
      alignment: Alignment.center,
      child: Container(
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: innerRing,
        ),
        alignment: Alignment.center,
        child: Icon(
          isCopied ? Icons.check_rounded : Icons.confirmation_number_outlined,
          size: 18,
          color: Colors.white,
        ),
      ),
    );
  }
}

class _TicketCardPainter extends CustomPainter {
  const _TicketCardPainter({
    required this.fillColor,
    required this.borderColor,
    required this.dashed,
    required this.cornerRadius,
    required this.notchRadius,
  });

  final Color fillColor;
  final Color borderColor;
  final bool dashed;
  final double cornerRadius;
  final double notchRadius;

  Path _buildTicketPath(Size size) {
    final w = size.width;
    final h = size.height;
    final r = cornerRadius;
    final n = notchRadius;
    final midY = h / 2;

    return Path()
      ..moveTo(r, 0)
      ..lineTo(w - r, 0)
      ..arcToPoint(Offset(w, r), radius: Radius.circular(r))
      ..lineTo(w, midY - n)
      ..arcToPoint(
        Offset(w, midY + n),
        radius: Radius.circular(n),
        clockwise: false,
      )
      ..lineTo(w, h - r)
      ..arcToPoint(Offset(w - r, h), radius: Radius.circular(r))
      ..lineTo(r, h)
      ..arcToPoint(Offset(0, h - r), radius: Radius.circular(r))
      ..lineTo(0, midY + n)
      ..arcToPoint(
        Offset(0, midY - n),
        radius: Radius.circular(n),
        clockwise: false,
      )
      ..lineTo(0, r)
      ..arcToPoint(Offset(r, 0), radius: Radius.circular(r))
      ..close();
  }

  @override
  void paint(Canvas canvas, Size size) {
    final path = _buildTicketPath(size);

    final fillPaint = Paint()
      ..color = fillColor
      ..style = PaintingStyle.fill;
    canvas.drawPath(path, fillPaint);

    if (borderColor == Colors.transparent) return;

    final strokePaint = Paint()
      ..color = borderColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.25;

    if (!dashed) {
      canvas.drawPath(path, strokePaint);
      return;
    }

    const dashWidth = 5.0;
    const dashSpace = 4.0;
    for (final metric in path.computeMetrics()) {
      double distance = 0;
      while (distance < metric.length) {
        final next = (distance + dashWidth).clamp(0.0, metric.length);
        canvas.drawPath(metric.extractPath(distance, next), strokePaint);
        distance += dashWidth + dashSpace;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _TicketCardPainter oldDelegate) {
    return oldDelegate.fillColor != fillColor ||
        oldDelegate.borderColor != borderColor ||
        oldDelegate.dashed != dashed ||
        oldDelegate.cornerRadius != cornerRadius ||
        oldDelegate.notchRadius != notchRadius;
  }
}
