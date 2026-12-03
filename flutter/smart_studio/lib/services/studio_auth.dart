import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const studioProject = 'https://sldthbnigivpsqixccah.supabase.co';
const studioKey = String.fromEnvironment('MARK_SUPABASE_PUBLISHABLE_KEY');

class StudioAccess {
  const StudioAccess({
    required this.key,
    required this.token,
    required this.userId,
    required this.workspaceId,
    this.refresh,
    this.expiresAt,
  });

  final String key;
  final String token;
  final String userId;
  final String workspaceId;
  final String? refresh;
  final int? expiresAt;

  String get scope => '$workspaceId/$userId';
}

class StudioAuthException implements Exception {
  const StudioAuthException(this.status);
  final int status;
  bool get isUnauthorized => status == 401 || status == 403;
}

class StudioAuth {
  StudioAuth(this.key);

  final String key;
  final http.Client _http = http.Client();
  StudioAccess? _access;
  Future<String?>? _renewing;
  var _generation = 0;

  Future<String> _installationProof() async {
    final preferences = await SharedPreferences.getInstance();
    const field = 'mark_studio_installation';
    final saved = preferences.getString(field);
    if (saved != null && RegExp(r'^[a-f0-9]{64}$').hasMatch(saved)) {
      return saved;
    }
    final random = Random.secure();
    final proof = List.generate(
      32,
      (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0'),
    ).join();
    await preferences.setString(field, proof);
    return proof;
  }

  Future<Map<String, dynamic>> _call(
    Map<String, dynamic> payload, {
    String? bearer,
  }) async {
    final response = await _http
        .post(
          Uri.parse('$studioProject/functions/v1/wow-cloud'),
          headers: {
            'apikey': key,
            'Content-Type': 'application/json',
            if (bearer != null) 'Authorization': 'Bearer $bearer',
          },
          body: jsonEncode(payload),
        )
        .timeout(const Duration(seconds: 18));
    if (response.statusCode >= 400) {
      throw StudioAuthException(response.statusCode);
    }
    final result = jsonDecode(response.body) as Map<String, dynamic>;
    if (result['ok'] != true) throw const StudioAuthException(422);
    return result;
  }

  StudioAccess _decode(Map<String, dynamic> body) {
    final session = body['session'] as Map<String, dynamic>;
    final identity = body['identity'] as Map<String, dynamic>;
    final account = identity['currentAccount'] as Map<String, dynamic>;
    return StudioAccess(
      key: key,
      token: session['access_token'] as String,
      refresh: session['refresh_token'] as String,
      expiresAt: (session['expires_at'] as num).toInt(),
      userId: account['id'] as String,
      workspaceId: body['workspaceId'] as String,
    );
  }

  Future<StudioAccess> signIn({
    required String username,
    required String password,
    String? workspaceId,
  }) async {
    final generation = ++_generation;
    final proof = await _installationProof();
    final access = _decode(
      await _call({
        'action': 'auth.signIn',
        'username': username,
        'password': password,
        'installationProof': proof,
        if (workspaceId != null && workspaceId.isNotEmpty)
          'workspaceId': workspaceId,
      }),
    );
    if (_generation != generation) throw const StudioAuthException(401);
    _access = access;
    return access;
  }

  Future<String?> token() async {
    final access = _access;
    if (access == null) return null;
    if (access.expiresAt! >
        DateTime.now().millisecondsSinceEpoch ~/ 1000 + 45) {
      return access.token;
    }
    if (_renewing case final renewing?) return renewing;
    final generation = _generation;
    final renewal = _renew(access, generation);
    _renewing = renewal;
    try {
      return await renewal;
    } finally {
      if (identical(_renewing, renewal)) _renewing = null;
    }
  }

  Future<String?> _renew(StudioAccess access, int generation) async {
    final next = _decode(
      await _call({
        'action': 'auth.refresh',
        'refreshToken': access.refresh,
        'installationProof': await _installationProof(),
      }),
    );
    if (generation != _generation || access.scope != next.scope) return null;
    _access = next;
    return next.token;
  }

  Future<void> signOut() async {
    final token = _access?.token;
    _generation++;
    _access = null;
    if (token != null) {
      await _call({'action': 'auth.signOut'}, bearer: token);
    }
  }

  void dispose() {
    _generation++;
    _access = null;
    _http.close();
  }
}
