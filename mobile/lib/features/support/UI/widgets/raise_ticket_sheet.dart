import 'package:flutter/material.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/storage/app_cache_service.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../models/support_models.dart';

Future<SupportTicketItem?> showRaiseTicketSheet(
  BuildContext context, {
  SupportCategory initialCategory = SupportCategory.booking,
}) {
  return showModalBottomSheet<SupportTicketItem>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Theme.of(context).colorScheme.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
    ),
    builder: (_) => _RaiseTicketSheet(initialCategory: initialCategory),
  );
}

class _RaiseTicketSheet extends StatefulWidget {
  const _RaiseTicketSheet({required this.initialCategory});

  final SupportCategory initialCategory;

  @override
  State<_RaiseTicketSheet> createState() => _RaiseTicketSheetState();
}

class _RaiseTicketSheetState extends State<_RaiseTicketSheet> {
  final _pnrCtrl = TextEditingController();
  final _subjectCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  late SupportCategory _category = widget.initialCategory;
  bool _submitting = false;

  @override
  void dispose() {
    _pnrCtrl.dispose();
    _subjectCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final subject = _subjectCtrl.text.trim();
    final desc = _descCtrl.text.trim();
    if (subject.length < 4) {
      ShowSnackBar.error('Enter a subject (at least 4 characters)');
      return;
    }
    if (desc.length < 10) {
      ShowSnackBar.error('Please describe the issue in at least 10 characters');
      return;
    }

    setState(() => _submitting = true);
    try {
      final pnr = _pnrCtrl.text.trim().toUpperCase();
      final res = await sl<DioClient>().post(
        ApiEndpoints.supportTickets,
        data: {
          if (pnr.isNotEmpty) 'bookingPnr': pnr,
          'category': _category.apiValue,
          'subject': subject,
          'description': desc,
        },
      );
      await sl<AppCacheService>().invalidate('support_tickets');

      final raw = res['data'];
      final created = raw is Map<String, dynamic>
          ? SupportTicketItem.fromJson(raw)
          : SupportTicketItem(
              id: DateTime.now().millisecondsSinceEpoch.toString(),
              bookingPnr: pnr.isEmpty ? null : pnr,
              category: _category,
              subject: subject,
              description: desc,
              status: SupportTicketStatus.open,
              createdAt: DateTime.now(),
            );
      if (mounted) {
        Navigator.pop(context, created);
      }
      ShowSnackBar.success('Support ticket submitted! Our concierge will respond shortly.');
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return SingleChildScrollView(
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      padding: EdgeInsets.fromLTRB(context.rw(18), 10, context.rw(18), 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: scheme.outline,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Raise a Support Ticket',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(
                            fontSize: context.rsp(18),
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Typical response time under 15 minutes',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                    ),
                  ],
                ),
              ),
              IconButton(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            'Select Issue Category',
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: scheme.onSurfaceVariant,
                ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: SupportCategory.values.map((item) {
              final selected = item == _category;
              return ChoiceChip(
                avatar: Icon(
                  item.icon,
                  size: 16,
                  color: selected ? Colors.white : item.accentColor,
                ),
                label: Text(item.shortLabel),
                selected: selected,
                showCheckmark: false,
                selectedColor: AppColors.primaryCharcoal,
                labelStyle: TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 12.5,
                  color: selected ? Colors.white : scheme.onSurface,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                  side: BorderSide(
                    color: selected
                        ? AppColors.primaryCharcoal
                        : scheme.outline.withValues(alpha: 0.7),
                  ),
                ),
                onSelected: (_) => setState(() => _category = item),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _pnrCtrl,
            textCapitalization: TextCapitalization.characters,
            decoration: const InputDecoration(
              labelText: 'Booking PNR (Optional)',
              hintText: 'e.g. LSD84920',
              prefixIcon: Icon(Icons.confirmation_number_outlined, size: 20),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _subjectCtrl,
            textCapitalization: TextCapitalization.sentences,
            maxLength: 120,
            decoration: InputDecoration(
              labelText: 'Subject',
              hintText: _category.hintSubject,
              counterText: '',
              prefixIcon: const Icon(Icons.title_rounded, size: 20),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _descCtrl,
            textCapitalization: TextCapitalization.sentences,
            minLines: 3,
            maxLines: 5,
            maxLength: 1000,
            decoration: const InputDecoration(
              labelText: 'Describe your issue',
              hintText: 'Share route, date, payment reference, or seat details...',
              alignLabelWithHint: true,
            ),
          ),
          const SizedBox(height: 16),
          AppButton(
            label: 'Submit Ticket',
            icon: Icons.send_rounded,
            isLoading: _submitting,
            onPressed: _submit,
          ),
          const KeyboardInsetSpacer(closedHeight: 8, openExtra: 12),
        ],
      ),
    );
  }
}
