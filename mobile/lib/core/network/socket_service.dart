import 'package:socket_io_client/socket_io_client.dart' as io;
import '../config/env_config.dart';

class SocketService {
  io.Socket? _socket;

  void connect({String? accessToken}) {
    disconnect();
    _socket = io.io(
      EnvConfig.socketUrl,
      io.OptionBuilder()
          .setTransports(['websocket'])
          .disableAutoConnect()
          .setAuth(accessToken != null ? {'token': accessToken} : {})
          .build(),
    );
    _socket?.connect();
  }

  void joinSchedule(String scheduleId) {
    _socket?.emit('schedule:join', scheduleId);
  }

  void leaveSchedule(String scheduleId) {
    _socket?.emit('schedule:leave', scheduleId);
  }

  void onSeatUpdates(void Function(String event, Map<String, dynamic> data) handler) {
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

  void disconnect() {
    _socket?.dispose();
    _socket = null;
  }
}
