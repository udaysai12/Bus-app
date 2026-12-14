import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lottie/lottie.dart';
import '../../../../core/theme/app_colors.dart';
import '../../models/conductor_models.dart';

class TicketScanConfirmScreen extends StatefulWidget {
  const TicketScanConfirmScreen({
    super.key,
    required this.result,
    this.confirmAnimationDelay = const Duration(milliseconds: 2050),
    this.onCallPassenger,
  });

  final QrVerifyResult result;
  final Duration confirmAnimationDelay;
  final ValueChanged<String>? onCallPassenger;

  @override
  State<TicketScanConfirmScreen> createState() => _TicketScanConfirmScreenState();
}

class _TicketScanConfirmScreenState extends State<TicketScanConfirmScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _lottieCtrl;
  Timer? _stageTimer;
  bool _showSummaryScreen = false;

  @override
  void initState() {
    super.initState();
    HapticFeedback.mediumImpact();

    _lottieCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2200),
    );

    _stageTimer = Timer(widget.confirmAnimationDelay, _advanceToSummary);
  }

  void _advanceToSummary() {
    if (!mounted || _showSummaryScreen) return;
    setState(() => _showSummaryScreen = true);
  }

  @override
  void dispose() {
    _stageTimer?.cancel();
    _lottieCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: _showSummaryScreen,
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 380),
        switchInCurve: Curves.easeOutCubic,
        switchOutCurve: Curves.easeIn,
        child: _showSummaryScreen
            ? _VerifiedTicketDetailView(
                key: const ValueKey('verified_summary'),
                result: widget.result,
                onCallPassenger: widget.onCallPassenger,
                onDone: () => Navigator.of(context).pop(),
              )
            : _ConfirmAnimationView(
                key: const ValueKey('confirm_anim'),
                result: widget.result,
                controller: _lottieCtrl,
                onSkipToDetails: _advanceToSummary,
              ),
      ),
    );
  }
}

class _ConfirmAnimationView extends StatelessWidget {
  const _ConfirmAnimationView({
    super.key,
    required this.result,
    required this.controller,
    required this.onSkipToDetails,
  });

  final QrVerifyResult result;
  final AnimationController controller;
  final VoidCallback onSkipToDetails;

