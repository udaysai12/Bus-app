import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lsd_travels/app/routes/app_navigator.dart';
import 'package:lsd_travels/app/routes/route_names.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/features/authentication/UI/screens/register_screen.dart';
import 'package:lsd_travels/features/home/UI/widgets/search_card_widget.dart';

void main() {
  setUpAll(() async {
    await initDependencies();
  });

  testWidgets(
    'AppNavigator.completeAuth exits Login -> OTP flow directly to Home',
    (tester) async {
      final router = GoRouter(
        initialLocation: AppRoutes.login,
        routes: [
          GoRoute(
            path: AppRoutes.login,
            builder: (context, _) => Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  final ok = await AppNavigator.push<bool>(context, AppRoutes.otp);
                  if (!context.mounted) return;
                  if (ok == true) {
                    AppNavigator.completeAuth(context);
                  }
                },
                child: const Text('Go OTP'),
              ),
            ),
          ),
          GoRoute(
            path: AppRoutes.otp,
            builder: (context, _) => Scaffold(
              body: ElevatedButton(
                onPressed: () => AppNavigator.completeAuth(context),
                child: const Text('Verify OTP'),
              ),
            ),
          ),
          GoRoute(
            path: AppRoutes.home,
            builder: (_, __) => const Scaffold(body: Text('Home Destination')),
          ),
        ],
      );

      await tester.pumpWidget(MaterialApp.router(routerConfig: router));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Go OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Verify OTP'), findsOneWidget);

      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();
      expect(find.text('Home Destination'), findsOneWidget);
      expect(find.text('Go OTP'), findsNothing);
    },
  );

  testWidgets(
    'AppNavigator.completeAuth returns true from Login -> OTP back to in-app caller',
    (tester) async {
      bool? returnedAuthResult;

      final router = GoRouter(
        initialLocation: AppRoutes.home,
        routes: [
          GoRoute(
            path: AppRoutes.home,
            builder: (context, _) => Scaffold(
              body: ElevatedButton(
                onPressed: () => AppNavigator.push(context, AppRoutes.support),
                child: const Text('Open Support'),
              ),
            ),
          ),
          GoRoute(
            path: AppRoutes.support,
            builder: (context, _) => Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  returnedAuthResult = await AppNavigator.push<bool>(
                    context,
                    AppRoutes.login,
                  );
                },
                child: const Text('Sign In From Support'),
              ),
            ),
          ),
          GoRoute(
            path: AppRoutes.login,
            builder: (context, _) => Scaffold(
              body: ElevatedButton(
                onPressed: () async {
                  final ok = await AppNavigator.push<bool>(context, AppRoutes.otp);
                  if (!context.mounted) return;
                  if (ok == true) {
                    AppNavigator.completeAuth(context);
                  }
                },
                child: const Text('Go OTP'),
              ),
            ),
          ),
          GoRoute(
            path: AppRoutes.otp,
            builder: (context, _) => Scaffold(
              body: ElevatedButton(
                onPressed: () => AppNavigator.completeAuth(context),
                child: const Text('Verify OTP'),
              ),
            ),
          ),
        ],
      );

      await tester.pumpWidget(ProviderScope(child: MaterialApp.router(routerConfig: router)));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Open Support'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sign In From Support'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Go OTP'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Verify OTP'));
      await tester.pumpAndSettle();

      expect(find.text('Sign In From Support'), findsOneWidget);
      expect(returnedAuthResult, isTrue);
    },
  );

  testWidgets(
    'RegisterScreen enables keyboard resize and keeps Password field visible when focused',
    (tester) async {
      tester.view.physicalSize = const Size(390, 700);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetViewInsets);

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const RegisterScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));
      expect(scaffold.resizeToAvoidBottomInset, isTrue);

      final passwordField = find.widgetWithText(TextFormField, 'Enter your password');
      await tester.tap(passwordField);
      await tester.pump();

      // Simulate Android soft keyboard opening (320px tall on 700px screen).
      tester.view.viewInsets = const FakeViewPadding(bottom: 320);
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pumpAndSettle();

      final rect = tester.getRect(passwordField);
      expect(rect.top, greaterThanOrEqualTo(0));
      expect(rect.bottom, lessThanOrEqualTo(700 - 320));
    },
  );

  testWidgets(
    'SearchCardWidget Journey Date bar aligns cleanly across mini and large screens',
    (tester) async {
      for (final width in const [320.0, 360.0, 390.0, 430.0]) {
        tester.view.physicalSize = Size(width, 760);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.resetPhysicalSize);

        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              theme: AppTheme.light(),
              home: Scaffold(
                body: SingleChildScrollView(
                  padding: const EdgeInsets.all(16),
                  child: const SearchCardWidget(),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('JOURNEY DATE'), findsOneWidget);
        expect(find.text('Today'), findsOneWidget);
        expect(find.text('Tomorrow'), findsOneWidget);

        final todayRect = tester.getRect(find.text('Today'));
        final tomorrowRect = tester.getRect(find.text('Tomorrow'));
        expect(
          (todayRect.top - tomorrowRect.top).abs(),
          lessThan(2.0),
          reason: 'Today and Tomorrow chips should share one clean row at width $width',
        );
        expect(tester.takeException(), isNull);
      }
    },
  );
}
