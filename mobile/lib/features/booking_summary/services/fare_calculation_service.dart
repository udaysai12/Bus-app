import '../../../core/config/app_constants.dart';

class FareBreakdown {
  const FareBreakdown({
    required this.baseFare,
    required this.taxAmount,
    required this.convenienceFee,
    this.insuranceFee = 0,
    required this.discountAmount,
    required this.totalAmount,
  });

  final double baseFare;
  final double taxAmount;
  final double convenienceFee;
  final double insuranceFee;
  final double discountAmount;
  final double totalAmount;
}

class FeeCalculationService {
  const FeeCalculationService();

  static const double insuranceFeePerSeat = 15.0;

  FareBreakdown compute({
    required double baseFare,
    required int seatCount,
    bool insuranceOpted = false,
    double discountAmount = 0,
  }) {
    final taxAmount = (baseFare * AppConstants.gstRate * 100).round() / 100;
    final convenienceFee = seatCount * AppConstants.convenienceFeePerSeat;
    final insuranceFee = insuranceOpted ? seatCount * insuranceFeePerSeat : 0.0;
    final rawTotal = baseFare + taxAmount + convenienceFee + insuranceFee - discountAmount;
    final totalAmount = rawTotal < 0 ? 0.0 : (rawTotal * 100).round() / 100;

    return FareBreakdown(
      baseFare: baseFare,
      taxAmount: taxAmount,
      convenienceFee: convenienceFee,
      insuranceFee: insuranceFee,
      discountAmount: discountAmount,
      totalAmount: totalAmount,
    );
  }
}
