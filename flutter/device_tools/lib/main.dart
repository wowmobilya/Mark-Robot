import 'dart:js_interop';

import 'package:material_ui/material_ui.dart';
import 'screen.dart';

@JS('markDeviceAction')
external JSPromise<JSString> _dispatch(JSString action);

@JS('markDeviceReady')
external void _ready();

@JS('markLanguage')
external JSString get _language;

void main() {
  runApp(DeviceTools(
    language: _language.toDart,
    dispatch: (action) async => (await _dispatch(action.toJS).toDart).toDart,
  ));
  WidgetsBinding.instance.addPostFrameCallback((_) => _ready());
}
