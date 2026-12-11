import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../repository/auth_repository.dart';
import '../widgets/auth_widgets.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _identifierCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _newPassCtrl = TextEditingController();
  bool _otpSent = false;
  bool _loading = false;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _otpCtrl.dispose();
    _newPassCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendOtp() async {
    final err = AppValidators.emailOrPhone(_identifierCtrl.text);
    if (err != null) {
      ShowSnackBar.error(err);
      return;
    }
    final raw = _identifierCtrl.text.trim();
    final identifier =
        AppValidators.looksLikePhone(raw) ? AppValidators.normalizePhone(raw) : raw;
    setState(() => _loading = true);
    try {
      final devOtp = await sl<AuthRepository>().forgotPassword(identifier);
      if (!mounted) return;
      setState(() {
        _otpSent = true;
        if (devOtp != null) _otpCtrl.text = devOtp;
      });
      ShowSnackBar.success(devOtp != null ? 'Reset OTP sent (Mock: $devOtp)' : 'Reset OTP sent');
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resetPassword() async {
    final passErr = AppValidators.password(_newPassCtrl.text);
    if (passErr != null) {
      ShowSnackBar.error(passErr);
      return;
    }
    final raw = _identifierCtrl.text.trim();
    final identifier =
        AppValidators.looksLikePhone(raw) ? AppValidators.normalizePhone(raw) : raw;
    setState(() => _loading = true);
    try {
      await sl<AuthRepository>().resetPassword(
        identifier: identifier,
        otp: _otpCtrl.text.trim(),
        newPassword: _newPassCtrl.text,
      );
      if (!mounted) return;
      ShowSnackBar.success('Password updated! Please sign in');
      context.pop();
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return CommonScaffold(
      backgroundColor: isDark ? AppColors.darkBackground : Colors.white,
      body: SafeArea(
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.only(top: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const AnimatedAuthLogo(),
                  Padding(
                    padding: const EdgeInsets.only(right: 16),
                    child: AuthBackButton(
                      onPressed: () => AppNavigator.popOrHome(context),
                    ),
                  ),
                ],
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: SlideFadeEntrance(
                  offsetX: -0.06,
                  child: Column(
                    children: [
                      const SizedBox(height: 22),
                      Text(
                        'Reset Password',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Enter your registered email or mobile number to receive a verification OTP.',
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(height: 1.45),
                      ),
                      const SizedBox(height: 24),
                      AuthPillField(
                        label: 'Email or Mobile Number',
                        controller: _identifierCtrl,
                        hintText: 'name@email.com or 9876543210',
                        prefixWidget: AppValidators.looksLikePhone(_identifierCtrl.text)
                            ? CountryCodePrefix(
                                onTap: () {
                                  if (!_identifierCtrl.text.trim().startsWith('+')) {
                                    _identifierCtrl.text =
                                        AppValidators.normalizePhone(_identifierCtrl.text);
                                    setState(() {});
                                  }
                                },
                              )
                            : null,
                        helperText: 'Mobile format: +91 9876543210 (10 digits auto-add +91)',
                        onChanged: (_) => setState(() {}),
                      ),
                      if (_otpSent) ...[
                        const SizedBox(height: 18),
                        OtpDigitRow(controller: _otpCtrl),
                        const SizedBox(height: 18),
                        AuthPillField(
                          label: 'New Password',
                          controller: _newPassCtrl,
                          hintText: 'Enter new password',
                          keyboardType: TextInputType.visiblePassword,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _resetPassword(),
                          obscureText: true,
                        ),
                      ],
                      const SizedBox(height: 24),
                      AuthPillButton(
                        label: _otpSent ? 'Update Password' : 'Send Reset OTP',
                        isLoading: _loading,
                        onPressed: _otpSent ? _resetPassword : _sendOtp,
                      ),
                      const SizedBox(height: 28),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
