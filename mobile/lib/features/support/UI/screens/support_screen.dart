import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/config/app_constants.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';

class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});

  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  final _subjectCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _pnrCtrl = TextEditingController();
  String _category = 'BOOKING';
  List<Map<String, dynamic>> _faqs = [];
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadFaqs();
  }

  Future<void> _loadFaqs() async {
    try {
      final res = await sl<DioClient>().get(ApiEndpoints.faqs);
      if (mounted) {
        setState(() {
          _faqs = (res['data'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
        });
      }
    } catch (_) {}
  }

  Future<void> _submitTicket() async {
    if (_subjectCtrl.text.trim().length < 4 || _descCtrl.text.trim().length < 10) {
      ShowSnackBar.error('Enter a subject and detailed description');
      return;
    }
    setState(() => _submitting = true);
    try {
      await sl<DioClient>().post(ApiEndpoints.supportTickets, data: {
        if (_pnrCtrl.text.trim().isNotEmpty) 'bookingPnr': _pnrCtrl.text.trim(),
        'category': _category,
        'subject': _subjectCtrl.text.trim(),
        'description': _descCtrl.text.trim(),
      });
      _subjectCtrl.clear();
      _descCtrl.clear();
      _pnrCtrl.clear();
      ShowSnackBar.success('Support ticket submitted! Our team will respond shortly.');
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  void dispose() {
    _subjectCtrl.dispose();
    _descCtrl.dispose();
    _pnrCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: const CommonAppBar(title: 'Help & Support'),
      body: ListView(
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        children: [
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => launchUrl(Uri.parse('tel:${AppConstants.supportPhone}')),
                  icon: const Icon(Icons.call_outlined),
                  label: const Text('Call 24x7 Desk'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => launchUrl(Uri.parse('mailto:${AppConstants.supportEmail}')),
                  icon: const Icon(Icons.email_outlined),
                  label: const Text('Email Support'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Text('Frequently Asked Questions', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          ..._faqs.map(
            (f) => Card(
              margin: const EdgeInsets.only(bottom: 8),
              child: ExpansionTile(
                title: Text(f['question']?.toString() ?? '',
                    style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                    child: Text(f['answer']?.toString() ?? ''),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
          Text('Raise a Complaint / Ticket', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            value: _category,
            decoration: const InputDecoration(labelText: 'Issue Category'),
            items: const [
              DropdownMenuItem(value: 'BOOKING', child: Text('Booking Issue')),
              DropdownMenuItem(value: 'PAYMENT', child: Text('Payment Issue')),
              DropdownMenuItem(value: 'CANCELLATION', child: Text('Cancellation / Refund')),
              DropdownMenuItem(value: 'TICKET', child: Text('Ticket Issue')),
            ],
            onChanged: (v) => setState(() => _category = v ?? 'BOOKING'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _pnrCtrl,
            decoration: const InputDecoration(labelText: 'PNR (Optional)'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _subjectCtrl,
            decoration: const InputDecoration(labelText: 'Subject'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _descCtrl,
            maxLines: 3,
            decoration: const InputDecoration(labelText: 'Description'),
          ),
          const SizedBox(height: 14),
          AppButton(label: 'Submit Support Ticket', isLoading: _submitting, onPressed: _submitTicket),
          const KeyboardInsetSpacer(closedHeight: 24, openExtra: 20),
        ],
      ),
    );
  }
}
