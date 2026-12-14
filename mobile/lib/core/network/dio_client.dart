import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../config/env_config.dart';
import '../storage/app_cache_service.dart';
import '../storage/secure_storage.dart';
import '../widgets/show_snack_bar.dart';
import 'api_endpoints.dart';
import 'api_exception.dart';

class DioClient {
  DioClient({
    required SecureStorageService secureStorage,
    AppCacheService? cache,
  })  : _secureStorage = secureStorage,
        _cache = cache {
    _dio = Dio(
      BaseOptions(
        baseUrl: EnvConfig.apiBaseUrl,
        connectTimeout: const Duration(seconds: 12),
        receiveTimeout: const Duration(seconds: 15),
        headers: const {'Content-Type': 'application/json'},
      ),
    );

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _secureStorage.getAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          if (kDebugMode) {
            debugPrint('[API ->] ${options.method} ${options.path}');
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final status = error.response?.statusCode;

          if (status == 401 &&
              error.requestOptions.extra['retried'] != true &&
              !error.requestOptions.path.contains(ApiEndpoints.refresh)) {
            final refreshed = await _tryRefresh();
            if (refreshed) {
              error.requestOptions.extra['retried'] = true;
              final newToken = await _secureStorage.getAccessToken();
              error.requestOptions.headers['Authorization'] = 'Bearer $newToken';
              try {
                final retryResponse = await _dio.fetch(error.requestOptions);
                handler.resolve(retryResponse);
                return;
              } on DioException catch (retryErr) {
                handler.next(retryErr);
                return;
              }
            }
          }

          if (status == 429) {
            _notifyRateLimitOnce(ApiException.fromDio(error));
            handler.next(error);
            return;
          }

          if (_shouldRetryTransientGet(error)) {
            error.requestOptions.extra['transientRetried'] = true;
            await Future<void>.delayed(const Duration(milliseconds: 600));
            try {
              final retryResponse = await _dio.fetch(error.requestOptions);
              handler.resolve(retryResponse);
              return;
            } on DioException catch (retryErr) {
              handler.next(retryErr);
              return;
            }
          }

          handler.next(error);
        },
      ),
    );
  }

  late final Dio _dio;
  final SecureStorageService _secureStorage;
  final AppCacheService? _cache;
  Completer<bool>? _refreshCompleter;
  final Map<String, Future<dynamic>> _inFlightGets = {};
  DateTime? _lastRateLimitAlertAt;

  AppCacheService? get cache => _cache;

  Future<void> invalidateCache(String key) async => _cache?.invalidate(key);

  Future<void> invalidateCachePrefix(String prefix) async => _cache?.invalidatePrefix(prefix);

  Future<void> clearUserCache() async => _cache?.clearUserScoped();

  bool _shouldRetryTransientGet(DioException error) {
    if (error.requestOptions.method.toUpperCase() != 'GET') return false;
    if (error.requestOptions.extra['transientRetried'] == true) return false;
    final status = error.response?.statusCode;
    return error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.connectionError ||
        status == 502 ||
        status == 503 ||
        status == 504;
  }

  void _notifyRateLimitOnce(ApiException ex) {
    final now = DateTime.now();
    if (_lastRateLimitAlertAt != null &&
        now.difference(_lastRateLimitAlertAt!) < const Duration(seconds: 4)) {
      return;
    }
    _lastRateLimitAlertAt = now;
    ShowSnackBar.warning(ex.message);
  }

  Future<bool> _tryRefresh() async {
    if (_refreshCompleter != null) {
      return _refreshCompleter!.future;
    }
    final completer = Completer<bool>();
    _refreshCompleter = completer;
    try {
      final refreshToken = await _secureStorage.getRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) {
        completer.complete(false);
        return false;
      }
      final res = await Dio(
        BaseOptions(
          baseUrl: EnvConfig.apiBaseUrl,
          connectTimeout: const Duration(seconds: 10),
          receiveTimeout: const Duration(seconds: 12),
        ),
      ).post(
        ApiEndpoints.refresh,
        data: {'refreshToken': refreshToken},
      );
      final tokens = res.data['data']?['tokens'] as Map<String, dynamic>?;
      if (tokens == null) {
        completer.complete(false);
        return false;
      }
      await _secureStorage.saveTokens(
        accessToken: tokens['accessToken'] as String,
        refreshToken: tokens['refreshToken'] as String,
      );
      completer.complete(true);
      return true;
    } catch (_) {
      await _secureStorage.clearTokens();
      if (!completer.isCompleted) completer.complete(false);
      return false;
    } finally {
      _refreshCompleter = null;
    }
  }

  Future<dynamic> get(
    String path, {
    Map<String, dynamic>? query,
    String? cacheKey,
    Duration cacheTtl = const Duration(minutes: 5),
    bool persistCache = true,
    bool forceRefresh = false,
    bool staleFallback = true,
  }) async {
    if (cacheKey != null && !forceRefresh && _cache != null) {
      final cached = await _cache.get(cacheKey);
      if (cached != null) {
        if (kDebugMode) {
          debugPrint('[CACHE HIT] $cacheKey');
        }
        return cached;
      }
    }

    final flightKey = '$path?${query ?? const {}}';
    final existing = !forceRefresh ? _inFlightGets[flightKey] : null;
    if (existing != null) {
      return existing;
    }

    final future = _executeGet(
      path,
      query: query,
      cacheKey: cacheKey,
      cacheTtl: cacheTtl,
      persistCache: persistCache,
      staleFallback: staleFallback,
    );
    _inFlightGets[flightKey] = future;
    try {
      return await future;
    } finally {
      if (_inFlightGets[flightKey] == future) {
        _inFlightGets.remove(flightKey);
      }
    }
  }

  Future<dynamic> _executeGet(
    String path, {
    Map<String, dynamic>? query,
    String? cacheKey,
    Duration cacheTtl = const Duration(minutes: 5),
    bool persistCache = true,
    bool staleFallback = true,
  }) async {
    try {
      final res = await _dio.get(path, queryParameters: query);
      if (cacheKey != null && _cache != null) {
        await _cache.set(cacheKey, res.data, ttl: cacheTtl, persist: persistCache);
      }
      return res.data;
    } on DioException catch (e) {
      if (cacheKey != null && staleFallback && _cache != null) {
        final stale = await _cache.get(cacheKey, allowExpired: true);
        if (stale != null) {
          if (kDebugMode) {
            debugPrint('[CACHE STALE FALLBACK] $cacheKey');
          }
          return stale;
        }
      }
      throw ApiException.fromDio(e);
    } catch (e) {
      throw ApiException.fromError(e);
    }
  }

  Future<dynamic> post(
    String path, {
    dynamic data,
    Map<String, String>? headers,
  }) async {
    try {
      final res = await _dio.post(
        path,
        data: data,
        options: headers != null ? Options(headers: headers) : null,
      );
      return res.data;
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    } catch (e) {
      throw ApiException.fromError(e);
    }
  }

  Future<dynamic> patch(String path, {dynamic data}) async {
    try {
      final res = await _dio.patch(path, data: data);
      return res.data;
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    } catch (e) {
      throw ApiException.fromError(e);
    }
  }

  Future<dynamic> delete(String path) async {
    try {
      final res = await _dio.delete(path);
      return res.data;
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    } catch (e) {
      throw ApiException.fromError(e);
    }
  }
}
