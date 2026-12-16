import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:speech_to_text/speech_to_text.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/config/app_constants.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/services/app_localizations.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';
import '../../models/support_models.dart';
import '../widgets/raise_ticket_sheet.dart';
import '../widgets/support_faq_card.dart';
import '../widgets/support_hero_card.dart';
import '../widgets/support_segmented_tabs.dart';
import '../widgets/support_ticket_card.dart';

class SupportScreen extends ConsumerStatefulWidget {
  const SupportScreen({super.key});

  @override
  ConsumerState<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends ConsumerState<SupportScreen> {
  final _searchCtrl = TextEditingController();
  final SpeechToText _speech = SpeechToText();
  bool _isListening = false;

  int _tabIndex = 0;
  String _searchQuery = '';
  bool _loadingFaqs = true;
  bool _loadingTickets = false;
  List<SupportFaqItem> _faqs = SupportFaqItem.fallbackFaqs;
  List<SupportTicketItem> _tickets = const [];

  @override
  void initState() {
    super.initState();
    _loadFaqs();
    if (ref.read(authProvider).isAuthenticated) {
      _loadTickets();
    }
  }

  @override
  void dispose() {
    _speech.stop();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _toggleVoiceHelp() async {
    if (_isListening) {
      await _speech.stop();
      if (mounted) setState(() => _isListening = false);
      return;
    }
    try {
      final ok = await _speech.initialize(
        onStatus: (st) {
          if ((st == 'done' || st == 'notListening') && mounted) {
            setState(() => _isListening = false);
          }
        },
        onError: (_) {
          if (mounted) setState(() => _isListening = false);
        },
      );
      if (!ok) {
        ShowSnackBar.warning('Voice input unavailable on this device');
        return;
      }
      setState(() => _isListening = true);
      final locale = AppStrings.speechLocaleFor(ref.read(languageProvider));
      await _speech.listen(
        localeId: locale,
        listenFor: const Duration(seconds: 6),
        onResult: (r) {
          if (!mounted) return;
          setState(() {
            _searchCtrl.text = r.recognizedWords;
            _searchQuery = r.recognizedWords;
            if (r.finalResult) _isListening = false;
          });
        },
      );
    } catch (_) {
      if (mounted) setState(() => _isListening = false);
    }
  }

  Future<void> _loadFaqs({bool forceRefresh = false}) async {
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.faqs,
        cacheKey: 'support_faqs',
        cacheTtl: const Duration(hours: 1),
        forceRefresh: forceRefresh,
      );
      final list = (res['data'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(SupportFaqItem.fromJson)
          .where((item) => item.question.isNotEmpty)
          .toList();
      if (mounted) {
        setState(() {
          if (list.isNotEmpty) _faqs = list;
          _loadingFaqs = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _loadingFaqs = false);
      }
    }
  }

  Future<void> _loadTickets({bool forceRefresh = false}) async {
    if (!ref.read(authProvider).isAuthenticated) return;
    if (mounted) setState(() => _loadingTickets = true);
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.supportTickets,
        cacheKey: 'support_tickets',
        cacheTtl: const Duration(minutes: 2),
        forceRefresh: forceRefresh,
      );
      final list = (res['data'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(SupportTicketItem.fromJson)
          .toList();
      if (mounted) {
        setState(() {
          _tickets = list;
          _loadingTickets = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingTickets = false);
    }
  }

  Future<void> _launchContact(String uriString, String fallbackMessage) async {
    try {
      final launched = await launchUrl(Uri.parse(uriString));
      if (!launched) {
        ShowSnackBar.error(fallbackMessage);
      }
    } catch (_) {
      ShowSnackBar.error(fallbackMessage);
    }
  }

  Future<void> _openRaiseTicket({SupportCategory category = SupportCategory.booking}) async {
    if (!ref.read(authProvider).isAuthenticated) {
      ShowSnackBar.info('Please sign in to raise and track a support ticket');
      final signedIn = await AppNavigator.push<bool>(context, AppRoutes.login);
      if (signedIn == true && mounted) {
        _loadTickets(forceRefresh: true);
      } else {
        return;
      }
    }

    if (!mounted) return;
    final created = await showRaiseTicketSheet(context, initialCategory: category);
    if (created != null && mounted) {
      setState(() {
        _tickets = [created, ..._tickets];
        _tabIndex = 1;
      });
      _loadTickets(forceRefresh: true);
    }
  }

  List<SupportFaqItem> get _filteredFaqs {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return _faqs;
    return _faqs
        .where(
          (faq) =>
              faq.question.toLowerCase().contains(q) ||
              faq.answer.toLowerCase().contains(q),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AuthState>(authProvider, (prev, next) {
      final wasAuth = prev?.isAuthenticated ?? false;
      if (!wasAuth && next.isAuthenticated) {
        _loadTickets(forceRefresh: true);
      } else if (wasAuth && !next.isAuthenticated && mounted) {
        setState(() => _tickets = const []);
      }
    });

    final auth = ref.watch(authProvider);
    final scheme = Theme.of(context).colorScheme;
    final filteredFaqs = _filteredFaqs;

    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: const CommonAppBar(title: 'Help & Support'),
      body: RefreshIndicator(
        onRefresh: () async {
          await Future.wait([
            _loadFaqs(forceRefresh: true),
            if (auth.isAuthenticated) _loadTickets(forceRefresh: true),
          ]);
        },
        child: ListView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: EdgeInsets.fromLTRB(context.rw(16), 14, context.rw(16), 28),
          children: [
            AnimatedStaggerItem(
              index: 0,
              child: SupportHeroCard(
                onCallTap: () => _launchContact(
                  'tel:${AppConstants.supportPhone.replaceAll(' ', '')}',
                  'Unable to open phone dialer (${AppConstants.supportPhone})',
                ),
                onEmailTap: () => _launchContact(
                  'mailto:${AppConstants.supportEmail}',
                  'Unable to open email app (${AppConstants.supportEmail})',
                ),
              ),
            ),
            const SizedBox(height: 16),
            AnimatedStaggerItem(
              index: 1,
              child: SupportSegmentedTabs(
                selectedIndex: _tabIndex,
                ticketCount: _tickets.length,
                onChanged: (idx) {
                  setState(() => _tabIndex = idx);
                  if (idx == 1 && auth.isAuthenticated && _tickets.isEmpty) {
                    _loadTickets();
                  }
                },
              ),
            ),
            const SizedBox(height: 18),
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 240),
              switchInCurve: Curves.easeOutCubic,
              switchOutCurve: Curves.easeInCubic,
              child: _tabIndex == 0
                  ? _buildHelpTab(context, scheme, filteredFaqs)
                  : _buildTicketsTab(context, scheme, auth),
            ),
            const KeyboardInsetSpacer(closedHeight: 16, openExtra: 16),
          ],
        ),
      ),
    );
  }

  Widget _buildHelpTab(
    BuildContext context,
    ColorScheme scheme,
    List<SupportFaqItem> filteredFaqs,
  ) {
    return Column(
      key: const ValueKey('help-tab'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Quick Help by Topic',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      fontSize: context.rsp(15.5),
                    ),
              ),
            ),
            Text(
              'Tap to raise ticket',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                    fontSize: 11.5,
                  ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        SupportQuickTopics(
          onTopicTap: (category) => _openRaiseTicket(category: category),
        ),
        const SizedBox(height: 18),
        TextField(
          controller: _searchCtrl,
          onChanged: (value) => setState(() => _searchQuery = value),
          decoration: InputDecoration(
            hintText: 'Search FAQs (refund, PNR, e-ticket, seats...)',
            prefixIcon: const Icon(Icons.search_rounded, size: 20),
            suffixIcon: _searchQuery.isNotEmpty
                ? IconButton(
                    icon: const Icon(Icons.close_rounded, size: 18),
                    onPressed: () {
                      _searchCtrl.clear();
                      setState(() => _searchQuery = '');
                    },
                  )
                : IconButton(
                    tooltip: 'Voice FAQ Search',
                    onPressed: _toggleVoiceHelp,
                    icon: Icon(
                      _isListening ? Icons.graphic_eq_rounded : Icons.mic_none_rounded,
                      size: 20,
                      color: _isListening ? AppColors.accentRed : null,
                    ),
                  ),
          ),
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            Flexible(
              child: Text(
                'Frequently Asked Questions',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      fontSize: context.rsp(15.5),
                    ),
              ),
            ),
            if (_loadingFaqs) ...[
              const SizedBox(width: 10),
              const SizedBox(
                width: 14,
                height: 14,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            ],
          ],
        ),
        const SizedBox(height: 10),
        if (filteredFaqs.isEmpty)
          EmptyStateView(
            icon: Icons.search_off_rounded,
            title: 'No matching FAQs',
            subtitle: 'Try another keyword or raise a ticket with our support team.',
            actionLabel: 'Clear Search',
            onAction: () {
              _searchCtrl.clear();
              setState(() => _searchQuery = '');
            },
          )
        else
          ...filteredFaqs.asMap().entries.map(
                (entry) => SupportFaqCard(
                  faq: entry.value,
                  initiallyExpanded: entry.key == 0 && _searchQuery.isEmpty,
                ),
              ),
        const SizedBox(height: 10),
        _buildRaiseTicketCta(context, scheme),
      ],
    );
  }

  Widget _buildRaiseTicketCta(BuildContext context, ColorScheme scheme) {
    return Container(
      padding: EdgeInsets.all(context.rw(16)),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline.withValues(alpha: 0.75)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: AppColors.accentRed.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.confirmation_number_outlined,
                  color: AppColors.accentRed,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Still need assistance?',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w800,
                            fontSize: context.rsp(15),
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Raise a support ticket and track live resolution updates.',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          AppButton(
            label: 'Raise a Support Ticket',
            icon: Icons.add_comment_outlined,
            onPressed: () => _openRaiseTicket(),
          ),
        ],
      ),
    );
  }

  Widget _buildTicketsTab(
    BuildContext context,
    ColorScheme scheme,
    AuthState auth,
  ) {
    if (!auth.isAuthenticated) {
      return Container(
        key: const ValueKey('tickets-guest'),
        padding: EdgeInsets.all(context.rw(20)),
        decoration: BoxDecoration(
          color: scheme.surface,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: scheme.outline.withValues(alpha: 0.75)),
        ),
        child: Column(
          children: [
            Container(
              width: 54,
              height: 54,
              decoration: BoxDecoration(
                color: AppColors.accentRed.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.lock_outline_rounded,
                color: AppColors.accentRed,
                size: 26,
              ),
            ),
            const SizedBox(height: 14),
            Text(
              'Sign in to view your tickets',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
            const SizedBox(height: 6),
            Text(
              'Track ticket status, PNR requests, and concierge responses in one place.',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                    height: 1.45,
                  ),
            ),
            const SizedBox(height: 16),
            AppButton(
              label: 'Sign In',
              icon: Icons.login_rounded,
              onPressed: () async {
                final ok = await AppNavigator.push<bool>(context, AppRoutes.login);
                if (ok == true && mounted) {
                  _loadTickets(forceRefresh: true);
                }
              },
            ),
          ],
        ),
      );
    }

    if (_loadingTickets && _tickets.isEmpty) {
      return const Padding(
        key: ValueKey('tickets-loading'),
        padding: EdgeInsets.symmetric(vertical: 24),
        child: BusLoadingView(message: 'Loading your support tickets...', compact: true),
      );
    }

    if (_tickets.isEmpty) {
      return EmptyStateView(
        key: const ValueKey('tickets-empty'),
        icon: Icons.support_agent_rounded,
        title: 'No Support Tickets Yet',
        subtitle: 'Need help with a booking, refund, or e-ticket? Raise a ticket anytime.',
        actionLabel: 'Raise a Ticket',
        onAction: () => _openRaiseTicket(),
      );
    }

    return Column(
      key: const ValueKey('tickets-list'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Your Support Tickets',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      fontSize: context.rsp(15.5),
                    ),
              ),
            ),
            TextButton.icon(
              onPressed: () => _openRaiseTicket(),
              icon: const Icon(Icons.add_rounded, size: 18),
              label: const Text('New Ticket'),
            ),
          ],
        ),
        const SizedBox(height: 8),
        ..._tickets.map((ticket) => SupportTicketCard(ticket: ticket)),
      ],
    );
  }
}
