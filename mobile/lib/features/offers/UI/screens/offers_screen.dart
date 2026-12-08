import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../widgets/offer_ticket_card.dart';

class OffersScreen extends StatefulWidget {
  const OffersScreen({super.key});

  @override
  State<OffersScreen> createState() => _OffersScreenState();
}

class _OffersScreenState extends State<OffersScreen> {
  List<Map<String, dynamic>> _offers = [];
  bool _loading = true;
  String? _error;
  String? _copiedCode;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool forceRefresh = false}) async {
    if (_offers.isEmpty) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.offers,
        cacheKey: 'offers_active',
        cacheTtl: const Duration(minutes: 10),
        forceRefresh: forceRefresh,
      );
      if (!mounted) return;
      setState(() {
        _offers = (res['data'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
        _loading = false;
        _error = null;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString();
          _loading = false;
        });
      }
    }
  }

  Future<void> _copyOffer(String code) async {
    if (code.isEmpty) return;
    await Clipboard.setData(ClipboardData(text: code));
    if (!mounted) return;
    setState(() => _copiedCode = code);
    ShowSnackBar.success('Copied $code');
  }

  @override
  Widget build(BuildContext context) {
    final sectionColor = Theme.of(context).colorScheme.onSurfaceVariant;

    return CommonScaffold(
      enableGlobalPopScope: false,
      appBar: const CommonAppBar(title: 'Offers & Coupons', automaticallyImplyLeading: false),
      body: SmoothStateSwitcher(
        child: _loading
            ? const LoadingSkeletonList(key: ValueKey('offers_loading'), itemCount: 3)
            : _error != null
                ? ErrorStateView(
                    key: const ValueKey('offers_error'),
                    message: _error!,
                    onRetry: _load,
                  )
                : _offers.isEmpty
                    ? const EmptyStateView(
                        key: ValueKey('offers_empty'),
                        icon: Icons.local_offer_outlined,
                        title: 'No active offers right now',
                        subtitle: 'Check back soon for festive discounts.',
                      )
                    : RefreshIndicator(
                        key: const ValueKey('offers_list'),
                        color: AppColors.accentRed,
                        onRefresh: () => _load(forceRefresh: true),
                        child: ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
                          children: [
                            AnimatedStaggerItem(
                              index: 0,
                              child: OfferTicketCard(
                                offer: _offers.first,
                                isFeatured: true,
                                isCopied: _copiedCode == _offers.first['code']?.toString(),
                                showEmblem: false,
                                onTap: () => _copyOffer(_offers.first['code']?.toString() ?? ''),
                              ),
                            ),
                            if (_offers.length > 1) ...[
                              const SizedBox(height: 22),
                              Text(
                                'MORE FOR YOU',
                                style: TextStyle(
                                  color: sectionColor,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.5,
                                ),
                              ),
                              const SizedBox(height: 12),
                              for (var i = 1; i < _offers.length; i++) ...[
                                AnimatedStaggerItem(
                                  index: i,
                                  child: OfferTicketCard(
                                    offer: _offers[i],
                                    isFeatured: false,
                                    isCopied: _copiedCode == _offers[i]['code']?.toString(),
                                    showEmblem: i.isEven,
                                    onTap: () => _copyOffer(_offers[i]['code']?.toString() ?? ''),
                                  ),
                                ),
                                if (i < _offers.length - 1) const SizedBox(height: 14),
                              ],
                            ],
                          ],
                        ),
                      ),
      ),
    );
  }
}
