import 'dart:async';
import 'dart:js_interop';

import 'package:flutter/widgets.dart';
import 'package:web/web.dart' as web;

Future<void>? _loading;

Future<void> loadWebViewer() => _loading ??= _load();

Widget buildWebViewer(
  Color background, {
  required String source,
  required String label,
  String? iosSource,
}) => HtmlElementView.fromTagName(
  tagName: 'model-viewer',
  onElementCreated: (Object element) {
    final viewer = element as web.HTMLElement;
    viewer.style
      ..display = 'block'
      ..width = '100%'
      ..height = '100%'
      ..backgroundColor =
          '#${background.toARGB32().toRadixString(16).padLeft(8, '0').substring(2)}';
    final attributes = {
      'src': source,
      'ios-src': ?iosSource,
      'alt': label,
      'ar': '',
      'ar-modes': 'scene-viewer webxr quick-look',
      'camera-controls': '',
      'touch-action': 'pan-y',
      'environment-image': 'neutral',
      'shadow-intensity': '1.5',
      'exposure': '1.1',
      'loading': 'eager',
    };
    attributes.forEach((name, value) => viewer.setAttribute(name, value));
  },
);

Future<void> _load() async {
  final loaded = Completer<void>();
  final script = web.HTMLScriptElement()
    ..type = 'module'
    ..src = 'assets/packages/model_viewer_plus/assets/model-viewer.min.js';
  script.addEventListener(
    'load',
    ((web.Event event) {
      if (!loaded.isCompleted) loaded.complete();
    }).toJS,
  );
  script.addEventListener(
    'error',
    ((web.Event event) {
      if (!loaded.isCompleted) {
        loaded.completeError(StateError('3D viewer failed'));
      }
    }).toJS,
  );
  web.document.head!.append(script);
  try {
    await loaded.future.timeout(const Duration(seconds: 15));
  } catch (_) {
    script.remove();
    _loading = null;
    rethrow;
  }
}
