import 'package:dio/dio.dart';

class ApiException implements Exception {
  const ApiException({
    required this.message,
    this.statusCode,
    this.code,
    this.retryAfterSeconds,
    this.fieldErrors,
  });

  final String message;
  final int? statusCode;
  final String? code;
  final int? retryAfterSeconds;
  final Map<String, List<String>>? fieldErrors;

  bool get isRateLimited => statusCode == 429 || code == 'RATE_LIMIT_EXCEEDED';

  bool get isNetworkError => code == 'NETWORK_ERROR' || code == 'REQUEST_TIMEOUT';

  bool get isServerUnavailable =>
      statusCode == 502 ||
      statusCode == 503 ||
      statusCode == 504 ||
      code == 'DATABASE_UNAVAILABLE' ||
      code == 'SERVER_UNAVAILABLE';

  bool get isUnauthorized =>
      statusCode == 401 ||
      code == 'UNAUTHORIZED' ||
      code == 'TOKEN_EXPIRED' ||
      code == 'INVALID_TOKEN';

  bool get isRetryable => !isRateLimited && (isNetworkError || isServerUnavailable);

  factory ApiException.fromDio(DioException e) {
    final status = e.response?.statusCode;
    final retryAfter = _parseRetryAfterSeconds(e.response?.headers);
    final data = e.response?.data;

    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.sendTimeout ||
        e.type == DioExceptionType.receiveTimeout) {
      return ApiException(
        message: 'Request timed out. Please check your connection and try again.',
        statusCode: status,
        code: 'REQUEST_TIMEOUT',
      );
    }

    if (e.type == DioExceptionType.connectionError ||
        e.type == DioExceptionType.badCertificate) {
      return ApiException(
        message: 'Unable to reach LSD Travels server. Please check your internet connection.',
        statusCode: status,
        code: 'NETWORK_ERROR',
      );
    }

    if (e.type == DioExceptionType.cancel) {
      return ApiException(
        message: 'Request was cancelled.',
        statusCode: status,
        code: 'REQUEST_CANCELLED',
      );
    }

    if (data is Map<String, dynamic>) {
      final rawCode = data['code']?.toString();
      final fieldMap = _parseFieldErrors(data['details']);
      var msg = data['message']?.toString().trim() ?? '';

      if (status == 429 || rawCode == 'RATE_LIMIT_EXCEEDED') {
        return ApiException(
          message: _buildRateLimitMessage(msg, retryAfter),
          statusCode: 429,
          code: rawCode ?? 'RATE_LIMIT_EXCEEDED',
          retryAfterSeconds: retryAfter,
        );
      }

      if (fieldMap != null && fieldMap.isNotEmpty && (msg.isEmpty || msg == 'Request validation failed')) {
        final firstEntry = fieldMap.entries.first;
        msg = '${firstEntry.key}: ${firstEntry.value.first}';
      }

      if (msg.isEmpty || (status != null && status >= 500) || _looksTechnicalError(msg)) {
        msg = _fallbackMessageForStatus(status);
      }

      return ApiException(
        message: msg,
        statusCode: status,
        code: rawCode ?? _fallbackCodeForStatus(status),
        retryAfterSeconds: retryAfter,
        fieldErrors: fieldMap,
      );
    }

    if (status == 429) {
      return ApiException(
        message: _buildRateLimitMessage('', retryAfter),
        statusCode: 429,
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterSeconds: retryAfter,
      );
    }

    if (status != null) {
      return ApiException(
        message: _fallbackMessageForStatus(status),
        statusCode: status,
        code: _fallbackCodeForStatus(status),
        retryAfterSeconds: retryAfter,
      );
    }

    return const ApiException(
      message: 'Unexpected network error. Please try again.',
      code: 'NETWORK_ERROR',
    );
  }

  factory ApiException.fromError(Object error) {
    if (error is ApiException) return error;
    if (error is DioException) return ApiException.fromDio(error);
    return const ApiException(
      message: 'Something went wrong. Please try again.',
      code: 'UNKNOWN_ERROR',
    );
  }

  static int? _parseRetryAfterSeconds(Headers? headers) {
    if (headers == null) return null;
    try {
      final values = <String>[
        ...?headers['retry-after'],
        ...?headers['ratelimit-reset'],
      ];
      for (final raw in values) {
        final token = raw.split(',').first.trim();
        if (token.isEmpty) continue;
        final asInt = int.tryParse(token);
        if (asInt != null && asInt > 0) {
          // Handle Unix epoch timestamps if sent instead of relative delta seconds.
          if (asInt > 1000000000) {
            final nowSeconds = DateTime.now().millisecondsSinceEpoch ~/ 1000;
            final diff = asInt - nowSeconds;
            return diff > 0 ? diff : null;
          }
          return asInt;
        }
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  static String _buildRateLimitMessage(String serverMsg, int? retryAfter) {
    if (retryAfter != null && retryAfter > 0) {
      final waitText = retryAfter >= 60
          ? '${(retryAfter / 60).ceil()} minute${(retryAfter / 60).ceil() == 1 ? '' : 's'}'
          : '$retryAfter second${retryAfter == 1 ? '' : 's'}';
      return 'Too many requests. Please wait $waitText and try again.';
    }
    if (serverMsg.isNotEmpty) return serverMsg;
    return 'Too many requests. Please wait a moment and try again.';
  }

  static Map<String, List<String>>? _parseFieldErrors(dynamic details) {
    if (details is! Map) return null;
    final parsed = <String, List<String>>{};
    for (final entry in details.entries) {
      final value = entry.value;
      if (value is List && value.isNotEmpty) {
        parsed[entry.key.toString()] = value.map((e) => e.toString()).toList();
      }
    }
    return parsed.isEmpty ? null : parsed;
  }

  static bool _looksTechnicalError(String msg) {
    final lower = msg.toLowerCase();
    return lower.contains('prisma') ||
        lower.contains('invocation in') ||
        lower.contains('/app/dist/') ||
        lower.contains('transaction api error') ||
        lower.contains('tx.') ||
        lower.contains('at async ');
  }

  static String _fallbackMessageForStatus(int? status) {
    return switch (status) {
      400 => 'Invalid request details. Please verify your input.',
      401 => 'Your session has expired. Please sign in again.',
      403 => 'You do not have permission to perform this action.',
      404 => 'Requested resource was not found.',
      409 => 'This record conflicts with existing data.',
      422 => 'Validation failed. Please check the entered values.',
      429 => 'Too many requests. Please wait a moment and try again.',
      502 || 503 || 504 => 'Service is temporarily unavailable. Please try again shortly.',
      final s when s != null && s >= 500 => 'Server error occurred. Please try again later.',
      _ => 'Request failed. Please try again.',
    };
  }

  static String _fallbackCodeForStatus(int? status) {
    return switch (status) {
      401 => 'UNAUTHORIZED',
      403 => 'FORBIDDEN',
      404 => 'NOT_FOUND',
      409 => 'CONFLICT',
      429 => 'RATE_LIMIT_EXCEEDED',
      502 || 503 || 504 => 'SERVER_UNAVAILABLE',
      final s when s != null && s >= 500 => 'SERVER_ERROR',
      _ => 'REQUEST_FAILED',
    };
  }

  @override
  String toString() => message;
}
