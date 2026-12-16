import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/services/app_localizations.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../providers/auth_provider.dart';
import '../../repository/auth_repository.dart';
import '../widgets/auth_widgets.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _identifierCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _identifierFocus = FocusNode();
  final _passwordFocus = FocusNode();
  bool _obscure = true;
  bool _useOtp = false;
  bool _rememberMe = true;

  @override
  void dispose() {
    _identifierFocus.dispose();
    _passwordFocus.dispose();
    _identifierCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final raw = _identifierCtrl.text.trim();
    final identifier =
        AppValidators.looksLikePhone(raw) ? AppValidators.normalizePhone(raw) : raw;

    if (_useOtp) {
      try {
        final channel = identifier.contains('@') ? 'EMAIL' : 'PHONE';
        final devOtp = await sl<AuthRepository>().sendOtp(
          target: identifier,
          channel: channel,
          purpose: 'LOGIN',
        );
        if (!mounted) return;
        if (devOtp != null) {
          ShowSnackBar.info('Dev Mock OTP: $devOtp');
        }
        final verified = await AppNavigator.push<bool>(context, AppRoutes.otp, extra: {
          'target': identifier,
          'purpose': 'LOGIN',
          'devOtp': devOtp,
        });
        if (!mounted) return;
        if (verified == true) {
          AppNavigator.completeAuth(
            context,
            userRole: ref.read(authProvider).user?.role,
          );
        }
      } catch (e) {
        ShowSnackBar.error(e.toString());
      }
      return;
    }

    final ok = await ref.read(authProvider.notifier).login(
          identifier: identifier,
          password: _passwordCtrl.text,
        );
    if (!mounted) return;
    if (ok) {
      ShowSnackBar.success('Welcome back to LSD Travels');
      AppNavigator.completeAuth(
        context,
        userRole: ref.read(authProvider).user?.role,
      );
    } else {
      ShowSnackBar.error(ref.read(authProvider).errorMessage ?? 'Login failed');
    }
  }

  Future<void> _signInWithGoogle() async {
    final ok = await ref.read(authProvider.notifier).signInWithGoogle();
    if (!mounted) return;
    if (ok) {
      ShowSnackBar.success('Signed in with Google');
      AppNavigator.completeAuth(
        context,
        userRole: ref.read(authProvider).user?.role,
      );
    } else {
      final err = ref.read(authProvider).errorMessage;
      if (err != null && err.isNotEmpty) {
        ShowSnackBar.error(err);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return CommonScaffold(
      backgroundColor: isDark ? AppColors.darkBackground : Colors.white,
      body: SafeArea(
        child: SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.only(top: 16),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const AnimatedAuthLogo(),
                    if ((GoRouter.maybeOf(context)?.canPop() ?? false) ||
                        (Navigator.maybeOf(context)?.canPop() ?? false))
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
                    duration: const Duration(milliseconds: 420),
                    child: Column(
                      children: [
                        const SizedBox(height: 22),
                        Text(
                          'Welcome back',
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Access your tickets, saved travelers, and offers by logging in.',
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.bodyMedium?.copyWith(height: 1.4),
                        ),
                        const SizedBox(height: 18),
                        AuthModeToggle(
                          useOtp: _useOtp,
                          onChanged: (val) => setState(() => _useOtp = val),
                        ),
                        const SizedBox(height: 24),
                        AuthPillField(
                          label: _useOtp ? 'Mobile or Email' : 'Email or Mobile',
                          controller: _identifierCtrl,
                          focusNode: _identifierFocus,
                          textInputAction: _useOtp ? TextInputAction.done : TextInputAction.next,
                          onFieldSubmitted: (_) {
                            if (_useOtp) {
                              _submit();
                            } else {
                              _passwordFocus.requestFocus();
                            }
                          },
                          hintText: 'name@email.com or 9876543210',
                          prefixWidget: AppValidators.looksLikePhone(_identifierCtrl.text)
                              ? CountryCodePrefix(
                                  onTap: () {
                                    final t = _identifierCtrl.text.trim();
                                    if (!t.startsWith('+')) {
                                      _identifierCtrl.text = AppValidators.normalizePhone(t);
                                      setState(() {});
                                    }
                                  },
                                )
                              : null,
                          suffixIcon: (AppValidators.looksLikePhone(_identifierCtrl.text) &&
                                  !_identifierCtrl.text.trim().startsWith('+'))
                              ? TextButton(
                                  onPressed: () {
                                    _identifierCtrl.text =
                                        AppValidators.normalizePhone(_identifierCtrl.text);
                                    setState(() {});
                                  },
                                  child: const Text(
                                    '+91',
                                    style: TextStyle(
                                      color: AppColors.accentRed,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                )
                              : null,
                          helperText: AppValidators.looksLikePhone(_identifierCtrl.text)
                              ? 'Suggested format: ${AppValidators.normalizePhone(_identifierCtrl.text)}'
                              : (_useOtp ? 'Tap +91 or enter 10-digit mobile / email' : null),
                          onChanged: (_) => setState(() {}),
                          validator: AppValidators.emailOrPhone,
                        ),
                        AnimatedSize(
                          duration: const Duration(milliseconds: 240),
                          curve: Curves.easeOutCubic,
                          child: AnimatedSwitcher(
                            duration: const Duration(milliseconds: 200),
                            child: !_useOtp
                                ? Column(
                                    key: const ValueKey('password_fields'),
                                    children: [
                                      const SizedBox(height: 16),
                                      AuthPillField(
                                        label: 'Password',
                                        controller: _passwordCtrl,
                                        focusNode: _passwordFocus,
                                        keyboardType: TextInputType.visiblePassword,
                                        textInputAction: TextInputAction.done,
                                        onFieldSubmitted: (_) => _submit(),
                                        hintText: 'Enter your password',
                                        obscureText: _obscure,
                                        suffixIcon: IconButton(
                                          icon: Icon(
                                            _obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                                            size: 20,
                                          ),
                                          onPressed: () => setState(() => _obscure = !_obscure),
                                        ),
                                        validator: AppValidators.password,
                                      ),
                                      const SizedBox(height: 8),
                                      SizedBox(
                                        width: double.infinity,
                                        child: Wrap(
                                          alignment: WrapAlignment.spaceBetween,
                                          crossAxisAlignment: WrapCrossAlignment.center,
                                          runSpacing: 4,
                                          children: [
                                            InkWell(
                                              onTap: () =>
                                                  setState(() => _rememberMe = !_rememberMe),
                                              borderRadius: BorderRadius.circular(8),
                                              child: Row(
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  SizedBox(
                                                    width: 24,
                                                    height: 24,
                                                    child: Checkbox(
                                                      value: _rememberMe,
                                                      activeColor: AppColors.accentRed,
                                                      shape: RoundedRectangleBorder(
                                                        borderRadius: BorderRadius.circular(5),
                                                      ),
                                                      onChanged: (v) =>
                                                          setState(() => _rememberMe = v ?? true),
                                                    ),
                                                  ),
                                                  const SizedBox(width: 6),
                                                  Text(
                                                    'Remember me',
                                                    style: Theme.of(context)
                                                        .textTheme
                                                        .bodyMedium
                                                        ?.copyWith(fontSize: 13),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            TextButton(
                                              onPressed: () => AppNavigator.push(
                                                  context, AppRoutes.forgotPassword),
                                              child: const Text(
                                                'Forgot password?',
                                                style: TextStyle(
                                                  color: AppColors.accentRed,
                                                  fontSize: 13,
                                                  fontWeight: FontWeight.w600,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  )
                                : const SizedBox(key: ValueKey('otp_spacer'), height: 22),
                          ),
                        ),
                        const SizedBox(height: 16),
                        AuthPillButton(
                          label: _useOtp ? 'Send OTP' : 'Sign in',
                          isLoading: auth.isLoading,
                          onPressed: _submit,
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Expanded(child: Divider(color: Colors.grey.shade300)),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 10),
                              child: Text(
                                'OR',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.grey.shade500,
                                ),
                              ),
                            ),
                            Expanded(child: Divider(color: Colors.grey.shade300)),
                          ],
                        ),
                        const SizedBox(height: 14),
                        SizedBox(
                          width: double.infinity,
                          height: 52,
                          child: OutlinedButton.icon(
                            onPressed: auth.isLoading ? null : _signInWithGoogle,
                            style: OutlinedButton.styleFrom(
                              shape: const StadiumBorder(),
                              side: BorderSide(color: Colors.grey.shade300),
                            ),
                            icon: const Icon(Icons.g_mobiledata_rounded, size: 28, color: AppColors.accentRed),
                            label: Text(
                              ref.watch(stringsProvider).tr('continue_google'),
                              style: const TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                        ),
                        const SizedBox(height: 22),
                        Wrap(
                          alignment: WrapAlignment.center,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            Text(
                              "Don't have an account?",
                              style: Theme.of(context).textTheme.bodyMedium,
                            ),
                            TextButton(
                              onPressed: () async {
                                final registered =
                                    await AppNavigator.push<bool>(context, AppRoutes.register);
                                if (!context.mounted) return;
                                if (registered == true) {
                                  AppNavigator.completeAuth(context);
                                }
                              },
                              child: const Text(
                                'Sign up',
                                style: TextStyle(
                                  color: AppColors.accentRed,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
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
      ),
    );
  }
}
