import 'dart:js_interop';
import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import 'screen.dart';
import 'cad_tools.dart';

@JS('markDeviceAction')
external JSPromise<JSString> _dispatch(JSString action);

@JS('markDeviceReady')
external void _ready();

@JS('markLanguage')
external JSString get _language;

@JS('markCadTools')
external JSString? get _cadTools;

void main() {
  final cad = _cadTools;
  if (cad != null) {
    final menu = jsonDecode(cad.toDart) as Map<String, dynamic>;
    runApp(
      CadTools(
        title: menu['title'] as String,
        closeLabel: menu['close'] as String,
        rtl: _language.toDart.startsWith('ar'),
        language: _language.toDart,
        commands: Map<String, String>.from(menu['commands'] as Map),
        invoke: (key) {
          _dispatch(key.toJS);
        },
      ),
    );
  } else {
    runApp(
      DeviceTools(
        language: _language.toDart,
        dispatch: (action) async =>
            (await _dispatch(action.toJS).toDart).toDart,
      ),
    );
  }
  WidgetsBinding.instance.addPostFrameCallback((_) => _ready());
}
