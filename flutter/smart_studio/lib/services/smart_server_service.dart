import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/smart_task.dart';
import 'furniture_scanner_service.dart';
import 'studio_auth.dart';

class SmartServerService {
  SmartServerService({
    required StudioAccess session,
    required Future<String?> Function() accessToken,
  }) : _session = session,
       _accessToken = accessToken,
       _client = SupabaseClient(
         studioProject,
         session.key,
         accessToken: accessToken,
       ) {
    _updates = StreamController<List<SmartTask>>.broadcast(
      onListen: _start,
      onCancel: _stop,
    );
  }

  final StudioAccess _session;
  final Future<String?> Function() _accessToken;
  final SupabaseClient _client;
  SupabaseFurnitureScanner? _scanner;
  FurnitureScanner get furnitureScanner =>
      _scanner ??= SupabaseFurnitureScanner(
        client: _client,
        session: _session,
        accessToken: _accessToken,
        newId: _newId,
        deviceOs: _deviceOs,
      );
  late final StreamController<List<SmartTask>> _updates;
  final _pending = <String, String>{};
  final _random = Random.secure();
  RealtimeChannel? _channel;
  Timer? _poll, _debounce;
  Future<void>? _reading, _authorizing;
  String? _lastRealtimeToken;
  bool _dirty = false, _disposed = false, _listening = false;

  Stream<List<SmartTask>> watchTasks() => _updates.stream;

  String _newId() {
    final bytes = List.generate(16, (_) => _random.nextInt(256));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    final hex = bytes
        .map((value) => value.toRadixString(16).padLeft(2, '0'))
        .join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-'
        '${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  String get _deviceOs => kIsWeb
      ? 'web'
      : switch (defaultTargetPlatform) {
          TargetPlatform.android => 'android',
          TargetPlatform.iOS => 'ios',
          TargetPlatform.macOS => 'macos',
          TargetPlatform.windows => 'windows',
          TargetPlatform.linux => 'linux',
          _ => 'unknown',
        };

  Future<void> submitTask({
    required String taskType,
    required String prompt,
  }) async {
    final text = prompt.trim();
    if (!const {'room_render', 'decor_suggestion'}.contains(taskType) ||
        text.isEmpty ||
        text.runes.length > 2000) {
      throw ArgumentError('Invalid task');
    }
    if (_disposed) throw StateError('Studio closed');
    final key = '$taskType\u0000$text';
    if (!_pending.containsKey(key) && _pending.length >= 32) {
      _pending.remove(_pending.keys.first);
    }
    final requestId = _pending.putIfAbsent(key, _newId);
    await _client
        .rpc(
          'enqueue_smart_task',
          params: {
            'p_request_id': requestId,
            'p_device_os': _deviceOs,
            'p_task_type': taskType,
            'p_input_data': {'prompt': text},
          },
        )
        .timeout(const Duration(seconds: 18));
    _pending.remove(key);
    _scheduleRead();
  }

  Future<String?> resultUrl(SmartTask task) async {
    final path = task.outputUrl;
    if (_disposed ||
        path == null ||
        !path.startsWith('${_session.userId}/${task.id}/')) {
      return null;
    }
    return _client.storage
        .from('smart-task-results')
        .createSignedUrl(path, 120)
        .timeout(const Duration(seconds: 12));
  }

  void _start() {
    _listening = true;
    _scheduleRead();
    unawaited(_syncSubscription());
    _poll = Timer.periodic(const Duration(seconds: 20), (_) {
      _scheduleRead();
      unawaited(_syncSubscription());
    });
  }

  void _stop() {
    _listening = false;
    _poll?.cancel();
    _debounce?.cancel();
    final channel = _channel;
    _channel = null;
    _lastRealtimeToken = null;
    if (channel != null) {
      unawaited(
        _client
            .removeChannel(channel)
            .then<void>((_) {}, onError: (Object _) {}),
      );
    }
  }

  Future<void> _syncSubscription() async {
    if (_disposed || !_listening || _authorizing != null) return;
    final task = _ensureSubscription();
    _authorizing = task;
    try {
      await task;
    } catch (_) {
      // The periodic authenticated query remains available when the socket fails.
    } finally {
      if (identical(_authorizing, task)) _authorizing = null;
    }
  }

  Future<void> _ensureSubscription() async {
    final token = await _accessToken();
    if (_disposed || !_listening || token == null) return;
    if (_lastRealtimeToken != token) {
      await _client.realtime.setAuth(token);
      if (_disposed || !_listening) return;
      _lastRealtimeToken = token;
    }
    if (_channel != null) return;
    final channel = _client.channel('smart-studio-${_newId()}');
    _channel = channel;
    channel
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'smart_tasks',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'user_id',
            value: _session.userId,
          ),
          callback: (_) => _scheduleRead(),
        )
        .subscribe((status, _) {
          if (status == RealtimeSubscribeStatus.subscribed) _scheduleRead();
        });
  }

  void _scheduleRead() {
    if (_disposed || !_listening) return;
    _dirty = true;
    if (_reading != null || _debounce?.isActive == true) return;
    _debounce = Timer(const Duration(milliseconds: 120), () {
      unawaited(refresh());
    });
  }

  Future<void> refresh() async {
    unawaited(_scanner?.refresh());
    if (_disposed || !_listening) return;
    _dirty = true;
    if (_reading case final pending?) return pending;
    final read = _load();
    _reading = read;
    try {
      await read;
    } finally {
      if (identical(_reading, read)) _reading = null;
      if (_dirty) _scheduleRead();
    }
  }

  Future<void> _load() async {
    _dirty = false;
    try {
      final rows = await _client
          .from('smart_tasks')
          .select(
            'id,task_type,input_data,status,created_at,output_url,output_text,error_code',
          )
          .eq('workspace_id', _session.workspaceId)
          .eq('user_id', _session.userId)
          .order('created_at', ascending: false)
          .limit(50)
          .timeout(const Duration(seconds: 14));
      if (!_disposed && _listening) {
        _updates.add(rows.map(SmartTask.fromJson).toList(growable: false));
      }
    } catch (error, stack) {
      if (!_disposed && _listening) _updates.addError(error, stack);
    }
  }

  Future<void> dispose() async {
    if (_disposed) return;
    _disposed = true;
    _stop();
    await _scanner?.dispose();
    await _updates.close();
    await _client.dispose();
  }
}
