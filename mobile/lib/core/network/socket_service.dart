import 'package:socket_io_client/socket_io_client.dart' as io;
import '../config/env_config.dart';

class SocketService {
  io.Socket? _socket;
  String? _lastAccessToken;
  String? _activeScheduleId;
  void Function(String event, Map<String, dynamic> data)? _seatHandler;
  void Function(bool connected)? _connectionHandler;

  final Map<String, ({String scheduleId, String action})> _pendingSeatPreviews = {};

  bool get isConnected => _socket?.connected == true;

  void ensureConnected({String? accessToken}) {
    final normalized = accessToken?.trim();
    if (_socket == null) {
      connect(accessToken: normalized);
      return;
    }
    if (normalized != null && normalized.isNotEmpty && normalized != _lastAccessToken) {
      connect(accessToken: normalized);
      return;
    }
    if (!isConnected) {
      _socket?.connect();
    }
  }

  void connect({String? accessToken}) {
    _socket?.dispose();
    _socket = null;
    _lastAccessToken = accessToken?.trim();

    _socket = io.io(
      EnvConfig.socketUrl,
      io.OptionBuilder()
          .setTransports(['websocket', 'polling'])
          .enableReconnection()
          .disableAutoConnect()
          .setAuth(
            _lastAccessToken != null && _lastAccessToken!.isNotEmpty
                ? {'token': _lastAccessToken}
                : {},
          )
          .build(),
    );

    _socket?.onConnect((_) {
      _connectionHandler?.call(true);
      if (_activeScheduleId != null && _activeScheduleId!.isNotEmpty) {
        _socket?.emit('schedule:join', _activeScheduleId);
      }
      _bindSeatListeners();
      _flushPendingSeatPreviews();
    });

    _socket?.onReconnect((_) {
      _connectionHandler?.call(true);
      if (_activeScheduleId != null && _activeScheduleId!.isNotEmpty) {
        _socket?.emit('schedule:join', _activeScheduleId);
      }
      _bindSeatListeners();
      _flushPendingSeatPreviews();
    });

    _socket?.onDisconnect((_) => _connectionHandler?.call(false));
    _socket?.onConnectError((_) => _connectionHandler?.call(false));

    _bindSeatListeners();
    _socket?.connect();
  }

  void _bindSeatListeners() {
    final handler = _seatHandler;
    if (handler == null || _socket == null) return;
    for (final event in ['seat:locked', 'seat:booked', 'seat:released']) {
      _socket?.off(event);
      _socket?.on(event, (payload) {
        if (payload is Map<String, dynamic>) {
          handler(event, payload);
        } else if (payload is Map) {
          handler(event, Map<String, dynamic>.from(payload));
        }
      });
    }
  }

  void joinSchedule(String scheduleId) {
    _activeScheduleId = scheduleId;
    if (isConnected) {
      _socket?.emit('schedule:join', scheduleId);
    }
  }

  void leaveSchedule(String scheduleId) {
    if (_activeScheduleId == scheduleId) {
      _activeScheduleId = null;
    }
    _socket?.emit('schedule:leave', scheduleId);
  }

  void emitSeatPreview({
    required String scheduleId,
    required String action,
    required List<String> seatIds,
  }) {
    if (scheduleId.isEmpty || seatIds.isEmpty) return;
    if (!isConnected) {
      for (final id in seatIds) {
        _pendingSeatPreviews[id] = (scheduleId: scheduleId, action: action);
      }
      if (_socket != null && !isConnected) {
        _socket?.connect();
      }
      return;
    }
    _socket?.emit('seat:preview', {
      'scheduleId': scheduleId,
      'action': action,
      'seatIds': seatIds,
    });
  }

  void _flushPendingSeatPreviews() {
    if (!isConnected || _pendingSeatPreviews.isEmpty) return;
    final grouped = <String, List<String>>{};
    for (final entry in _pendingSeatPreviews.entries) {
      final key = '${entry.value.scheduleId}::${entry.value.action}';
      grouped.putIfAbsent(key, () => []).add(entry.key);
    }
    _pendingSeatPreviews.clear();
    for (final entry in grouped.entries) {
      final parts = entry.key.split('::');
      _socket?.emit('seat:preview', {
        'scheduleId': parts[0],
        'action': parts[1],
        'seatIds': entry.value,
      });
    }
  }

  void onSeatUpdates(void Function(String event, Map<String, dynamic> data) handler) {
    _seatHandler = handler;
    _bindSeatListeners();
  }

  void onConnectionChanged(void Function(bool connected) handler) {
    _connectionHandler = handler;
    handler(isConnected);
  }

  void disconnect() {
    _activeScheduleId = null;
    _seatHandler = null;
    _pendingSeatPreviews.clear();
    _connectionHandler?.call(false);
    _socket?.dispose();
    _socket = null;
  }
}
