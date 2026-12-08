import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'show_snack_bar.dart';

/// Global back-press coordinator shared across [GlobalPopScope] and [GlobalBackButtonDispatcher].
class BackExitGuard {
  BackExitGuard._();

  static DateTime? _lastRootBackAttempt;

  /// Handles a back press when there are no routes left to pop on the stack.
  /// Returns `true` if exit was intercepted (keep app open), or `false`
  /// if the user explicitly confirmed exit with a second back press within 2s.
  static bool handleRootBack({VoidCallback? onBeforeExitPrompt}) {
    if (onBeforeExitPrompt != null) {
      onBeforeExitPrompt();
      return true;
    }

    final now = DateTime.now();
    if (_lastRootBackAttempt == null ||
        now.difference(_lastRootBackAttempt!) > const Duration(seconds: 2)) {
      _lastRootBackAttempt = now;
      ShowSnackBar.info('Press back again to exit LSD Travels');
      return true;
    }
    return false;
  }

  static void reset() {
    _lastRootBackAttempt = null;
  }
}

/// Reusable root-aware [PopScope] that allows normal back navigation whenever
/// there is a previous route in the stack, and intercepts back presses on the
/// root route to prevent accidental application exit.
class GlobalPopScope extends StatelessWidget {
  const GlobalPopScope({
    super.key,
    required this.child,
    this.onRootBackIntercepted,
    this.forceInterceptAtRoot = false,
  });

  final Widget child;
  final bool Function()? onRootBackIntercepted;
  final bool forceInterceptAtRoot;

  @override
  Widget build(BuildContext context) {
    final router = GoRouter.maybeOf(context);
    final navigatorCanPop = Navigator.maybeOf(context)?.canPop() ?? false;
    final routerCanPop = router?.canPop() ?? false;
    final hasHistory = navigatorCanPop || routerCanPop;

    final shouldAllowPop = hasHistory && !forceInterceptAtRoot;

    return PopScope(
      canPop: shouldAllowPop,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;

        if (hasHistory) {
          if (router != null && router.canPop()) {
            router.pop();
          } else {
            Navigator.maybeOf(context)?.maybePop();
          }
          return;
        }

        if (onRootBackIntercepted != null && onRootBackIntercepted!()) {
          return;
        }

        final keepOpen = BackExitGuard.handleRootBack();
        if (!keepOpen) {
          SystemNavigator.pop();
        }
      },
      child: child,
    );
  }
}

/// Root-level [RootBackButtonDispatcher] that delegates normal back presses to
/// GoRouter (including nested shell navigators) and intercepts pops that would
/// otherwise exit the application from the root screen.
class GlobalBackButtonDispatcher extends RootBackButtonDispatcher {
  GlobalBackButtonDispatcher({required GoRouter router}) : _router = router;

  final GoRouter _router;

  @override
  Future<bool> didPopRoute() async {
    // Allow GoRouter (and any nested branch Navigator, dialog, or PopScope) to handle first.
    final handled = await super.didPopRoute();
    if (handled) {
      return true;
    }

    // Fallback: if no route can pop, prevent accidental exit on single back press.
    if (!_router.canPop()) {
      final keepOpen = BackExitGuard.handleRootBack();
      if (keepOpen) return true;
    }
    return false;
  }
}
