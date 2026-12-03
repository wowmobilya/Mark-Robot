import 'dart:async';

import 'package:cross_file/cross_file.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/furniture_scan.dart';
import 'studio_auth.dart';

const maxFurnitureCaptureBytes = 8 * 1024 * 1024;
const _scanFields =
    'id,status,created_at,updated_at,capture_path,model_path,error_code';

class FurnitureCaptureException implements Exception {
  const FurnitureCaptureException(this.message);
  final String message;
}

String? furnitureImageType(List<int> data) {
  if (data.length > maxFurnitureCaptureBytes) return null;
  bool startsAt(int offset, List<int> signature) {
    return data.length >= offset + signature.length &&
        signature.indexed.every((item) => data[offset + item.$1] == item.$2);
  }

  if (startsAt(0, [255, 216, 255])) return 'image/jpeg';
  if (startsAt(0, [137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (startsAt(0, [82, 73, 70, 70]) && startsAt(8, [87, 69, 66, 80])) {
    return 'image/webp';
  }
  return null;
}

abstract interface class FurnitureScanner {
  Stream<List<FurnitureScan>> watch();
  String newRequestId();
  Future<FurnitureScan> submit(XFile photo, String requestId);
  Future<Uri> previewUrl(FurnitureScan scan);
  Future<void> refresh();
}

class SupabaseFurnitureScanner implements FurnitureScanner {
  SupabaseFurnitureScanner({
    required this._client,
    required this._session,
    required this._accessToken,
    required this._newId,
    required this._deviceOs,
  }) {
    _updates = StreamController<List<FurnitureScan>>.broadcast(
      onListen: _start,
      onCancel: _stop,
    );
  }

  final SupabaseClient _client;
  final StudioAccess _session;
  final Future<String?> Function() _accessToken;
  final String Function() _newId;
  final String _deviceOs;
  late final StreamController<List<FurnitureScan>> _updates;
  RealtimeChannel? _channel;
  Timer? _poll, _coalesce;
  Future<void>? _reading, _authenticating;
  bool _closed = false, _listening = false, _refreshAgain = false;

  @override
  Stream<List<FurnitureScan>> watch() => _updates.stream;

  @override
  String newRequestId() => _newId();

  void _checkOpen() {
    if (_closed) throw StateError('Scanner closed');
  }

  Future<FurnitureScan> _action(
    String name,
    Map<String, dynamic> params,
  ) async {
    final raw = await _client
        .rpc(name, params: params)
        .timeout(const Duration(seconds: 18));
    _checkOpen();
    return FurnitureScan.fromJson(
      Map<String, dynamic>.from((raw is List ? raw.single : raw) as Map),
    );
  }

  @override
  Future<FurnitureScan> submit(XFile photo, String requestId) async {
    _checkOpen();
    final length = await photo.length();
    if (length == 0 || length > maxFurnitureCaptureBytes) {
      throw const FurnitureCaptureException(
        'اختر صورة حجمها ٨ ميغابايت أو أقل.',
      );
    }
    final bytes = await photo.readAsBytes();
    final type = furnitureImageType(bytes);
    if (type == null) {
      throw const FurnitureCaptureException('اختر صورة JPG أو PNG أو WebP.');
    }
    _checkOpen();
    final reserved = await _action('reserve_furniture_scan', {
      'p_request_id': requestId,
      'p_device_os': _deviceOs,
      'p_mime_type': type,
    });
    if (reserved.status != 'awaiting_upload') return reserved;
    final path = reserved.capturePath;
    if (path == null ||
        !path.startsWith('${_session.userId}/${reserved.id}/')) {
      throw StateError('Invalid capture path');
    }
    try {
      await _client.storage
          .from('raw-captures')
          .uploadBinary(
            path,
            bytes,
            fileOptions: FileOptions(contentType: type, upsert: false),
          )
          .timeout(const Duration(seconds: 45));
    } on StorageException catch (error) {
      // A retry of the same reservation may find its previous upload completed.
      if (error.statusCode != '409' && error.error != 'Duplicate') rethrow;
    }
    _checkOpen();
    final scan = await _action('submit_furniture_scan', {
      'p_scan_id': reserved.id,
    });
    _scheduleRefresh();
    return scan;
  }

  @override
  Future<Uri> previewUrl(FurnitureScan scan) async {
    _checkOpen();
    final path = scan.modelPath;
    if (scan.status != 'completed' ||
        path == null ||
        !path.startsWith('${_session.userId}/${scan.id}/') ||
        !path.endsWith('.glb')) {
      throw StateError('Model unavailable');
    }
    final signed = await _client.storage
        .from('furniture-models')
        .createSignedUrl(path, 120)
        .timeout(const Duration(seconds: 15));
    _checkOpen();
    final uri = Uri.parse(signed);
    if (uri.origin != Uri.parse(studioProject).origin) {
      throw StateError('Invalid model origin');
    }
    return uri;
  }

  void _start() {
    _listening = true;
    _checkConnection();
    _scheduleRefresh();
    _poll = Timer.periodic(const Duration(seconds: 18), (_) {
      _checkConnection();
      _scheduleRefresh();
    });
  }

  void _checkConnection() {
    if (_closed || !_listening || _authenticating != null) return;
    _authenticating = _connect()
        .then<void>((_) {}, onError: (Object _) {})
        .whenComplete(() => _authenticating = null);
  }

  Future<void> _connect() async {
    final token = await _accessToken();
    if (_closed || !_listening || token == null) return;
    await _client.realtime.setAuth(token);
    if (_closed || !_listening || _channel != null) return;
    _channel = _client
        .channel('furniture-scans-${_newId()}')
        .onPostgresChanges(
          event: PostgresChangeEvent.all,
          schema: 'public',
          table: 'furniture_products',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'user_id',
            value: _session.userId,
          ),
          callback: (_) => _scheduleRefresh(),
        )
        .subscribe((status, _) {
          if (status == RealtimeSubscribeStatus.subscribed) _scheduleRefresh();
        });
  }

  void _scheduleRefresh() {
    if (_closed || !_listening || _coalesce?.isActive == true) return;
    _coalesce = Timer(
      const Duration(milliseconds: 120),
      () => unawaited(refresh()),
    );
  }

  @override
  Future<void> refresh() async {
    if (_closed || !_listening) return;
    if (_reading case final read?) {
      _refreshAgain = true;
      return read;
    }
    final read = _load();
    _reading = read;
    try {
      await read;
    } finally {
      _reading = null;
      if (_refreshAgain) {
        _refreshAgain = false;
        _scheduleRefresh();
      }
    }
  }

  Future<void> _load() async {
    try {
      final rows = await _client
          .from('furniture_products')
          .select(_scanFields)
          .eq('user_id', _session.userId)
          .eq('workspace_id', _session.workspaceId)
          .order('created_at', ascending: false)
          .limit(24)
          .timeout(const Duration(seconds: 14));
      if (!_closed && _listening) {
        _updates.add(rows.map(FurnitureScan.fromJson).toList(growable: false));
      }
    } catch (error, stack) {
      if (!_closed && _listening) _updates.addError(error, stack);
    }
  }

  void _stop() {
    _listening = false;
    _poll?.cancel();
    _coalesce?.cancel();
    final channel = _channel;
    _channel = null;
    if (channel != null) {
      unawaited(
        _client
            .removeChannel(channel)
            .then<void>((_) {}, onError: (Object _) {}),
      );
    }
  }

  Future<void> dispose() async {
    if (_closed) return;
    _closed = true;
    _stop();
    await _updates.close();
  }
}