  @override
  Widget build(BuildContext context) {
    final isAlready = result.alreadyBoarded;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: Colors.white,
        body: InkWell(
          onTap: onSkipToDetails,
          splashColor: Colors.transparent,
          highlightColor: Colors.transparent,
          child: SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    SizedBox(
                      width: 220,
                      height: 220,
                      child: Lottie.asset(
                        'assets/animations/ticket_confirmed.json',
                        controller: controller,
                        fit: BoxFit.contain,
                        repeat: false,
                        onLoaded: (composition) {
                          controller
                            ..duration = composition.duration
                            ..animateTo(
                              0.80,
                              duration: Duration(
                                milliseconds:
                                    (composition.duration.inMilliseconds * 0.80)
                                        .round()
                                        .clamp(900, 2400),
                              ),
                              curve: Curves.easeOut,
                            );
                        },
                      ),
                    ),
                    const SizedBox(height: 18),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: (isAlready ? AppColors.warning : AppColors.success)
                            .withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        isAlready ? 'ALREADY CHECKED IN' : 'TICKET CONFIRMED',
                        style: TextStyle(
                          color: isAlready
                              ? const Color(0xFF9C6509)
                              : AppColors.success,
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.0,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      isAlready
                          ? 'Passenger Already Boarded'
                          : 'Verified & Marked Came',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppColors.primaryText,
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'PNR • ${result.pnr}',
                      style: const TextStyle(
                        color: AppColors.secondaryText,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _VerifiedTicketDetailView extends StatelessWidget {
  const _VerifiedTicketDetailView({
    super.key,
    required this.result,
    required this.onDone,
    this.onCallPassenger,
  });

  final QrVerifyResult result;
  final VoidCallback onDone;
  final ValueChanged<String>? onCallPassenger;

  @override
  Widget build(BuildContext context) {
    final isAlready = result.alreadyBoarded;
    final accent = isAlready ? const Color(0xFFFFB74D) : const Color(0xFF4ADE80);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: Container(
          width: double.infinity,
          height: double.infinity,
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: isAlready
                  ? const [
                      Color(0xE824272B),
                      Color(0xF21B1D21),
                      Color(0xFA111316),
                    ]
                  : const [
                      Color(0xEB0E3A26),
                      Color(0xF214261E),
                      Color(0xFA121519),
                    ],
            ),
          ),
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: accent.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(
                              color: accent.withValues(alpha: 0.45),
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                isAlready
                                    ? Icons.info_outline_rounded
                                    : Icons.verified_rounded,
                                size: 15,
                                color: accent,
                              ),
                              const SizedBox(width: 6),
                              Flexible(
                                child: Text(
                                  isAlready ? 'ALREADY BOARDED' : 'BOARDING CONFIRMED',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    color: accent,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 0.9,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'PNR ${result.pnr}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.6,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Expanded(
                    child: SingleChildScrollView(
                      child: Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.07),
                          borderRadius: BorderRadius.circular(24),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.16),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isAlready
                                  ? 'Ticket Checked In Previously'
                                  : 'Passenger Ticket Verified',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 20,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 14),
                            _InfoTileRow(
                              icon: Icons.trip_origin_rounded,
                              label: 'Boarding Point',
                              value: result.boardingPoint.isEmpty
                                  ? 'Assigned stop'
                                  : result.boardingPoint,
                            ),
                            const SizedBox(height: 10),
                            _InfoTileRow(
                              icon: Icons.location_on_outlined,
                              label: 'Dropping Point',
                              value: result.droppingPoint.isEmpty
                                  ? 'Destination'
                                  : result.droppingPoint,
                            ),
                            if (result.contactPhone.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  Expanded(
                                    child: _InfoTileRow(
                                      icon: Icons.phone_outlined,
                                      label: 'Contact Mobile',
                                      value: result.contactPhone,
                                    ),
                                  ),
                                  if (onCallPassenger != null)
                                    OutlinedButton.icon(
                                      onPressed: () =>
                                          onCallPassenger!(result.contactPhone),
                                      icon: const Icon(Icons.call_rounded, size: 15),
                                      label: const Text('Call'),
                                      style: OutlinedButton.styleFrom(
                                        backgroundColor: Colors.transparent,
                                        foregroundColor: Colors.white,
                                        side: BorderSide(
                                          color: Colors.white.withValues(alpha: 0.35),
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(12),
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                            ],
                            const SizedBox(height: 16),
                            Divider(color: Colors.white.withValues(alpha: 0.14)),
                            const SizedBox(height: 12),
                            Text(
                              'PASSENGERS & SEATS (${result.seats.length})',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.65),
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.0,
                              ),
                            ),
                            const SizedBox(height: 10),
                            ...result.seats.map((s) {
                              final seatNo = s['seatNumber']?.toString() ?? '-';
                              final name = s['passengerName']?.toString() ?? 'Passenger';
                              final status = s['boardingStatus']?.toString() ?? 'BOARDED';
                              return Container(
                                margin: const EdgeInsets.only(bottom: 8),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 12,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.06),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: Colors.white.withValues(alpha: 0.12),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 6,
                                      ),
                                      decoration: BoxDecoration(
                                        color: accent.withValues(alpha: 0.18),
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        seatNo,
                                        style: TextStyle(
                                          color: accent,
                                          fontWeight: FontWeight.w800,
                                          fontSize: 13,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Text(
                                        name,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontWeight: FontWeight.w700,
                                          fontSize: 14.5,
                                        ),
                                      ),
                                    ),
                                    Text(
                                      status,
                                      style: TextStyle(
                                        color: accent,
                                        fontWeight: FontWeight.w700,
                                        fontSize: 11.5,
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            }),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  OutlinedButton.icon(
                    onPressed: onDone,
                    icon: const Icon(Icons.qr_code_scanner_rounded, size: 19),
                    label: const Text('Scan Next Ticket'),
                    style: OutlinedButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      foregroundColor: Colors.white,
                      side: BorderSide(
                        color: Colors.white.withValues(alpha: 0.55),
                        width: 1.5,
                      ),
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      textStyle: const TextStyle(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: onDone,
                    style: TextButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      foregroundColor: Colors.white.withValues(alpha: 0.72),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: const Text(
                      'Back to Trip Console',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _InfoTileRow extends StatelessWidget {
  const _InfoTileRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 17, color: Colors.white.withValues(alpha: 0.65)),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: TextStyle(
                  color: Colors.white.withValues(alpha: 0.58),
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                value,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
