import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/services/app_localizations.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';
import '../../../locations/locations.dart';
import '../widgets/home_sections_widget.dart';
import '../widgets/search_card_widget.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key, this.autoLoad = true});

  final bool autoLoad;

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.autoLoad) {
      Future.microtask(() => ref.read(tripQueryProvider.notifier).loadInitial());
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final trip = ref.watch(tripQueryProvider);
    final s = ref.watch(stringsProvider);
    final langCode = ref.watch(languageProvider);

    return CommonScaffold(
      enableGlobalPopScope: false,
      appBar: CommonAppBar(
        title: 'LSD Travels',
        subtitle: user != null ? '${s.tr('hello')}, ${user.fullName}' : s.tr('signature_coaches'),
        showBrandBadge: true,
        automaticallyImplyLeading: false,
        actions: [
          PopupMenuButton<String>(
            tooltip: s.tr('language'),
            initialValue: langCode,
            onSelected: (code) async {
              await ref.read(languageProvider.notifier).setLanguage(code);
              if (user != null) {
                await ref.read(authProvider.notifier).updateProfile({'preferredLanguage': code});
              }
            },
            itemBuilder: (_) => AppStrings.supportedLanguages
                .map(
                  (l) => PopupMenuItem<String>(
                    value: l['code']!,
                    child: Text('${l['native']} (${l['name']})'),
                  ),
                )
                .toList(),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.accentRed.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  langCode.toUpperCase(),
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: AppColors.accentRed,
                  ),
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: 'Support & Help',
            onPressed: () => AppNavigator.push(context, AppRoutes.support),
            icon: const Icon(Icons.headset_mic_outlined),
          ),
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => AppNavigator.push(context, AppRoutes.notifications),
            icon: const Icon(Icons.notifications_none_rounded),
          ),
        ],
      ),
      body: SmoothStateSwitcher(
        child: trip.isLoading && trip.popularCities.isEmpty
            ? const BusLoadingView(
                key: ValueKey('home_loading'),
                message: 'Preparing luxury routes...',
              )
            : RefreshIndicator(
                key: const ValueKey('home_content'),
                onRefresh: () =>
                    ref.read(tripQueryProvider.notifier).loadInitial(forceRefresh: true),
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.only(bottom: 24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Container(
                        padding: const EdgeInsets.fromLTRB(16, 14, 16, 22),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: Theme.of(context).brightness == Brightness.dark
                                ? [AppColors.darkCard, AppColors.darkBackground]
                                : [Colors.white, AppColors.background],
                          ),
                          borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              s.tr('where_next'),
                              style: Theme.of(context).textTheme.titleLarge,
                            ),
                            const SizedBox(height: 14),
                            const SearchCardWidget(),
                          ],
                        ),
                      ),
                      const Padding(
                        padding: EdgeInsets.fromLTRB(16, 20, 16, 0),
                        child: HomeSectionsWidget(),
                      ),
                    ],
                  ),
                ),
              ),
      ),
    );
  }
}
