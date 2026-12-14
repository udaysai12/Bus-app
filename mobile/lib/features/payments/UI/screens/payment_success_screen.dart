import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lottie/lottie.dart';
import '../../../../core/utils/formatters.dart';

class PaymentSuccessScreen extends StatefulWidget {
  const PaymentSuccessScreen({
    super.key,
    required this.amount,
    required this.paymentMethod,
    this.pnr = '',
    this.routeSummary,
    this.autoAdvanceDelay = const Duration(milliseconds: 2500),
  });

  final double amount;
  final String paymentMethod;
  final String pnr;
  final String? routeSummary;
  final Duration autoAdvanceDelay;

  @override
  State<PaymentSuccessScreen> createState() => _PaymentSuccessScreenState();
}

class _PaymentSuccessScreenState extends State<PaymentSuccessScreen>
    with TickerProviderStateMixin {
  late final AnimationController _lottieCtrl;
  late final AnimationController _detailsCtrl;
  late final Animation<double> _detailsFade;
  late final Animation<Offset> _detailsSlide;
  Timer? _autoTimer;
  Timer? _detailsTimer;
  bool _completed = false;

  @override
  void initState() {
    super.initState();
    HapticFeedback.mediumImpact();

    _lottieCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1600),
    );
    _detailsCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 520),
    );
    _detailsFade = CurvedAnimation(parent: _detailsCtrl, curve: Curves.easeOut);
    _detailsSlide = Tween<Offset>(
      begin: const Offset(0, 0.14),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _detailsCtrl, curve: Curves.easeOutCubic));

    _detailsTimer = Timer(const Duration(milliseconds: 480), () {
      if (mounted) _detailsCtrl.forward();
    });

    _autoTimer = Timer(widget.autoAdvanceDelay, _finish);
  }

  void _finish() {
    if (_completed || !mounted) return;
    _completed = true;
    _autoTimer?.cancel();
    Navigator.of(context).pop();
  }

  @override
  void dispose() {
    _autoTimer?.cancel();
    _detailsTimer?.cancel();
    _lottieCtrl.dispose();
    _detailsCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final animWidth = (size.width - 48).clamp(220.0, 420.0);

    return PopScope(
      canPop: false,
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.light,
        child: Scaffold(
          body: Container(
            width: double.infinity,
            height: double.infinity,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  Color(0xFF0A3D26),
                  Color(0xFF082E1D),
                  Color(0xFF041A10),
                ],
              ),
            ),
            child: SafeArea(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 18),
                child: Column(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.18),
                        ),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.verified_user_rounded,
                            size: 14,
                            color: Color(0xFF00FF97),
                          ),
                          SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              'LSD TRAVELS • SECURE PAYMENT',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.8,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Spacer(),
                    SizedBox(
                      width: animWidth,
                      child: AspectRatio(
                        aspectRatio: 16 / 9,
                        child: Transform.scale(
                          scale: 1.15,
                          child: Lottie.asset(
                            'assets/animations/payment_successful.json',
                            controller: _lottieCtrl,
                            fit: BoxFit.contain,
                            repeat: false,
                            onLoaded: (composition) {
                              _lottieCtrl
                                ..duration = composition.duration
                                ..forward(from: 0);
                            },
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    FadeTransition(
                      opacity: _detailsFade,
                      child: SlideTransition(
                        position: _detailsSlide,
                        child: Column(
                          children: [
                            Text(
                              AppFormatters.currencyExact(widget.amount),
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 36,
                                fontWeight: FontWeight.w900,
                                letterSpacing: -0.5,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Paid via ${widget.paymentMethod}',
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.78),
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            if (widget.routeSummary != null &&
                                widget.routeSummary!.isNotEmpty) ...[
                              const SizedBox(height: 16),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 16,
                                  vertical: 10,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.08),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: Colors.white.withValues(alpha: 0.14),
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(
                                      Icons.directions_bus_rounded,
                                      size: 16,
                                      color: Color(0xFF00FF97),
                                    ),
                                    const SizedBox(width: 8),
                                    Flexible(
                                      child: Text(
                                        widget.routeSummary!,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            if (widget.pnr.isNotEmpty) ...[
                              const SizedBox(height: 10),
                              Text(
                                'Booking PNR • ${widget.pnr}',
                                style: const TextStyle(
                                  color: Color(0xFF00FF97),
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.6,
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const Spacer(),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        onPressed: _finish,
                        icon: const Icon(Icons.confirmation_number_outlined, size: 18),
                        label: const Text('View E-Ticket'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: BorderSide(color: Colors.white.withValues(alpha: 0.28)),
                          backgroundColor: Colors.white.withValues(alpha: 0.08),
                          padding: const EdgeInsets.symmetric(vertical: 15),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                          textStyle: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Generating your ticket & QR boarding pass...',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.62),
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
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
