import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/network/socket_service.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../authentication/authentication.dart';
import '../../../conductor/models/conductor_models.dart';
import '../../../conductor/repository/conductor_repository.dart';

class TripChatScreen extends ConsumerStatefulWidget {
  const TripChatScreen({
    super.key,
    required this.bookingId,
    this.pnr,
    this.peerName,
  });

  final String bookingId;
  final String? pnr;
  final String? peerName;

  @override
  ConsumerState<TripChatScreen> createState() => _TripChatScreenState();
}

class _TripChatScreenState extends ConsumerState<TripChatScreen> {
  final _msgCtrl = TextEditingController();
  final _scrollCtrl = ScrollController();
  List<TripChatMessageItem> _messages = const [];
  Map<String, dynamic> _meta = const {};
  bool _loading = true;
  bool _sending = false;

  @override
  void initState() {
    super.initState();
    _loadChat();
  }

  Future<void> _loadChat() async {
    setState(() => _loading = true);
    try {
      final res = await sl<ConductorRepository>().fetchBookingChat(widget.bookingId);
      if (!mounted) return;
      setState(() {
        _meta = res.bookingMeta;
        _messages = res.messages;
        _loading = false;
      });
      _scrollToBottom();

      final token = await sl<SecureStorageService>().getAccessToken();
      final socket = sl<SocketService>();
      socket.ensureConnected(accessToken: token);
      socket.onChatMessage((payload) {
        if (!mounted || payload['bookingId'] != widget.bookingId) return;
        final incoming = TripChatMessageItem.fromJson(payload);
        if (_messages.any((m) => m.id == incoming.id)) return;
        setState(() => _messages = [..._messages, incoming]);
        _scrollToBottom();
      });
      socket.joinTripChat(widget.bookingId);
    } catch (e) {
      if (mounted) {
        setState(() => _loading = false);
        ShowSnackBar.error(e.toString());
      }
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutCubic,
        );
      }
    });
  }

  Future<void> _send() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      final sent = await sl<ConductorRepository>().sendBookingChatMessage(
        widget.bookingId,
        text,
      );
      _msgCtrl.clear();
      if (!mounted) return;
      if (!_messages.any((m) => m.id == sent.id)) {
        setState(() => _messages = [..._messages, sent]);
      }
      _scrollToBottom();
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  void dispose() {
    sl<SocketService>().leaveTripChat(widget.bookingId);
    _msgCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final myId = ref.watch(authProvider).user?.id ?? '';
    final myRole = (ref.watch(authProvider).user?.role ?? 'CUSTOMER').toUpperCase();
    final scheme = Theme.of(context).colorScheme;
    final pnr = widget.pnr ?? _meta['pnr']?.toString() ?? '';
    final titlePeer = widget.peerName ??
        (myRole == 'CONDUCTOR'
            ? _meta['passengerName']?.toString()
            : _meta['conductorName']?.toString()) ??
        'Trip Chat';
    final routeLabel = _meta['routeLabel']?.toString() ?? '';

    return CommonScaffold(
      appBar: CommonAppBar(
        title: titlePeer,
        subtitle: [
          if (pnr.isNotEmpty) 'PNR $pnr',
          if (routeLabel.isNotEmpty) routeLabel,
        ].join(' • '),
      ),
      body: Column(
        children: [
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _messages.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Text(
                            'No messages yet. Start coordinating boarding or pickup details.',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: scheme.onSurfaceVariant),
                          ),
                        ),
                      )
                    : ListView.builder(
                        controller: _scrollCtrl,
                        padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
                        itemCount: _messages.length,
                        itemBuilder: (context, idx) {
                          final m = _messages[idx];
                          final isMine = m.senderUserId == myId;
                          return Align(
                            alignment:
                                isMine ? Alignment.centerRight : Alignment.centerLeft,
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              constraints: BoxConstraints(
                                maxWidth: MediaQuery.sizeOf(context).width * 0.76,
                              ),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: isMine ? AppColors.accentRed : scheme.surface,
                                borderRadius: BorderRadius.circular(18),
                                border: isMine
                                    ? null
                                    : Border.all(color: scheme.outline),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  if (!isMine)
                                    Padding(
                                      padding: const EdgeInsets.only(bottom: 3),
                                      child: Text(
                                        '${m.senderName} (${m.senderRole})',
                                        style: TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w700,
                                          color: scheme.onSurfaceVariant,
                                        ),
                                      ),
                                    ),
                                  Text(
                                    m.message,
                                    style: TextStyle(
                                      color: isMine ? Colors.white : scheme.onSurface,
                                      fontSize: 14,
                                      height: 1.35,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    m.createdAt.formattedTime,
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: isMine
                                          ? Colors.white.withValues(alpha: 0.78)
                                          : scheme.onSurfaceVariant,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
          ),
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
              decoration: BoxDecoration(
                color: scheme.surface,
                border: Border(top: BorderSide(color: scheme.outline)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _msgCtrl,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      decoration: InputDecoration(
                        hintText: 'Write a message...',
                        filled: true,
                        fillColor: scheme.surfaceContainerLowest,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 12,
                        ),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: BorderSide(color: scheme.outline),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: BorderSide(color: scheme.outline),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  CircleAvatar(
                    radius: 22,
                    backgroundColor: AppColors.accentRed,
                    child: IconButton(
                      onPressed: _sending ? null : _send,
                      icon: _sending
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : const Icon(Icons.send_rounded, color: Colors.white, size: 19),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
