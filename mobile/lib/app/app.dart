import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../core/config/env_config.dart';
import '../core/di/injection_container.dart';
import '../core/network/dio_client.dart';
import '../core/network/socket_service.dart';
import '../core/services/app_localizations.dart';
import '../core/services/destination_alert_service.dart';
import '../core/services/fcm_push_service.dart';
import '../core/theme/app_theme.dart';
import '../core/widgets/global_pop_scope.dart';
import '../features/profile/profile.dart';
import 'routes/app_router.dart';
import 'routes/route_names.dart';

class LsdTravelsApp extends ConsumerStatefulWidget {
  const LsdTravelsApp({super.key});

  @override
  ConsumerState<LsdTravelsApp> createState() => _LsdTravelsAppState();
}

class _LsdTravelsAppState extends ConsumerState<LsdTravelsApp> {
  late final GoRouter _router = createAppRouter();
  late final GlobalBackButtonDispatcher _backDispatcher =
      GlobalBackButtonDispatcher(router: _router);
  late final ThemeData _lightTheme = AppTheme.light();
  late final ThemeData _darkTheme = AppTheme.dark();

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(themeModeProvider.notifier).loadSaved();
      ref.read(languageProvider.notifier).loadSaved();
      DestinationAlertService.requestPermissionIfNeeded();
      FcmPushService.init(AppRoutes.navigatorKey);
      sl<SocketService>().onDestinationAlert((payload) {
        sl<DioClient>().invalidateCache('notifications_list');
        DestinationAlertService.handleSocketAlert(
          payload,
          AppRoutes.navigatorKey,
        );
      });
      sl<SocketService>().onUserNotification((payload) {
        sl<DioClient>().invalidateCache('notifications_list');
        DestinationAlertService.handleUserNotification(payload);
      });
    });
  }

  @override
  void dispose() {
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final themeMode = ref.watch(themeModeProvider);

    return MaterialApp.router(
      title: EnvConfig.appName,
      debugShowCheckedModeBanner: false,
      theme: _lightTheme,
      darkTheme: _darkTheme,
      themeMode: themeMode,
      themeAnimationDuration: const Duration(milliseconds: 360),
      themeAnimationCurve: Curves.easeInOutCubic,
      builder: (context, child) {
        final mq = MediaQuery.of(context);
        final isDark = Theme.of(context).brightness == Brightness.dark;
        return MediaQuery(
          data: mq.copyWith(
            textScaler: mq.textScaler.clamp(minScaleFactor: 0.85, maxScaleFactor: 1.2),
          ),
          child: AnnotatedRegion(
            value: isDark ? AppTheme.darkOverlayStyle : AppTheme.lightOverlayStyle,
            child: child ?? const SizedBox.shrink(),
          ),
        );
      },
      routeInformationProvider: _router.routeInformationProvider,
      routeInformationParser: _router.routeInformationParser,
      routerDelegate: _router.routerDelegate,
      backButtonDispatcher: _backDispatcher,
    );
  }
}
