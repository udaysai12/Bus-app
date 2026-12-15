import 'package:socket_io_client/socket_io_client.dart' as io;
import '../config/env_config.dart';

class SocketService {
  io.Socket? _socket;
  String? _lastAccessToken;
  String? _activeScheduleId;
  String? _activeConductorScheduleId;
  String? _activeChatBookingId;
  void Function(String event, Map<String, dynamic> data)? _seatHandler;
  void Function(Map<String, dynamic> data)? _boardingHandler;
  void Function(Map<String, dynamic> data)? _chatHandler;
  void Function(String event, Map<String, dynamic> data)? _tripTelemetryHandler;
  void Function(Map<String, dynamic> data)? _destinationAlertHandler;
  void Function(Map<String, dynamic> data)? _userNotificationHandler;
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
      if (_activeConductorScheduleId != null && _activeConductorScheduleId!.isNotEmpty) {
        _socket?.emit('conductor:join', _activeConductorScheduleId);
      }
      if (_activeChatBookingId != null && _activeChatBookingId!.isNotEmpty) {
        _socket?.emit('chat:join', _activeChatBookingId);
      }
      _bindSeatListeners();
      _bindBoardingListener();
      _bindChatListener();
      _bindTelemetryListeners();
      _bindDestinationAlertListener();
      _bindUserNotificationListener();
      _flushPendingSeatPreviews();
    });

    _socket?.onReconnect((_) {
      _connectionHandler?.call(true);
      if (_activeScheduleId != null && _activeScheduleId!.isNotEmpty) {
        _socket?.emit('schedule:join', _activeScheduleId);
      }
      if (_activeConductorScheduleId != null && _activeConductorScheduleId!.isNotEmpty) {
        _socket?.emit('conductor:join', _activeConductorScheduleId);
      }
      if (_activeChatBookingId != null && _activeChatBookingId!.isNotEmpty) {
        _socket?.emit('chat:join', _activeChatBookingId);
      }
      _bindSeatListeners();
      _bindBoardingListener();
      _bindChatListener();
      _bindTelemetryListeners();
      _bindDestinationAlertListener();
      _bindUserNotificationListener();
      _flushPendingSeatPreviews();
    });

    _socket?.onDisconnect((_) => _connectionHandler?.call(false));
    _socket?.onConnectError((_) => _connectionHandler?.call(false));

    _bindSeatListeners();
    _bindBoardingListener();
    _bindChatListener();
    _bindTelemetryListeners();
    _bindDestinationAlertListener();
    _bindUserNotificationListener();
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

  void _bindBoardingListener() {
    final handler = _boardingHandler;
    if (handler == null || _socket == null) return;
    _socket?.off('boarding:updated');
    _socket?.on('boarding:updated', (payload) {
      if (payload is Map<String, dynamic>) {
        handler(payload);
      } else if (payload is Map) {
        handler(Map<String, dynamic>.from(payload));
      }
    });
  }

  void _bindChatListener() {
    final handler = _chatHandler;
    if (handler == null || _socket == null) return;
    _socket?.off('chat:message');
    _socket?.on('chat:message', (payload) {
      if (payload is Map<String, dynamic>) {
        handler(payload);
      } else if (payload is Map) {
        handler(Map<String, dynamic>.from(payload));
      }
    });
  }

  void joinConductorSchedule(String scheduleId) {
    _activeConductorScheduleId = scheduleId;
    if (isConnected) {
      _socket?.emit('conductor:join', scheduleId);
    }
  }

  void leaveConductorSchedule(String scheduleId) {
    if (_activeConductorScheduleId == scheduleId) {
      _activeConductorScheduleId = null;
    }
    _socket?.emit('conductor:leave', scheduleId);
  }

  void onBoardingUpdated(void Function(Map<String, dynamic> data) handler) {
    _boardingHandler = handler;
    _bindBoardingListener();
  }

  void joinTripChat(String bookingId) {
    _activeChatBookingId = bookingId;
    if (isConnected) {
      _socket?.emit('chat:join', bookingId);
    }
  }

  void leaveTripChat(String bookingId) {
    if (_activeChatBookingId == bookingId) {
      _activeChatBookingId = null;
    }
    _socket?.emit('chat:leave', bookingId);
  }

  void onChatMessage(void Function(Map<String, dynamic> data) handler) {
    _chatHandler = handler;
    _bindChatListener();
  }

  void _bindTelemetryListeners() {
    final handler = _tripTelemetryHandler;
    if (handler == null || _socket == null) return;
    for (final event in ['trip:location', 'trip:status', 'trip:incident']) {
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

  void onTripTelemetry(void Function(String event, Map<String, dynamic> data) handler) {
    _tripTelemetryHandler = handler;
    _bindTelemetryListeners();
  }

  void _bindDestinationAlertListener() {
    final handler = _destinationAlertHandler;
    if (handler == null || _socket == null) return;
    _socket?.off('trip:destination_alert');
    _socket?.on('trip:destination_alert', (payload) {
      if (payload is Map<String, dynamic>) {
        handler(payload);
      } else if (payload is Map) {
        handler(Map<String, dynamic>.from(payload));
      }
    });
  }

  void onDestinationAlert(void Function(Map<String, dynamic> data) handler) {
    _destinationAlertHandler = handler;
    _bindDestinationAlertListener();
  }

  void _bindUserNotificationListener() {
    final handler = _userNotificationHandler;
    if (handler == null || _socket == null) return;
    _socket?.off('notification:new');
    _socket?.on('notification:new', (payload) {
      if (payload is Map<String, dynamic>) {
        handler(payload);
      } else if (payload is Map) {
        handler(Map<String, dynamic>.from(payload));
      }
    });
  }

  void onUserNotification(void Function(Map<String, dynamic> data) handler) {
    _userNotificationHandler = handler;
    _bindUserNotificationListener();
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
    _activeConductorScheduleId = null;
    _activeChatBookingId = null;
    _seatHandler = null;
    _boardingHandler = null;
    _chatHandler = null;
    _pendingSeatPreviews.clear();
    _connectionHandler?.call(false);
    _socket?.dispose();
    _socket = null;
  }
}
