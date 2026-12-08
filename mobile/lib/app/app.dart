import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../core/config/env_config.dart';
import '../core/theme/app_theme.dart';
import '../core/widgets/global_pop_scope.dart';
import '../features/profile/profile.dart';
import 'routes/app_router.dart';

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
    Future.microtask(() => ref.read(themeModeProvider.notifier).loadSaved());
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
