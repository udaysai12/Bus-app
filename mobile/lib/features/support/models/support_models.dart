import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';

enum SupportCategory {
  booking(
    apiValue: 'BOOKING',
    label: 'Booking Issue',
    shortLabel: 'Booking',
    hintSubject: 'Issue with seat reservation or boarding point',
    icon: Icons.event_seat_rounded,
    accentColor: AppColors.accentRed,
  ),
  payment(
    apiValue: 'PAYMENT',
    label: 'Payment & Refund',
    shortLabel: 'Payment',
    hintSubject: 'Payment deducted or refund status check',
    icon: Icons.account_balance_wallet_outlined,
    accentColor: Color(0xFF1D6CE0),
  ),
  cancellation(
    apiValue: 'CANCELLATION',
    label: 'Cancellation',
    shortLabel: 'Cancel',
    hintSubject: 'Need help cancelling seats or slab refund',
    icon: Icons.cancel_schedule_send_outlined,
    accentColor: AppColors.warning,
  ),
  ticket(
    apiValue: 'TICKET',
    label: 'E-Ticket & PDF',
    shortLabel: 'Ticket',
    hintSubject: 'Unable to view or download e-ticket PDF',
    icon: Icons.confirmation_number_outlined,
    accentColor: AppColors.success,
  ),
  general(
    apiValue: 'GENERAL',
    label: 'General Inquiry',
    shortLabel: 'General',
    hintSubject: 'Question about LSD Travels coaches or policy',
    icon: Icons.chat_bubble_outline_rounded,
    accentColor: AppColors.secondaryGraphite,
  );

  const SupportCategory({
    required this.apiValue,
    required this.label,
    required this.shortLabel,
    required this.hintSubject,
    required this.icon,
    required this.accentColor,
  });

  final String apiValue;
  final String label;
  final String shortLabel;
  final String hintSubject;
  final IconData icon;
  final Color accentColor;

  static SupportCategory fromApi(String? value) {
    final normalized = (value ?? '').toUpperCase().trim();
    return SupportCategory.values.firstWhere(
      (item) => item.apiValue == normalized,
      orElse: () => SupportCategory.general,
    );
  }
}

enum SupportTicketStatus {
  open('OPEN', 'Open', Color(0xFFD98218), Icons.schedule_rounded),
  inProgress('IN_PROGRESS', 'In Progress', Color(0xFF1D6CE0), Icons.sync_rounded),
  resolved('RESOLVED', 'Resolved', AppColors.success, Icons.check_circle_outline_rounded),
  closed('CLOSED', 'Closed', AppColors.secondaryText, Icons.archive_outlined);

  const SupportTicketStatus(this.apiValue, this.label, this.color, this.icon);

  final String apiValue;
  final String label;
  final Color color;
  final IconData icon;

  static SupportTicketStatus fromApi(String? value) {
    final normalized = (value ?? '').toUpperCase().trim();
    return SupportTicketStatus.values.firstWhere(
      (item) => item.apiValue == normalized,
      orElse: () => SupportTicketStatus.open,
    );
  }
}

class SupportFaqItem {
  const SupportFaqItem({
    required this.id,
    required this.question,
    required this.answer,
  });

  final String id;
  final String question;
  final String answer;

  factory SupportFaqItem.fromJson(Map<String, dynamic> json) {
    return SupportFaqItem(
      id: json['id']?.toString() ?? '',
      question: json['question']?.toString() ?? '',
      answer: json['answer']?.toString() ?? '',
    );
  }

  static const List<SupportFaqItem> fallbackFaqs = [
    SupportFaqItem(
      id: 'faq-1',
      question: 'How do I download or share my LSD Travels e-ticket?',
      answer:
          'Open My Bookings, tap your upcoming journey, and select Save PDF or Share Ticket.',
    ),
    SupportFaqItem(
      id: 'faq-2',
      question: 'How long are my selected seats temporarily locked?',
      answer:
          'Selected seats are held exclusively for you for 10 minutes while you complete passenger details and payment.',
    ),
    SupportFaqItem(
      id: 'faq-3',
      question: 'What is the cancellation and refund policy?',
      answer:
          '24+ hours before departure: 90% refund. 12–24 hours: 75% refund. 4–12 hours: 50% refund. Under 4 hours: non-refundable.',
    ),
    SupportFaqItem(
      id: 'faq-4',
      question: 'Can I cancel only one passenger seat from a multi-seat booking?',
      answer:
          'Yes. Select specific seats inside the Cancel Booking flow to receive a partial refund for cancelled seats only.',
    ),
  ];
}

class SupportTicketItem {
  const SupportTicketItem({
    required this.id,
    required this.category,
    required this.subject,
    required this.description,
    required this.status,
    required this.createdAt,
    this.bookingPnr,
  });

  final String id;
  final String? bookingPnr;
  final SupportCategory category;
  final String subject;
  final String description;
  final SupportTicketStatus status;
  final DateTime createdAt;

  factory SupportTicketItem.fromJson(Map<String, dynamic> json) {
    return SupportTicketItem(
      id: json['id']?.toString() ?? '',
      bookingPnr: json['bookingPnr']?.toString(),
      category: SupportCategory.fromApi(json['category']?.toString()),
      subject: json['subject']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      status: SupportTicketStatus.fromApi(json['status']?.toString()),
      createdAt: (DateTime.tryParse(json['createdAt']?.toString() ?? '') ?? DateTime.now())
          .toLocal(),
    );
  }
}
