import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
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

    return CommonScaffold(
      enableGlobalPopScope: false,
      appBar: CommonAppBar(
        title: 'LSD Travels',
        subtitle: user != null ? 'Hello, ${user.fullName}' : 'Signature Luxury Coaches',
        showBrandBadge: true,
        automaticallyImplyLeading: false,
        actions: [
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
                child: ListView(
                  padding: const EdgeInsets.only(bottom: 24),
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
                            'Where are you travelling next?',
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
    );
  }
}
