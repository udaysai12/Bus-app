import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';

class CancellationScreen extends StatefulWidget {
  const CancellationScreen({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  State<CancellationScreen> createState() => _CancellationScreenState();
}

class _CancellationScreenState extends State<CancellationScreen> {
  final _reasonCtrl = TextEditingController(text: 'Change of travel plans');
  final Set<String> _selectedSeatIds = {};
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    final seats = (widget.booking['seats'] as List<dynamic>? ?? const []);
    for (final s in seats) {
      final m = s as Map<String, dynamic>;
      if (m['status'] == 'CONFIRMED') {
        _selectedSeatIds.add(m['seatId'].toString());
      }
    }
  }

  Future<void> _confirmCancel() async {
    if (_selectedSeatIds.isEmpty) {
      ShowSnackBar.error('Select at least one seat to cancel');
      return;
    }
    setState(() => _submitting = true);
    try {
      final res = await sl<DioClient>().post(
        ApiEndpoints.cancelBooking(widget.booking['id'].toString()),
        data: {
          'reason': _reasonCtrl.text.trim(),
          'seatIds': _selectedSeatIds.toList(),
        },
      );
      if (!mounted) return;
      await sl<DioClient>().invalidateCachePrefix('bookings_');
      final refund = (res['data'] as Map<String, dynamic>)['refund'] as Map<String, dynamic>?;
      ShowSnackBar.success(
        'Cancelled! Refund ₹${refund?['amount'] ?? 0} initiated (${refund?['refundRef'] ?? ''})',
      );
      context.pop(true);
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final activeSeats = (widget.booking['seats'] as List<dynamic>? ?? const [])
        .where((s) => (s as Map<String, dynamic>)['status'] == 'CONFIRMED')
        .toList();

    return CommonScaffold(
      appBar: CommonAppBar(title: 'Cancel Booking ${widget.booking['pnr']}'),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Select seats to cancel', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          ...activeSeats.map((s) {
            final m = s as Map<String, dynamic>;
            final seatId = m['seatId'].toString();
            final seatNo = (m['seat'] as Map<String, dynamic>?)?['seatNumber'] ?? '';
            final pax = (m['passenger'] as Map<String, dynamic>?)?['fullName'] ?? '';
            return CheckboxListTile(
              value: _selectedSeatIds.contains(seatId),
              activeColor: AppColors.accentRed,
              title: Text('Seat $seatNo • $pax'),
              subtitle: Text('Fare: ₹${m['fare']}'),
              onChanged: (checked) {
                setState(() {
                  if (checked == true) {
                    _selectedSeatIds.add(seatId);
                  } else {
                    _selectedSeatIds.remove(seatId);
                  }
                });
              },
            );
          }),
          const SizedBox(height: 14),
          TextField(
            controller: _reasonCtrl,
            decoration: const InputDecoration(labelText: 'Cancellation Reason'),
          ),
          const SizedBox(height: 14),
          Card(
            margin: EdgeInsets.zero,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Text(
                'Cancellation Slab: >24h = 90% refund • 12-24h = 75% refund • 4-12h = 50% refund • <4h = 0% refund. Final refund is computed by the backend.',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
          ),
          const SizedBox(height: 20),
          AppButton(
            label: 'Confirm Cancellation',
            isLoading: _submitting,
            onPressed: _confirmCancel,
          ),
        ],
      ),
    );
  }
}
