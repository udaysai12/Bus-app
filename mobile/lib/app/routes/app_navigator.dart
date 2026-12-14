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

  /// Replaces the current top route without keeping it on the back stack.
  static void replace(
    BuildContext context,
    String route, {
    Object? extra,
  }) {
    context.pushReplacement(route, extra: extra);
  }

  /// Pops the current route if possible; otherwise navigates to [AppRoutes.home].
  static void popOrHome(BuildContext context, [Object? result]) {
    if (context.canPop()) {
      context.pop(result);
    } else {
      context.go(AppRoutes.home);
    }
  }

  static String homeRouteForRole(String? role) {
    switch ((role ?? '').toUpperCase()) {
      case 'CONDUCTOR':
        return AppRoutes.conductorTrips;
      case 'DRIVER':
        return AppRoutes.driverTrips;
      default:
        return AppRoutes.home;
    }
  }

  /// Completes an authentication flow:
  /// - Crew roles (CONDUCTOR / DRIVER) go straight to their dedicated workspace.
  /// - Customers: if an in-app (non-auth) route sits underneath, pops back to it with `true`;
  ///   otherwise goes directly to [AppRoutes.home].
  static void completeAuth(BuildContext context, {String? userRole}) {
    final normalized = (userRole ?? '').toUpperCase();
    if (normalized == 'CONDUCTOR' || normalized == 'DRIVER') {
      context.go(homeRouteForRole(normalized));
      return;
    }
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
