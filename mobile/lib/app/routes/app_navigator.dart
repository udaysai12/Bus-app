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
  /// - If pushed from an in-app screen (e.g. SeatSelection), pops back to it.
  /// - Otherwise navigates to Home while keeping shell navigation healthy.
  static void completeAuth(BuildContext context) {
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
