import 'dart:async';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/widgets.dart';
import '../../firebase_options.dart';
import '../di/injection_container.dart';
import '../network/api_endpoints.dart';
import '../network/dio_client.dart';
import '../storage/secure_storage.dart';
import 'destination_alert_service.dart';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await _initFirebaseCore();
    }
    if (message.data['type'] == 'DESTINATION_ALERT' &&
        message.notification == null) {
      final title = message.data['title']?.toString() ?? 'Destination Reached';
      final body = message.data['body']?.toString() ??
          'Your bus is arriving at your destination.';
      await DestinationAlertService.showSystemAlert(
        title: title,
        body: body,
        vibrate: message.data['vibrate'] != 'false',
      );
    }
  } catch (_) {
    // Ignore on unsupported platforms or uninitialized isolates
  }
}

Future<void> _initFirebaseCore() async {
  final options = DefaultFirebaseOptions.currentPlatform;
  if (options.apiKey.isNotEmpty) {
    await Firebase.initializeApp(options: options);
  } else {
    await Firebase.initializeApp();
  }
}

class FcmPushService {
  FcmPushService._();

  static bool _initialized = false;

  static Future<void> initializeFirebase() async {
    try {
      if (Firebase.apps.isEmpty) {
        await _initFirebaseCore();
      }
      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);
    } catch (_) {
      // Safe no-op in widget tests or unsupported desktop hosts
    }
  }

  static Future<void> init(GlobalKey<NavigatorState> navigatorKey) async {
    if (_initialized) return;
    _initialized = true;
    try {
      if (Firebase.apps.isEmpty) return;
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(alert: true, badge: true, sound: true);

      FirebaseMessaging.onMessage.listen((message) {
        _handleRemoteMessage(message, navigatorKey);
      });

      FirebaseMessaging.onMessageOpenedApp.listen((message) {
        _handleRemoteMessage(message, navigatorKey);
      });

      final initialMessage = await messaging.getInitialMessage();
      if (initialMessage != null) {
        _handleRemoteMessage(initialMessage, navigatorKey);
      }

      messaging.onTokenRefresh.listen((token) {
        unawaited(_pushTokenToBackend(token));
      });

      unawaited(syncTokenWithBackend());
    } catch (_) {
      // Safe no-op on non-Firebase environments/tests
    }
  }

  static void _handleRemoteMessage(
    RemoteMessage message,
    GlobalKey<NavigatorState> navigatorKey,
  ) {
    final data = Map<String, dynamic>.from(message.data);
    data['title'] ??= message.notification?.title ?? 'LSD Travels';
    data['body'] ??= message.notification?.body ?? '';
    data['vibrate'] = data['vibrate']?.toString() != 'false';

    unawaited(sl<DioClient>().invalidateCache('notifications_list'));

    final isDestAlert = data['type'] == 'DESTINATION_ALERT' ||
        (message.notification?.title?.contains('Destination') ?? false) ||
        (message.notification?.title?.contains('Approaching') ?? false);
    if (isDestAlert) {
      unawaited(DestinationAlertService.handleSocketAlert(data, navigatorKey));
    } else {
      unawaited(DestinationAlertService.handleUserNotification(data));
    }
  }

  static Future<void> syncTokenWithBackend({bool clear = false}) async {
    try {
      if (Firebase.apps.isEmpty) return;
      final accessToken = await sl<SecureStorageService>().getAccessToken();
      if (accessToken == null || accessToken.isEmpty) return;

      if (clear) {
        await _pushTokenToBackend(null);
        return;
      }

      final fcmToken = await FirebaseMessaging.instance.getToken();
      if (fcmToken != null && fcmToken.trim().isNotEmpty) {
        await _pushTokenToBackend(fcmToken.trim());
      }
    } catch (_) {
      // Non-blocking sync
    }
  }

  static Future<void> _pushTokenToBackend(String? fcmToken) async {
    try {
      final accessToken = await sl<SecureStorageService>().getAccessToken();
      if (accessToken == null || accessToken.isEmpty) return;
      await sl<DioClient>().post(
        ApiEndpoints.registerFcmToken,
        data: {'fcmToken': fcmToken},
      );
    } catch (_) {
      // Non-blocking sync
    }
  }
}
