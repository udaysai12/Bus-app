import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../providers/auth_provider.dart';
import '../../repository/auth_repository.dart';
import '../widgets/auth_widgets.dart';

class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({
    super.key,
    required this.target,
    required this.purpose,
    this.devOtp,
  });

  final String target;
  final String purpose;
  final String? devOtp;

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  final _otpCtrl = TextEditingController();
  int _secondsLeft = 30;
  Timer? _timer;
  bool _verifying = false;

  @override
  void initState() {
    super.initState();
    if (widget.devOtp != null) {
      _otpCtrl.text = widget.devOtp!;
    }
    _startCountdown();
  }

  void _startCountdown() {
    _timer?.cancel();
    setState(() => _secondsLeft = 30);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_secondsLeft <= 1) {
        t.cancel();
        if (mounted) setState(() => _secondsLeft = 0);
      } else if (mounted) {
        setState(() => _secondsLeft--);
      }
    });
  }

  Future<void> _resend() async {
    try {
      final channel = widget.target.contains('@') ? 'EMAIL' : 'PHONE';
      final otp = await sl<AuthRepository>().sendOtp(
        target: widget.target,
        channel: channel,
        purpose: widget.purpose,
      );
      if (otp != null) {
        ShowSnackBar.info('Dev Mock OTP: $otp');
      } else {
        ShowSnackBar.success('OTP resent');
      }
      _startCountdown();
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _verify() async {
    final otp = _otpCtrl.text.trim();
    if (otp.length != 6) {
      ShowSnackBar.error('Enter the 6-digit OTP');
      return;
    }
    setState(() => _verifying = true);
    try {
      if (widget.purpose == 'LOGIN') {
        final ok = await ref.read(authProvider.notifier).login(
              identifier: widget.target,
              otp: otp,
            );
        if (!mounted) return;
        if (ok) {
          ShowSnackBar.success('OTP verified');
          AppNavigator.completeAuth(
            context,
            userRole: ref.read(authProvider).user?.role,
          );
        } else {
          ShowSnackBar.error(ref.read(authProvider).errorMessage ?? 'OTP login failed');
        }
      } else {
        await sl<AuthRepository>().verifyOtp(
          target: widget.target,
          purpose: widget.purpose,
          otp: otp,
        );
        if (!mounted) return;
        ShowSnackBar.success('Verification complete');
        context.pop(true);
      }
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _verifying = false);
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _otpCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return CommonScaffold(
      backgroundColor: isDark ? AppColors.darkBackground : Colors.white,
      body: SafeArea(
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.all(24),
          child: SlideFadeEntrance(
            offsetX: -0.06,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                AuthBackButton(onPressed: () => AppNavigator.popOrHome(context)),
                const SizedBox(height: 36),
                Center(
                  child: Text(
                    'Enter OTP Code',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                ),
                const SizedBox(height: 10),
                Center(
                  child: Text(
                    "We've sent a one-time verification code to ${widget.target}. Enter the code below to verify your account.",
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(height: 1.45),
                  ),
                ),
                const SizedBox(height: 28),
                OtpDigitRow(controller: _otpCtrl),
                const SizedBox(height: 28),
                AuthPillButton(
                  label: 'Continue',
                  isLoading: _verifying,
                  onPressed: _verify,
                ),
                const SizedBox(height: 20),
                Center(
                  child: _secondsLeft > 0
                      ? Text(
                          "Didn't get OTP? Resend in $_secondsLeft s",
                          style: const TextStyle(color: AppColors.secondaryText, fontSize: 13),
                        )
                      : TextButton(
                          onPressed: _resend,
                          child: const Text(
                            "Didn't get OTP? Resend OTP",
                            style: TextStyle(
                              color: AppColors.accentRed,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                ),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
