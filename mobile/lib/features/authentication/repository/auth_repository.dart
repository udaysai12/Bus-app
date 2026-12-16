import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';
import 'package:google_sign_in/google_sign_in.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/socket_service.dart';
import '../../../core/services/fcm_push_service.dart';
import '../../../core/storage/secure_storage.dart';
import '../models/user_model.dart';

class AuthRepository {
  AuthRepository({
    required DioClient dioClient,
    required SecureStorageService secureStorage,
    required SocketService socketService,
  })  : _dio = dioClient,
        _secureStorage = secureStorage,
        _socket = socketService;

  final DioClient _dio;
  final SecureStorageService _secureStorage;
  final SocketService _socket;

  Future<UserModel> register({
    required String fullName,
    String? email,
    String? phone,
    required String password,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.register,
      data: {
        'fullName': fullName,
        if (email != null && email.isNotEmpty) 'email': email,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
        'password': password,
      },
    );
    return _handleAuthPayload(res['data'] as Map<String, dynamic>);
  }

  Future<UserModel> login({
    required String identifier,
    String? password,
    String? otp,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.login,
      data: {
        'identifier': identifier,
        if (password != null) 'password': password,
        if (otp != null) 'otp': otp,
      },
    );
    return _handleAuthPayload(res['data'] as Map<String, dynamic>);
  }

  static bool _googleInitialized = false;

  Future<UserModel> signInWithGoogle() async {
    if (!_googleInitialized) {
      await GoogleSignIn.instance.initialize();
      _googleInitialized = true;
    }
    final account = await GoogleSignIn.instance.authenticate();
    final idToken = account.authentication.idToken;
    final res = await _dio.post(
      ApiEndpoints.googleLogin,
      data: {
        if (idToken != null && idToken.isNotEmpty) 'idToken': idToken,
        'email': account.email,
        'fullName': account.displayName ?? account.email.split('@').first,
        'googleId': account.id,
        if (account.photoUrl != null) 'avatarUrl': account.photoUrl,
      },
    );
    return _handleAuthPayload(res['data'] as Map<String, dynamic>);
  }

  Future<String?> sendOtp({
    required String target,
    required String channel,
    required String purpose,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.sendOtp,
      data: {'target': target, 'channel': channel, 'purpose': purpose},
    );
    return (res['data'] as Map<String, dynamic>?)?['devOtp']?.toString();
  }

  Future<void> verifyOtp({
    required String target,
    required String purpose,
    required String otp,
  }) async {
    await _dio.post(
      ApiEndpoints.verifyOtp,
      data: {'target': target, 'purpose': purpose, 'otp': otp},
    );
  }

  Future<String?> forgotPassword(String identifier) async {
    final res = await _dio.post(
      ApiEndpoints.forgotPassword,
      data: {'identifier': identifier},
    );
    return (res['data'] as Map<String, dynamic>?)?['devOtp']?.toString();
  }

  Future<void> resetPassword({
    required String identifier,
    required String otp,
    required String newPassword,
  }) async {
    await _dio.post(
      ApiEndpoints.resetPassword,
      data: {'identifier': identifier, 'otp': otp, 'newPassword': newPassword},
    );
  }

  Future<UserModel?> restoreUser() async {
    final token = await _secureStorage.getAccessToken();
    if (token == null || token.isEmpty) return null;
    try {
      final res = await _dio.get(
        ApiEndpoints.me,
        cacheKey: 'user_me',
        cacheTtl: const Duration(minutes: 10),
      );
      _socket.connect(accessToken: token);
      unawaited(FcmPushService.syncTokenWithBackend());
      return UserModel.fromJson(res['data'] as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  Future<UserModel> updateProfile(Map<String, dynamic> payload) async {
    final res = await _dio.patch(ApiEndpoints.me, data: payload);
    await _dio.invalidateCache('user_me');
    return UserModel.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<UserModel> uploadAvatar(Uint8List bytes, {String mimeType = 'image/jpeg'}) async {
    final res = await _dio.post(
      ApiEndpoints.uploadAvatar,
      data: {
        'imageBase64': base64Encode(bytes),
        'mimeType': mimeType,
      },
    );
    await _dio.invalidateCache('user_me');
    return UserModel.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<UserModel> removeAvatar() async {
    final res = await _dio.delete(ApiEndpoints.uploadAvatar);
    await _dio.invalidateCache('user_me');
    return UserModel.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<void> logout() async {
    final refreshToken = await _secureStorage.getRefreshToken();
    await FcmPushService.syncTokenWithBackend(clear: true);
    try {
      await _dio.post(ApiEndpoints.logout, data: {'refreshToken': refreshToken});
    } catch (_) {
      // Ignore network errors on logout
    }
    await _secureStorage.clearTokens();
    await _dio.clearUserCache();
    _socket.disconnect();
  }

  Future<void> deleteAccount() async {
    await _dio.delete(ApiEndpoints.me);
    await _secureStorage.clearTokens();
    await _dio.clearUserCache();
    _socket.disconnect();
  }

  Future<UserModel> _handleAuthPayload(Map<String, dynamic> data) async {
    final tokens = data['tokens'] as Map<String, dynamic>;
    final accessToken = tokens['accessToken'] as String;
    await _secureStorage.saveTokens(
      accessToken: accessToken,
      refreshToken: tokens['refreshToken'] as String,
    );
    _socket.connect(accessToken: accessToken);
    unawaited(FcmPushService.syncTokenWithBackend());
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }
}
