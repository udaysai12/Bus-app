import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'route_names.dart';

abstract final class AppNavigator {
  static const Set<String> _shellBranchRoutes = {
    AppRoutes.home,
    AppRoutes.myBookings,
    AppRoutes.offers,
    AppRoutes.profile,
  };

  static const Set<String> _authRoutes = {
    AppRoutes.splash,
    AppRoutes.onboarding,
    AppRoutes.login,
    AppRoutes.register,
    AppRoutes.otp,
    AppRoutes.forgotPassword,
    AppRoutes.resetPassword,
  };

  /// Navigates to [route]. Shell branch tabs switch via `context.go` to avoid
  /// pushing duplicate [StatefulShellBranch] pages; all other routes push onto
  /// the stack while avoiding consecutive duplicates.
  static Future<T?> push<T>(
    BuildContext context,
    String route, {
    Object? extra,
    bool allowDuplicate = false,
  }) {
    if (_shellBranchRoutes.contains(route)) {
      context.go(route, extra: extra);
      return Future<T?>.value(null);
    }
    if (!allowDuplicate) {
      final current = GoRouterState.of(context).matchedLocation;
      if (current == route && extra == null) {
        return Future<T?>.value(null);
      }
    }
    return context.push<T>(route, extra: extra);
  }

  /// Pops the current route if possible; otherwise navigates to [AppRoutes.home].
  static void popOrHome(BuildContext context, [Object? result]) {
    if (context.canPop()) {
      context.pop(result);
    } else {
      context.go(AppRoutes.home);
    }
  }

  /// Completes an authentication flow:
  /// - If an in-app (non-auth) route sits underneath the auth flow, pops back to it with `true`.
  /// - Otherwise goes directly to [AppRoutes.home] so stacked auth screens (e.g. Login -> OTP)
  ///   never pop back onto Login/Onboarding.
  static void completeAuth(BuildContext context) {
    final router = GoRouter.maybeOf(context);
    if (router != null) {
      final matches = router.routerDelegate.currentConfiguration.matches;
      final hasInAppCaller = matches.length > 1 &&
          matches
              .take(matches.length - 1)
              .any((m) => !_authRoutes.contains(m.matchedLocation));
      if (!hasInAppCaller) {
        context.go(AppRoutes.home);
        return;
      }
    }
    if (context.canPop()) {
      context.pop(true);
    } else {
      context.go(AppRoutes.home);
    }
  }

  /// Replaces stack when resetting root or switching shell branch (logout / booking done).
  static void resetRoot(BuildContext context, String route, {Object? extra}) {
    context.go(route, extra: extra);
  }
}
