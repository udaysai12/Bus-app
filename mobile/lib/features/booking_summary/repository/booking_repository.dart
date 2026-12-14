import 'package:uuid/uuid.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../../boarding_points/models/route_point_model.dart';

class BookingRepository {
  BookingRepository({required DioClient dioClient}) : _dio = dioClient;
  final DioClient _dio;

  Future<List<RoutePointModel>> getBoardingPoints(String scheduleId) async {
    final res = await _dio.get(ApiEndpoints.boardingPoints(scheduleId));
    final list = res['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => RoutePointModel.fromJson(e as Map<String, dynamic>, isBoarding: true))
        .toList();
  }

  Future<List<RoutePointModel>> getDroppingPoints(String scheduleId) async {
    final res = await _dio.get(ApiEndpoints.droppingPoints(scheduleId));
    final list = res['data'] as List<dynamic>? ?? const [];
    return list
        .map((e) => RoutePointModel.fromJson(e as Map<String, dynamic>, isBoarding: false))
        .toList();
  }

  Future<List<Map<String, dynamic>>> getSavedPassengers() async {
    final res = await _dio.get(
      ApiEndpoints.passengers,
      cacheKey: 'passengers_list',
      cacheTtl: const Duration(minutes: 10),
    );
    return (res['data'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
  }

  Future<List<Map<String, dynamic>>> getCoupons() async {
    final res = await _dio.get(
      ApiEndpoints.coupons,
      cacheKey: 'offers_active',
      cacheTtl: const Duration(minutes: 10),
    );
    return (res['data'] as List<dynamic>? ?? const []).cast<Map<String, dynamic>>();
  }

  Future<double> validateCoupon(
    String code,
    double baseFare, {
    String? operatorId,
    String? routeId,
    List<String>? seatTypes,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.validateCoupon,
      data: {
        'code': code,
        'baseFare': baseFare,
        'channel': 'ONLINE',
        if (operatorId != null && operatorId.isNotEmpty) 'operatorId': operatorId,
        if (routeId != null && routeId.isNotEmpty) 'routeId': routeId,
        if (seatTypes != null && seatTypes.isNotEmpty) 'seatTypes': seatTypes,
      },
    );
    return ((res['data'] as Map<String, dynamic>)['discountAmount'] as num).toDouble();
  }

  Future<Map<String, dynamic>> createBooking(Map<String, dynamic> payload) async {
    final key = const Uuid().v4();
    final res = await _dio.post(
      ApiEndpoints.bookings,
      data: {...payload, 'idempotencyKey': key},
      headers: {'Idempotency-Key': key},
    );
    return res['data'] as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> createPaymentOrder(String bookingId) async {
    final res = await _dio.post(
      ApiEndpoints.createPayment,
      data: {'bookingId': bookingId, 'provider': 'MOCK'},
    );
    return res['data'] as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> verifyPayment({
    required String paymentId,
    required String outcome,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.verifyPayment,
      data: {'paymentId': paymentId, 'outcome': outcome},
    );
    return res['data'] as Map<String, dynamic>;
  }
}
