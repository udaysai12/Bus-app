import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';

class PhonePeSuccessAnimation extends StatefulWidget {
  const PhonePeSuccessAnimation({
    super.key,
    required this.amount,
    required this.pnr,
    required this.bookingRef,
  });

  final double amount;
  final String pnr;
  final String bookingRef;

  @override
  State<PhonePeSuccessAnimation> createState() => _PhonePeSuccessAnimationState();
}

class _PhonePeSuccessAnimationState extends State<PhonePeSuccessAnimation>
    with TickerProviderStateMixin {
  late final AnimationController _entranceCtrl;
  late final AnimationController _pulseCtrl;
  late final Animation<double> _circleScale;
  late final Animation<double> _checkProgress;
  late final Animation<double> _textFade;

  @override
  void initState() {
    super.initState();
    _entranceCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 950),
    );
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1900),
    )..repeat();

    _circleScale = CurvedAnimation(
      parent: _entranceCtrl,
      curve: const Interval(0.0, 0.55, curve: Curves.elasticOut),
    );
    _checkProgress = CurvedAnimation(
      parent: _entranceCtrl,
      curve: const Interval(0.32, 0.82, curve: Curves.easeOutCubic),
    );
    _textFade = CurvedAnimation(
      parent: _entranceCtrl,
      curve: const Interval(0.55, 1.0, curve: Curves.easeOut),
    );

    _entranceCtrl.forward();
  }

  @override
  void dispose() {
    _entranceCtrl.dispose();
    _pulseCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Column(
      children: [
        SizedBox(
          width: 156,
          height: 156,
          child: AnimatedBuilder(
            animation: Listenable.merge([_entranceCtrl, _pulseCtrl]),
            builder: (context, _) {
              final pulse1 = _pulseCtrl.value;
              final pulse2 = (_pulseCtrl.value + 0.5) % 1.0;

              return Stack(
                alignment: Alignment.center,
                children: [
                  _RippleRing(progress: pulse1, maxSize: 152),
                  _RippleRing(progress: pulse2, maxSize: 152),
                  Transform.scale(
                    scale: _circleScale.value.clamp(0.0, 1.2),
                    child: Container(
                      width: 88,
                      height: 88,
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [Color(0xFF28A76E), AppColors.success],
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: Color(0x4423865B),
                            blurRadius: 24,
                            offset: Offset(0, 8),
                          ),
                        ],
                      ),
                      child: CustomPaint(
                        painter: _CheckmarkPainter(progress: _checkProgress.value),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
        FadeTransition(
          opacity: _textFade,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: const Offset(0, 0.14),
              end: Offset.zero,
            ).animate(_textFade),
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                  decoration: BoxDecoration(
                    color: AppColors.success.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.verified_rounded, size: 14, color: AppColors.success),
                      SizedBox(width: 5),
                      Text(
                        'PAYMENT SUCCESSFUL',
                        style: TextStyle(
                          color: AppColors.success,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.9,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  AppFormatters.currencyExact(widget.amount),
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 30,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.5,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Your Journey is Confirmed!',
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 6),
                Text(
                  'PNR ${widget.pnr} • Ref ${widget.bookingRef}',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    color: AppColors.accentRed,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _RippleRing extends StatelessWidget {
  const _RippleRing({required this.progress, required this.maxSize});

  final double progress;
  final double maxSize;

  @override
  Widget build(BuildContext context) {
    final size = 88 + (maxSize - 88) * progress;
    final opacity = (1.0 - progress) * 0.28;

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: AppColors.success.withValues(alpha: opacity),
      ),
    );
  }
}

class _CheckmarkPainter extends CustomPainter {
  const _CheckmarkPainter({required this.progress});

  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0) return;

    final path = Path()
      ..moveTo(size.width * 0.28, size.height * 0.52)
      ..lineTo(size.width * 0.44, size.height * 0.67)
      ..lineTo(size.width * 0.73, size.height * 0.35);

    final paint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5.5
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    for (final metric in path.computeMetrics()) {
      final drawLen = metric.length * progress.clamp(0.0, 1.0);
      canvas.drawPath(metric.extractPath(0, drawLen), paint);
    }
  }

  @override
  bool shouldRepaint(covariant _CheckmarkPainter oldDelegate) {
    return oldDelegate.progress != progress;
  }
}

class ConfirmationTicketCard extends StatelessWidget {
  const ConfirmationTicketCard({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final schedule = booking['schedule'] as Map<String, dynamic>? ?? const {};
    final bus = schedule['bus'] as Map<String, dynamic>? ?? const {};
    final op = bus['operator'] as Map<String, dynamic>? ?? const {};
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Origin';
    final dest =
        (route['destinationCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Destination';
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();
    final boarding = (booking['boardingPoint'] as Map<String, dynamic>?)?['name']?.toString();
    final dropping = (booking['droppingPoint'] as Map<String, dynamic>?)?['name']?.toString();
    final seats = (booking['seats'] as List<dynamic>? ?? const []).whereType<Map>().toList();

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  '$origin → $dest',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.success.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Text(
                  'CONFIRMED',
                  style: TextStyle(
                    color: AppColors.success,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            [
              if (op['name'] != null) op['name'].toString(),
              if (bus['name'] != null) bus['name'].toString(),
              if (bus['busNumber'] != null && bus['busNumber'].toString().isNotEmpty)
                bus['busNumber'].toString(),
              if (bus['serviceNumber'] != null && bus['serviceNumber'].toString().isNotEmpty)
                'Svc ${bus['serviceNumber']}',
              if (dep != null) '${dep.formattedDayDate}, ${dep.formattedTime}',
            ].join(' • '),
            style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 12.5),
          ),
          if ((boarding?.isNotEmpty ?? false) || (dropping?.isNotEmpty ?? false)) ...[
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Divider(height: 1),
            ),
            if (boarding != null && boarding.isNotEmpty)
              _InfoLine(
                icon: Icons.radio_button_checked,
                color: AppColors.accentRed,
                label: 'Boarding: $boarding',
              ),
            if (dropping != null && dropping.isNotEmpty) ...[
              const SizedBox(height: 6),
              _InfoLine(
                icon: Icons.location_on_outlined,
                color: AppColors.success,
                label: 'Dropping: $dropping',
              ),
            ],
          ],
          if (seats.isNotEmpty) ...[
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Divider(height: 1),
            ),
            Text(
              'PASSENGERS & SEATS',
              style: TextStyle(
                color: scheme.onSurfaceVariant,
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                letterSpacing: 1.0,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: seats.map((s) {
                final seatMap = s['seat'];
                final paxMap = s['passenger'];
                final seatNo = seatMap is Map ? seatMap['seatNumber']?.toString() ?? '' : '';
                final pax = paxMap is Map ? paxMap['fullName']?.toString() ?? '' : '';
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: scheme.onSurface.withValues(alpha: 0.06),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    pax.isNotEmpty ? 'Seat $seatNo • $pax' : 'Seat $seatNo',
                    style: TextStyle(
                      color: scheme.onSurface,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(height: 1),
          ),
          Row(
            children: [
              Icon(Icons.contact_phone_outlined, size: 15, color: scheme.onSurfaceVariant),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  '${booking['contactPhone'] ?? '-'} • ${booking['contactEmail'] ?? '-'}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 12.5),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _InfoLine extends StatelessWidget {
  const _InfoLine({required this.icon, required this.color, required this.label});

  final IconData icon;
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 15, color: color),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurface,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

class TicketQrCard extends StatelessWidget {
  const TicketQrCard({
    super.key,
    required this.pnr,
    this.qrToken,
    this.subtitle = 'Show this QR code to the bus conductor when boarding',
  });

  final String pnr;
  final String? qrToken;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final token = (qrToken ?? '').trim();
    final qrPayload = token.isNotEmpty ? token : pnr.trim();
    if (qrPayload.isEmpty) {
      return const SizedBox.shrink();
    }

    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                decoration: BoxDecoration(
                  color: AppColors.accentRed.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(11),
                ),
                child: const Icon(
                  Icons.qr_code_2_rounded,
                  color: AppColors.accentRed,
                  size: 20,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Boarding E-Ticket QR',
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: scheme.onSurface,
                      ),
                    ),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        color: scheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: scheme.outline.withValues(alpha: 0.6)),
            ),
            child: QrImageView(
              data: qrPayload,
              version: QrVersions.auto,
              size: 168,
              backgroundColor: Colors.white,
            ),
          ),
          if (pnr.trim().isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: scheme.surfaceContainerHighest.withValues(alpha: 0.45),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                'PNR: ${pnr.trim()}',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.8,
                  fontSize: 12.5,
                  color: scheme.onSurface,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
