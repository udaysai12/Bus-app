import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  List<Map<String, dynamic>> _items = [];
  bool _loading = true;
  bool _refreshingRecs = false;
  String _filter = 'ALL';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool forceRefresh = false}) async {
    if (!ref.read(authProvider).isAuthenticated) {
      setState(() => _loading = false);
      return;
    }
    setState(() => _loading = true);
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.notifications,
        cacheKey: 'notifications_list',
        cacheTtl: const Duration(minutes: 2),
        forceRefresh: forceRefresh,
      );
      final data = res['data'] as Map<String, dynamic>? ?? const {};
      if (!mounted) return;
      setState(() {
        _items = (data['items'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _markAllRead() async {
    try {
      await sl<DioClient>().patch(ApiEndpoints.markAllNotificationsRead);
      await sl<DioClient>().invalidateCache('notifications_list');
      _load(forceRefresh: true);
    } catch (_) {}
  }

  Future<void> _refreshRecommendations() async {
    if (_refreshingRecs || !ref.read(authProvider).isAuthenticated) return;
    setState(() => _refreshingRecs = true);
    try {
      await sl<DioClient>().post(ApiEndpoints.refreshNotificationRecommendations);
      await sl<DioClient>().invalidateCache('notifications_list');
      await _load(forceRefresh: true);
      ShowSnackBar.success('Checked latest offers & personalized trip deals');
    } catch (_) {
      ShowSnackBar.error('Could not refresh recommendations');
    } finally {
      if (mounted) setState(() => _refreshingRecs = false);
    }
  }

  ({IconData icon, Color color, String badge}) _metaStyle(String type) {
    switch (type.toUpperCase()) {
      case 'OFFER':
      case 'PROMO':
        return (
          icon: Icons.local_offer_rounded,
          color: const Color(0xFFD97706),
          badge: 'OFFER',
        );
      case 'LOYALTY_DISCOUNT':
        return (
          icon: Icons.workspace_premium_rounded,
          color: const Color(0xFF7C3AED),
          badge: 'MULTI-BOOKING REWARD',
        );
      case 'RECOMMENDED':
        return (
          icon: Icons.auto_awesome_rounded,
          color: const Color(0xFF0284C7),
          badge: 'RECOMMENDED',
        );
      case 'DESTINATION_ALERT':
        return (
          icon: Icons.flag_circle_rounded,
          color: AppColors.success,
          badge: 'ARRIVAL ALERT',
        );
      case 'REFUND':
        return (
          icon: Icons.currency_rupee_rounded,
          color: AppColors.warning,
          badge: 'REFUND',
        );
      default:
        return (
          icon: Icons.confirmation_number_rounded,
          color: AppColors.accentRed,
          badge: 'TRIP',
        );
    }
  }

  List<Map<String, dynamic>> get _filteredItems {
    if (_filter == 'ALL') return _items;
    return _items.where((n) {
      final t = (n['type']?.toString() ?? '').toUpperCase();
      if (_filter == 'OFFERS') {
        return t == 'OFFER' || t == 'PROMO' || t == 'LOYALTY_DISCOUNT';
      }
      if (_filter == 'FOR_YOU') {
        return t == 'RECOMMENDED' || t == 'LOYALTY_DISCOUNT';
      }
      return t == 'BOOKING' || t == 'REFUND' || t == 'DESTINATION_ALERT';
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final visible = _filteredItems;
    final scheme = Theme.of(context).colorScheme;

    return CommonScaffold(
      appBar: CommonAppBar(
        title: 'Notifications',
        actions: [
          IconButton(
            tooltip: 'Refresh Offers & Recommendations',
            onPressed: _refreshingRecs ? null : _refreshRecommendations,
            icon: _refreshingRecs
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.auto_awesome_outlined),
          ),
          if (_items.isNotEmpty)
            TextButton(
              onPressed: _markAllRead,
              child: const Text(
                'Read All',
                style: TextStyle(color: AppColors.accentRed, fontWeight: FontWeight.w600),
              ),
            ),
        ],
      ),
      body: _loading
          ? const LoadingSkeletonList(itemCount: 4)
          : _items.isEmpty
              ? EmptyStateView(
                  icon: Icons.notifications_none_rounded,
                  title: 'You are all caught up',
                  subtitle: 'Booking updates, offers, recommendations, and arrival alerts appear here.',
                  actionLabel: ref.read(authProvider).isAuthenticated
                      ? 'Check Offers & Deals'
                      : null,
                  onAction: ref.read(authProvider).isAuthenticated
                      ? _refreshRecommendations
                      : null,
                )
              : Column(
                  children: [
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                      child: Row(
                        children: [
                          ChoiceChip(
                            label: Text('All (${_items.length})'),
                            selected: _filter == 'ALL',
                            onSelected: (_) => setState(() => _filter = 'ALL'),
                          ),
                          const SizedBox(width: 8),
                          ChoiceChip(
                            label: const Text('Offers & Rewards'),
                            selected: _filter == 'OFFERS',
                            onSelected: (_) => setState(() => _filter = 'OFFERS'),
                          ),
                          const SizedBox(width: 8),
                          ChoiceChip(
                            label: const Text('Recommended'),
                            selected: _filter == 'FOR_YOU',
                            onSelected: (_) => setState(() => _filter = 'FOR_YOU'),
                          ),
                          const SizedBox(width: 8),
                          ChoiceChip(
                            label: const Text('Trips & Alerts'),
                            selected: _filter == 'TRIPS',
                            onSelected: (_) => setState(() => _filter = 'TRIPS'),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: visible.isEmpty
                          ? const Center(
                              child: Text('No notifications in this category yet.'),
                            )
                          : RefreshIndicator(
                              color: AppColors.accentRed,
                              onRefresh: () => _load(forceRefresh: true),
                              child: ListView.separated(
                                padding: const EdgeInsets.all(16),
                                itemCount: visible.length,
                                separatorBuilder: (_, __) => const SizedBox(height: 10),
                                itemBuilder: (context, idx) {
                                  final n = visible[idx];
                                  final isRead = n['isRead'] == true;
                                  final type = n['type']?.toString() ?? 'BOOKING';
                                  final meta =
                                      n['metadata'] as Map<String, dynamic>? ?? const {};
                                  final code = meta['code']?.toString().trim() ?? '';
                                  final style = _metaStyle(type);

                                  return Card(
                                    margin: EdgeInsets.zero,
                                    child: InkWell(
                                      borderRadius: BorderRadius.circular(16),
                                      onTap: () async {
                                        if (!isRead) {
                                          await sl<DioClient>().patch(
                                            ApiEndpoints.markNotificationRead(n['id'].toString()),
                                          );
                                          await sl<DioClient>()
                                              .invalidateCache('notifications_list');
                                          _load(forceRefresh: true);
                                        }
                                      },
                                      child: Padding(
                                        padding: const EdgeInsets.all(14),
                                        child: Row(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            CircleAvatar(
                                              radius: 20,
                                              backgroundColor: isRead
                                                  ? scheme.onSurface.withValues(alpha: 0.06)
                                                  : style.color.withValues(alpha: 0.14),
                                              child: Icon(
                                                style.icon,
                                                color: isRead
                                                    ? AppColors.secondaryText
                                                    : style.color,
                                                size: 20,
                                              ),
                                            ),
                                            const SizedBox(width: 12),
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment: CrossAxisAlignment.start,
                                                children: [
                                                  Container(
                                                    padding: const EdgeInsets.symmetric(
                                                      horizontal: 8,
                                                      vertical: 2,
                                                    ),
                                                    decoration: BoxDecoration(
                                                      color: style.color.withValues(alpha: 0.12),
                                                      borderRadius: BorderRadius.circular(999),
                                                    ),
                                                    child: Text(
                                                      style.badge,
                                                      style: TextStyle(
                                                        fontSize: 10,
                                                        fontWeight: FontWeight.w800,
                                                        color: style.color,
                                                      ),
                                                    ),
                                                  ),
                                                  const SizedBox(height: 6),
                                                  Text(
                                                    n['title']?.toString() ?? '',
                                                    style: TextStyle(
                                                      fontSize: 14.5,
                                                      fontWeight: isRead
                                                          ? FontWeight.w500
                                                          : FontWeight.w700,
                                                    ),
                                                  ),
                                                  const SizedBox(height: 4),
                                                  Text(
                                                    n['body']?.toString() ?? '',
                                                    style: TextStyle(
                                                      fontSize: 13,
                                                      color: scheme.onSurfaceVariant,
                                                    ),
                                                  ),
                                                  if (code.isNotEmpty) ...[
                                                    const SizedBox(height: 8),
                                                    ActionChip(
                                                      avatar: Icon(
                                                        Icons.copy_rounded,
                                                        size: 15,
                                                        color: style.color,
                                                      ),
                                                      label: Text(
                                                        'Copy Code: $code',
                                                        style: TextStyle(
                                                          fontSize: 12,
                                                          fontWeight: FontWeight.w700,
                                                          color: style.color,
                                                        ),
                                                      ),
                                                      onPressed: () async {
                                                        await Clipboard.setData(
                                                          ClipboardData(text: code),
                                                        );
                                                        ShowSnackBar.success(
                                                          'Promo code $code copied!',
                                                        );
                                                      },
                                                    ),
                                                  ],
                                                ],
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  );
                                },
                              ),
                            ),
                    ),
                  ],
                ),
    );
  }
}
