import 'dart:async';
import 'dart:convert';
import 'dart:js_interop';
import 'dart:math';

import 'package:web/web.dart' as web;

import 'studio_auth.dart';

bool get isHostedStudio => web.window.parent != web.window;

Future<StudioAccess?> requestHostedAccess() async {
  if (!isHostedStudio) return null;
  final parent = web.window.parent!;
  final origin = web.window.location.origin;
  final request = Random.secure().nextInt(1 << 30).toRadixString(16);
  final response = Completer<StudioAccess?>();
  late final JSFunction listener;
  listener = ((web.MessageEvent event) {
    if (response.isCompleted ||
        event.origin != origin ||
        event.source != parent) {
      return;
    }
    try {
      final data =
          jsonDecode((event.data as JSString).toDart) as Map<String, dynamic>;
      if (data['type'] != 'mark.smart.session' || data['request'] != request) {
        return;
      }
      response.complete(
        data['token'] == null
            ? null
            : StudioAccess(
                key: data['key'] as String,
                token: data['token'] as String,
                userId: data['userId'] as String,
                workspaceId: data['workspaceId'] as String,
              ),
      );
    } catch (_) {
      // Ignore unrelated messages from the host.
    }
  }).toJS;
  web.window.addEventListener('message', listener);
  try {
    parent.postMessage(
      jsonEncode({'type': 'mark.smart.session.request', 'request': request})
          .toJS,
      origin.toJS,
    );
    return await response.future.timeout(const Duration(seconds: 14));
  } finally {
    web.window.removeEventListener('message', listener);
  }
}
