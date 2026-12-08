import '../../../core/config/app_constants.dart';

class FareBreakdown {
  const FareBreakdown({
    required this.baseFare,
    required this.taxAmount,
    required this.convenienceFee,
    required this.discountAmount,
    required this.totalAmount,
  });

  final double baseFare;
  final double taxAmount;
  final double convenienceFee;
  final double discountAmount;
  final double totalAmount;
}

class FeeCalculationService {
  const FeeCalculationService();

  FareBreakdown compute({
    required double baseFare,
    required int seatCount,
    double discountAmount = 0,
  }) {
    final taxAmount = (baseFare * AppConstants.gstRate * 100).round() / 100;
    final convenienceFee = seatCount * AppConstants.convenienceFeePerSeat;
    final rawTotal = baseFare + taxAmount + convenienceFee - discountAmount;
    final totalAmount = rawTotal < 0 ? 0.0 : (rawTotal * 100).round() / 100;

    return FareBreakdown(
      baseFare: baseFare,
      taxAmount: taxAmount,
      convenienceFee: convenienceFee,
      discountAmount: discountAmount,
      totalAmount: totalAmount,
    );
  }
}
