import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';
import '../../../booking_summary/booking_summary.dart';
import '../widgets/booking_card_widget.dart';

class MyBookingsScreen extends ConsumerStatefulWidget {
  const MyBookingsScreen({super.key});

  @override
  ConsumerState<MyBookingsScreen> createState() => _MyBookingsScreenState();
}

class _MyBookingsScreenState extends ConsumerState<MyBookingsScreen> {
  int _tabIndex = 0;
  int _loadSeq = 0;
  final Map<int, List<Map<String, dynamic>>> _tabBookings = {};
  bool _loading = true;
  String? _error;

  static const _tabs = ['upcoming', 'completed', 'cancelled'];
  static const _tabLabels = ['Upcoming', 'Completed', 'Cancelled'];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool forceRefresh = false}) async {
    final targetTab = _tabIndex;
    final seq = ++_loadSeq;
    if (!ref.read(authProvider).isAuthenticated) {
      setState(() {
        _loading = false;
        _tabBookings.clear();
      });
      return;
    }

    final hasExisting = _tabBookings.containsKey(targetTab);
    setState(() {
      _loading = !hasExisting || forceRefresh;
      _error = null;
    });

    try {
      if (forceRefresh) {
        await sl<DioClient>().invalidateCachePrefix('bookings_');
        if (mounted && forceRefresh) {
          _tabBookings.removeWhere((k, _) => k != targetTab);
        }
      }
      final tab = _tabs[targetTab];
      final res = await sl<DioClient>().get(
        ApiEndpoints.bookings,
        query: {'tab': tab},
        cacheKey: 'bookings_tab_$tab',
        cacheTtl: const Duration(minutes: 2),
        forceRefresh: forceRefresh,
      );
      if (!mounted || seq != _loadSeq) return;
      final list = (res['data'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
      setState(() {
        _tabBookings[targetTab] = list;
        _loading = false;
      });
    } catch (e) {
      if (mounted && seq == _loadSeq) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  void _selectTab(int idx) {
    if (_tabIndex == idx) return;
    setState(() => _tabIndex = idx);
    _load();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AuthState>(authProvider, (prev, next) {
      if (prev?.isAuthenticated != next.isAuthenticated) {
        _tabBookings.clear();
        _load(forceRefresh: next.isAuthenticated);
      }
    });
    ref.listen<CheckoutState>(checkoutProvider, (prev, next) {
      if (next.createdBooking != null && next.createdBooking != prev?.createdBooking) {
        _tabBookings.clear();
        sl<DioClient>().invalidateCachePrefix('bookings_');
        _load(forceRefresh: true);
      }
    });

    final authed = ref.watch(authProvider).isAuthenticated;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bookings = _tabBookings[_tabIndex] ?? const <Map<String, dynamic>>[];

    return CommonScaffold(
      enableGlobalPopScope: false,
      appBar: const CommonAppBar(title: 'My Bookings', automaticallyImplyLeading: false),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: isDark ? AppColors.darkCard : Colors.white,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: isDark ? AppColors.darkBorder : AppColors.border),
              ),
              child: Row(
                children: List.generate(_tabLabels.length, (idx) {
                  final active = _tabIndex == idx;
                  return Expanded(
                    child: GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onTap: () => _selectTab(idx),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        curve: Curves.easeOutCubic,
                        padding: const EdgeInsets.symmetric(vertical: 10),
                        decoration: BoxDecoration(
                          color: active ? AppColors.primaryCharcoal : Colors.transparent,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Text(
                          _tabLabels[idx],
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: active
                                ? Colors.white
                                : (isDark ? AppColors.darkSecondaryText : AppColors.secondaryText),
                          ),
                        ),
                      ),
                    ),
                  );
                }),
              ),
            ),
          ),
          Expanded(
            child: SmoothStateSwitcher(
              child: !authed
                  ? EmptyStateView(
                      key: const ValueKey('bookings_guest'),
                      icon: Icons.confirmation_number_outlined,
                      lottieAsset: 'assets/animations/empty_box.json',
                      title: 'Sign in to view bookings',
                      subtitle: 'Access your PNR tickets, live bus tracking, and refunds.',
                      actionLabel: 'Sign In',
                      onAction: () => AppNavigator.push(context, AppRoutes.login),
                    )
                  : _loading && bookings.isEmpty
                      ? LoadingSkeletonList(
                          key: ValueKey('bookings_loading_$_tabIndex'),
                          loadingText: 'Fetching your journeys...',
                        )
                      : _error != null && bookings.isEmpty
                          ? ErrorStateView(
                              key: ValueKey('bookings_error_$_tabIndex'),
                              message: _error!,
                              onRetry: () => _load(forceRefresh: true),
                            )
                          : bookings.isEmpty
                              ? EmptyStateView(
                                  key: ValueKey('bookings_empty_$_tabIndex'),
                                  icon: Icons.directions_bus_outlined,
                                  lottieAsset: 'assets/animations/empty_box.json',
                                  title: 'No ${_tabLabels[_tabIndex].toLowerCase()} bookings',
                                  subtitle:
                                      'Your booked LSD Travels trips and e-tickets will appear here.',
                                  actionLabel: 'Book a Coach',
                                  onAction: () => AppNavigator.push(context, AppRoutes.searchResults),
                                )
                              : RefreshIndicator(
                                  key: ValueKey('bookings_list_$_tabIndex'),
                                  onRefresh: () => _load(forceRefresh: true),
                                  child: ListView.separated(
                                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
                                    itemCount: bookings.length,
                                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                                    itemBuilder: (context, idx) {
                                      final b = bookings[idx];
                                      return AnimatedStaggerItem(
                                        index: idx,
                                        child: TactileTapScale(
                                          child: BookingCardWidget(
                                            booking: b,
                                            onTap: () async {
                                              await AppNavigator.push(
                                                context,
                                                AppRoutes.bookingDetail,
                                                extra: b,
                                              );
                                              if (mounted) {
                                                _load(forceRefresh: true);
                                              }
                                            },
                                          ),
                                        ),
                                      );
                                    },
                                  ),
                                ),
            ),
          ),
        ],
      ),
    );
  }
}
