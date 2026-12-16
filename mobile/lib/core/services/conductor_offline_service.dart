import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:uuid/uuid.dart';
import '../../features/conductor/models/conductor_models.dart';

class ConductorOfflineService {
  ConductorOfflineService({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
            );

  final FlutterSecureStorage _storage;
  static const String _manifestPrefix = 'lsd_conductor_manifest_';
  static const String _queueKey = 'lsd_conductor_offline_queue_v1';
  static const _uuid = Uuid();

  Future<void> cacheOverviewJson(
    String scheduleId,
    Map<String, dynamic> overviewJson,
  ) async {
    await _storage.write(
      key: '$_manifestPrefix$scheduleId',
      value: jsonEncode(overviewJson),
    );
  }

  Future<Map<String, dynamic>?> loadCachedOverviewJson(String scheduleId) async {
    final raw = await _storage.read(key: '$_manifestPrefix$scheduleId');
    if (raw == null || raw.isEmpty) return null;
    try {
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  Future<List<Map<String, dynamic>>> getPendingEvents({String? scheduleId}) async {
    final raw = await _storage.read(key: _queueKey);
    if (raw == null || raw.isEmpty) return [];
    try {
      final list = (jsonDecode(raw) as List<dynamic>)
          .whereType<Map<String, dynamic>>()
          .toList();
      if (scheduleId == null) return list;
      return list.where((e) => e['scheduleId'] == scheduleId).toList();
    } catch (_) {
      return [];
    }
  }

  Future<int> enqueueOfflineEvent({
    required String scheduleId,
    required String type,
    required Map<String, dynamic> payload,
  }) async {
    final events = await getPendingEvents();
    events.add({
      'eventId': _uuid.v4(),
      'scheduleId': scheduleId,
      'type': type,
      'payload': payload,
      'queuedAt': DateTime.now().toUtc().toIso8601String(),
    });
    await _storage.write(key: _queueKey, value: jsonEncode(events));
    return events.where((e) => e['scheduleId'] == scheduleId).length;
  }

  Future<void> removeSyncedEvents(List<String> eventIds) async {
    if (eventIds.isEmpty) return;
    final idSet = eventIds.toSet();
    final events = await getPendingEvents();
    events.removeWhere((e) => idSet.contains(e['eventId']?.toString()));
    await _storage.write(key: _queueKey, value: jsonEncode(events));
  }

  QrVerifyResult? verifyOfflineInManifest({
    required Map<String, dynamic> cachedOverview,
    required String code,
  }) {
    final target = code.trim().toLowerCase();
    if (target.isEmpty) return null;

    final passengers = (cachedOverview['passengers'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .toList();
    final matches = passengers.where((p) {
      final pnr = (p['pnr']?.toString() ?? '').toLowerCase();
      final bookingId = (p['bookingId']?.toString() ?? '').toLowerCase();
      final qrToken = (p['qrToken']?.toString() ?? '').toLowerCase();
      return pnr == target ||
          bookingId == target ||
          (qrToken.isNotEmpty && target.contains(qrToken));
    }).toList();

    if (matches.isEmpty) return null;
    final first = matches.first;
    final alreadyBoarded =
        matches.every((m) => (m['boardingStatus']?.toString() ?? '') == 'BOARDED');

    return QrVerifyResult(
      scanResult: alreadyBoarded ? 'ALREADY_BOARDED' : 'VALID',
      alreadyBoarded: alreadyBoarded,
      markedBoarded: true,
      bookingId: first['bookingId']?.toString() ?? '',
      pnr: first['pnr']?.toString() ?? code.toUpperCase(),
      contactPhone: first['contactPhone']?.toString() ?? '',
      boardingPoint: first['boardingPointName']?.toString() ?? '',
      droppingPoint: first['droppingPointName']?.toString() ?? '',
      seats: matches
          .map(
            (m) => <String, dynamic>{
              'seatNumber': m['seatNumber']?.toString() ?? '',
              'passengerName': m['passengerName']?.toString() ?? 'Traveler',
              'boardingStatus': 'BOARDED',
            },
          )
          .toList(),
    );
  }
}
