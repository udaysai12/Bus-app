import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lottie/lottie.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/storage/local_storage.dart';
import '../../../../core/widgets/adaptive_mobile_layout.dart';
import '../../../../core/widgets/coach_illustration.dart';
import '../../../../core/widgets/global_pop_scope.dart';
import '../../../authentication/authentication.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({
    super.key,
    this.bootstrapDelay = const Duration(milliseconds: 2200),
    this.autoBootstrap = true,
  });

  final Duration bootstrapDelay;
  final bool autoBootstrap;

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _fade;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    )..forward();
    _fade = CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic);
    if (widget.autoBootstrap) {
      _bootstrap();
    }
  }

  Future<void> _bootstrap() async {
    await Future.wait([
      ref.read(authProvider.notifier).restoreSession(),
      Future<void>.delayed(widget.bootstrapDelay),
    ]);
    if (!mounted) return;

    final authState = ref.read(authProvider);
    if (authState.isAuthenticated) {
      AppNavigator.resetRoot(
        context,
        AppNavigator.homeRouteForRole(authState.user?.role),
      );
      return;
    }

    final onboardingDone = await sl<LocalStorageService>().isOnboardingDone();
    if (!mounted) return;
    AppNavigator.resetRoot(
      context,
      onboardingDone ? AppRoutes.login : AppRoutes.onboarding,
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return GlobalPopScope(
      child: Scaffold(
        backgroundColor: Colors.white,
        body: AdaptiveMobileLayout(
          child: Center(
            child: FadeTransition(
              opacity: _fade,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28),
                child: Center(
                  child: SizedBox(
                    height: 260,
                    width: 300,
                    child: Lottie.asset(
                      'assets/animations/bus_transport.json',
                      fit: BoxFit.contain,
                      repeat: true,
                      errorBuilder: (_, __, ___) => const CoachIllustration(height: 150),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
