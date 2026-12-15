import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_colors.dart';

class DestinationAlertService {
  DestinationAlertService._();

  static const MethodChannel _channel =
      MethodChannel('com.lsdtravels.lsd_travels/alerts');

  static final Set<String> _shownKeys = <String>{};
  static bool _dialogVisible = false;

  static Future<void> requestPermissionIfNeeded() async {
    try {
      await _channel.invokeMethod('requestPermission');
    } catch (_) {
      // Ignored on platforms/tests without native alert channel
    }
  }

  static Future<void> triggerVibrationPattern() async {
    try {
      await _channel.invokeMethod('vibratePattern');
    } catch (_) {
      // Fallback haptic pulses for iOS/tests/unsupported devices
      for (var i = 0; i < 3; i++) {
        await HapticFeedback.vibrate();
        await Future<void>.delayed(const Duration(milliseconds: 180));
        await HapticFeedback.heavyImpact();
      }
    }
  }

  static Future<void> showSystemAlert({
    required String title,
    required String body,
    bool vibrate = true,
  }) async {
    try {
      await _channel.invokeMethod('showDestinationAlert', {
        'title': title,
        'body': body,
        'vibrate': vibrate,
      });
    } catch (_) {
      if (vibrate) {
        await triggerVibrationPattern();
      }
    }
  }

  static Future<void> handleSocketAlert(
    Map<String, dynamic> payload,
    GlobalKey<NavigatorState> navigatorKey,
  ) async {
    final bookingId = payload['bookingId']?.toString() ?? '';
    final mode = payload['mode']?.toString().toUpperCase() ?? 'REACHED';
    final dedupeKey =
        bookingId.isNotEmpty ? '$bookingId:$mode' : (payload['notificationId']?.toString() ?? '');
    if (dedupeKey.isNotEmpty && _shownKeys.contains(dedupeKey)) {
      return;
    }
    if (dedupeKey.isNotEmpty) {
      _shownKeys.add(dedupeKey);
    }

    final title = payload['title']?.toString() ?? 'Destination Reached';
    final body = payload['body']?.toString() ?? 'Your bus has arrived at your destination.';
    final stopName =
        payload['stopName']?.toString() ?? payload['droppingPointName']?.toString() ?? '';
    final pnr = payload['pnr']?.toString() ?? '';
    final busName = payload['busName']?.toString() ?? '';
    final busNumber = payload['busNumber']?.toString() ?? '';
    final vibrate = payload['vibrate'] != false;

    await showSystemAlert(title: title, body: body, vibrate: vibrate);

    final ctx = navigatorKey.currentContext;
    if (ctx == null || !ctx.mounted || _dialogVisible) return;

    await showAlertDialog(
      context: ctx,
      mode: mode,
      title: title,
      body: body,
      stopName: stopName,
      pnr: pnr,
      busLabel: [busName, busNumber].where((e) => e.isNotEmpty).join(' • '),
    );
  }

  static Future<void> handleUserNotification(
    Map<String, dynamic> payload,
  ) async {
    final type = payload['type']?.toString().toUpperCase() ?? 'GENERAL';
    // Destination alerts already render their dedicated dialog via handleSocketAlert
    if (type == 'DESTINATION_ALERT') return;

    final title = payload['title']?.toString().trim() ?? '';
    final body = payload['body']?.toString().trim() ?? '';
    if (title.isEmpty && body.isEmpty) return;

    final id = payload['id']?.toString() ?? payload['notificationId']?.toString() ?? '';
    final bookingId = payload['bookingId']?.toString() ?? '';
    final dedupeKey = id.isNotEmpty
        ? 'notif:$id'
        : bookingId.isNotEmpty
            ? 'notif:$type:$bookingId:$title'
            : 'notif:$type:$title:$body';
    if (_shownKeys.contains(dedupeKey)) return;
    _shownKeys.add(dedupeKey);

    await showSystemAlert(
      title: title.isNotEmpty ? title : 'LSD Travels Update',
      body: body.isNotEmpty ? body : title,
      vibrate: true,
    );
  }

  static Future<void> showAlertDialog({
    required BuildContext context,
    required String mode,
    required String title,
    required String body,
    String stopName = '',
    String pnr = '',
    String busLabel = '',
  }) async {
    if (!context.mounted) return;
    _dialogVisible = true;
    final isReached = mode.toUpperCase() == 'REACHED';
    final accent = isReached ? AppColors.success : AppColors.accentRed;

    try {
      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (ctx) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.14),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  isReached ? Icons.flag_circle_rounded : Icons.notifications_active_rounded,
                  color: accent,
                  size: 26,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      isReached ? 'DESTINATION REACHED' : 'APPROACHING STOP',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.8,
                        color: accent,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      stopName.isNotEmpty ? stopName : title,
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(body, style: const TextStyle(fontSize: 14, height: 1.4)),
              if (busLabel.isNotEmpty || pnr.isNotEmpty) ...[
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    if (busLabel.isNotEmpty)
                      Chip(
                        label: Text(busLabel, style: const TextStyle(fontSize: 11.5)),
                        visualDensity: VisualDensity.compact,
                      ),
                    if (pnr.isNotEmpty)
                      Chip(
                        label: Text('PNR: $pnr', style: const TextStyle(fontSize: 11.5)),
                        visualDensity: VisualDensity.compact,
                      ),
                  ],
                ),
              ],
            ],
          ),
          actions: [
            TextButton.icon(
              onPressed: triggerVibrationPattern,
              icon: const Icon(Icons.vibration_rounded, size: 18),
              label: const Text('Vibrate'),
            ),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: accent),
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Got it'),
            ),
          ],
        ),
      );
    } finally {
      _dialogVisible = false;
    }
  }
}
