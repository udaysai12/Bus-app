import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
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

  @override
  Widget build(BuildContext context) {
    return CommonScaffold(
      appBar: CommonAppBar(
        title: 'Notifications',
        actions: [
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
              ? const EmptyStateView(
                  icon: Icons.notifications_none_rounded,
                  title: 'You are all caught up',
                  subtitle: 'Booking updates, reminders, and offers will show up here.',
                )
              : RefreshIndicator(
                  color: AppColors.accentRed,
                  onRefresh: () => _load(forceRefresh: true),
                  child: ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, idx) {
                      final n = _items[idx];
                      final isRead = n['isRead'] == true;
                      return Card(
                        margin: EdgeInsets.zero,
                        child: ListTile(
                          leading: Icon(
                            isRead ? Icons.mark_email_read_outlined : Icons.notifications_active,
                            color: isRead ? AppColors.secondaryText : AppColors.accentRed,
                          ),
                          title: Text(
                            n['title']?.toString() ?? '',
                            style: TextStyle(fontWeight: isRead ? FontWeight.w500 : FontWeight.w700),
                          ),
                          subtitle: Text(n['body']?.toString() ?? ''),
                          onTap: () async {
                            if (!isRead) {
                              await sl<DioClient>()
                                  .patch(ApiEndpoints.markNotificationRead(n['id'].toString()));
                              await sl<DioClient>().invalidateCache('notifications_list');
                              _load(forceRefresh: true);
                            }
                          },
                        ),
                      );
                    },
                  ),
                ),
    );
  }
}
