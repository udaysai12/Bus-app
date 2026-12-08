import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lsd_travels/app/routes/app_navigator.dart';
import 'package:lsd_travels/app/routes/route_names.dart';
import 'package:lsd_travels/app/shell/main_navigation_shell.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/core/widgets/common_app_bar.dart';
import 'package:lsd_travels/core/widgets/common_scaffold.dart';
import 'package:lsd_travels/core/widgets/global_pop_scope.dart';

void main() {
  setUpAll(() async {
    await initDependencies();
  });

  setUp(() {
    BackExitGuard.reset();
  });

  GoRouter buildTestRouter() {
    return GoRouter(
      navigatorKey: AppRoutes.navigatorKey,
      initialLocation: AppRoutes.home,
      routes: [
        StatefulShellRoute.indexedStack(
          builder: (context, state, shell) => MainNavigationShell(navigationShell: shell),
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: AppRoutes.home,
                  builder: (context, _) => CommonScaffold(
                    enableGlobalPopScope: false,
                    appBar: const CommonAppBar(title: 'Screen A - Home'),
                    body: Center(
                      child: ElevatedButton(
                        onPressed: () => AppNavigator.push(context, '/screen-b'),
                        child: const Text('Go B'),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: AppRoutes.myBookings,
                  builder: (_, __) => const CommonScaffold(
                    enableGlobalPopScope: false,
                    appBar: CommonAppBar(title: 'Bookings Tab'),
                    body: Center(child: Text('Bookings Content')),
                  ),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: AppRoutes.offers,
                  builder: (_, __) => const CommonScaffold(
                    enableGlobalPopScope: false,
                    appBar: CommonAppBar(title: 'Offers Tab'),
                    body: Center(child: Text('Offers Content')),
                  ),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: AppRoutes.profile,
                  builder: (_, __) => const CommonScaffold(
                    enableGlobalPopScope: false,
                    appBar: CommonAppBar(title: 'Account Tab'),
                    body: Center(child: Text('Account Content')),
                  ),
                ),
              ],
            ),
          ],
        ),
        GoRoute(
          path: '/screen-b',
          builder: (context, _) => CommonScaffold(
            appBar: const CommonAppBar(title: 'Screen B'),
            body: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ElevatedButton(
                    onPressed: () => AppNavigator.push(context, '/screen-c'),
                    child: const Text('Go C'),
                  ),
                  ElevatedButton(
                    onPressed: () => AppNavigator.push(context, '/screen-b'),
                    child: const Text('Dup B'),
                  ),
                ],
              ),
            ),
          ),
        ),
        GoRoute(
          path: '/screen-c',
          builder: (_, __) => const CommonScaffold(
            appBar: CommonAppBar(title: 'Screen C'),
            body: Center(child: Text('Final Screen')),
          ),
        ),
      ],
    );
  }

  testWidgets(
    'preserves Screen A -> B -> C history, blocks duplicate push, and intercepts root back',
    (tester) async {
      final router = buildTestRouter();
      final dispatcher = GlobalBackButtonDispatcher(router: router);

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp.router(
            theme: AppTheme.light(),
            routeInformationProvider: router.routeInformationProvider,
            routeInformationParser: router.routeInformationParser,
            routerDelegate: router.routerDelegate,
            backButtonDispatcher: dispatcher,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Screen A (Home)
      expect(find.text('Screen A - Home'), findsOneWidget);

      // Push Screen B
      await tester.tap(find.text('Go B'));
      await tester.pumpAndSettle();
      expect(find.text('Screen B'), findsOneWidget);

      // Duplicate push of /screen-b should be ignored
      await tester.tap(find.text('Dup B'));
      await tester.pumpAndSettle();
      expect(find.text('Screen B'), findsOneWidget);

      // Push Screen C
      await tester.tap(find.text('Go C'));
      await tester.pumpAndSettle();
      expect(find.text('Screen C'), findsOneWidget);

      // System Back: C -> B
      final poppedC = await dispatcher.didPopRoute();
      await tester.pumpAndSettle();
      expect(poppedC, isTrue);
      expect(find.text('Screen B'), findsOneWidget);

      // System Back: B -> A
      final poppedB = await dispatcher.didPopRoute();
      await tester.pumpAndSettle();
      expect(poppedB, isTrue);
      expect(find.text('Screen A - Home'), findsOneWidget);

      // Switch to Bookings tab, press Back -> returns to Home tab instead of quitting
      await tester.tap(find.text('Bookings'));
      await tester.pumpAndSettle();
      expect(find.text('Bookings Content'), findsOneWidget);

      final tabBack = await dispatcher.didPopRoute();
      await tester.pumpAndSettle();
      expect(tabBack, isTrue);
      expect(find.text('Screen A - Home'), findsOneWidget);

      // System Back on root Home screen -> intercepted (returns true, does NOT exit)
      final rootBack = await dispatcher.didPopRoute();
      await tester.pumpAndSettle();
      expect(rootBack, isTrue);
      expect(find.text('Screen A - Home'), findsOneWidget);
      expect(find.text('Press back again to exit LSD Travels'), findsOneWidget);
      await tester.pump(const Duration(seconds: 4));
    },
  );
}
