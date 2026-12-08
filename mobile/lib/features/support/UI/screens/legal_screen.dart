import 'package:flutter/material.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';

class LegalScreen extends StatelessWidget {
  const LegalScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return CommonScaffold(
      appBar: const CommonAppBar(title: 'Terms & Privacy Policy'),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Terms & Conditions', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 8),
          const Text(
            '1. Passengers must carry valid government photo ID matching the ticket.\n'
            '2. Boarding closes 10 minutes prior to scheduled departure.\n'
            '3. Cancellation refunds follow time-slab rules (24+ hrs: 90%, 12–24 hrs: 75%, 4–12 hrs: 50%, under 4 hrs: 0%).\n'
            '4. Seat locks expire automatically after 10 minutes if payment is incomplete.',
          ),
          const SizedBox(height: 20),
          Text('Privacy Policy', style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 8),
          const Text(
            'LSD Travels collects passenger contact and travel details solely to issue tickets, send boarding alerts, and process refunds. JWT tokens are encrypted via platform secure storage and never shared with third parties.',
          ),
        ],
      ),
    );
  }
}
