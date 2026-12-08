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
import '../../../../core/widgets/show_snack_bar.dart';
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
  final List<Map<String, dynamic>> _allBookings = [];
  bool _loading = true;
  String? _error;
  String? _resumingBookingId;

  static const _tabLabels = ['Upcoming', 'Completed', 'Cancelled'];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool forceRefresh = false}) async {
    final seq = ++_loadSeq;
    if (!ref.read(authProvider).isAuthenticated) {
      setState(() {
        _loading = false;
        _allBookings.clear();
      });
      return;
    }

    setState(() {
      _loading = _allBookings.isEmpty || forceRefresh;
      _error = null;
    });

    try {
      if (forceRefresh) {
        await sl<DioClient>().invalidateCachePrefix('bookings_');
      }
      final res = await sl<DioClient>().get(
        ApiEndpoints.bookings,
        cacheKey: 'bookings_all',
        cacheTtl: const Duration(minutes: 2),
        forceRefresh: forceRefresh,
      );
      if (!mounted || seq != _loadSeq) return;
      final rawList = (res['data'] as List<dynamic>? ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      setState(() {
        _allBookings
          ..clear()
          ..addAll(rawList);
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
  }

  Future<void> _continuePendingPayment(Map<String, dynamic> booking) async {
    final id = booking['id']?.toString() ?? '';
    if (id.isEmpty || _resumingBookingId != null) return;
    setState(() => _resumingBookingId = id);
    final ok = await ref.read(checkoutProvider.notifier).resumePendingBookingPayment(booking);
    if (!mounted) return;
    setState(() => _resumingBookingId = null);
    if (ok) {
      await AppNavigator.push(context, AppRoutes.payment);
      if (mounted) _load(forceRefresh: true);
    } else {
      ShowSnackBar.error(
        ref.read(checkoutProvider).errorMessage ?? 'Unable to resume payment',
      );
    }
  }

  bool _matchesTab(Map<String, dynamic> b, int tabIndex) {
    final status = b['status']?.toString().toUpperCase() ?? '';
    final schedule = b['schedule'] as Map<String, dynamic>? ?? const {};
    final scheduleStatus = schedule['status']?.toString().toUpperCase() ?? '';
    final seats = (b['seats'] as List<dynamic>? ?? const []).whereType<Map>().toList();
    final allSeatsCancelled = seats.isNotEmpty &&
        seats.every((s) => s['status']?.toString().toUpperCase() == 'CANCELLED');
    final isCancelled = status == 'CANCELLED' ||
        status == 'FAILED' ||
        scheduleStatus == 'CANCELLED' ||
        allSeatsCancelled;

    final now = DateTime.now();
    final depTime = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();
    final arrivalTime = DateTime.tryParse(schedule['arrivalTime']?.toString() ?? '')?.toLocal();
    final createdAt = DateTime.tryParse(b['createdAt']?.toString() ?? '')?.toLocal();

    final isCompleted = !isCancelled &&
        (status == 'COMPLETED' ||
            scheduleStatus == 'COMPLETED' ||
            ((status == 'CONFIRMED' || status == 'PARTIALLY_CANCELLED') &&
                arrivalTime != null &&
                depTime != null &&
                createdAt != null &&
                arrivalTime.isBefore(now) &&
                createdAt.isBefore(depTime)));

    if (tabIndex == 0) {
      return !isCancelled &&
          !isCompleted &&
          (status == 'CONFIRMED' ||
              status == 'PARTIALLY_CANCELLED' ||
              status == 'PENDING_PAYMENT');
    }
    if (tabIndex == 1) {
      return isCompleted;
    }
    return isCancelled || status == 'PARTIALLY_CANCELLED';
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AuthState>(authProvider, (prev, next) {
      if (prev?.isAuthenticated != next.isAuthenticated) {
        _allBookings.clear();
        _load(forceRefresh: next.isAuthenticated);
      }
    });
    ref.listen<CheckoutState>(checkoutProvider, (prev, next) {
      if (next.createdBooking != null && next.createdBooking != prev?.createdBooking) {
        _allBookings.clear();
        sl<DioClient>().invalidateCachePrefix('bookings_');
        _load(forceRefresh: true);
      }
    });

    final authed = ref.watch(authProvider).isAuthenticated;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bookings = _allBookings.where((b) => _matchesTab(b, _tabIndex)).toList();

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
                                        final isPending = b['status']?.toString().toUpperCase() ==
                                            'PENDING_PAYMENT';
                                        return AnimatedStaggerItem(
                                          index: idx,
                                          child: TactileTapScale(
                                            child: BookingCardWidget(
                                              booking: b,
                                              continuingPayment:
                                                  _resumingBookingId == b['id']?.toString(),
                                              onContinuePayment: isPending
                                                  ? () => _continuePendingPayment(b)
                                                  : null,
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
