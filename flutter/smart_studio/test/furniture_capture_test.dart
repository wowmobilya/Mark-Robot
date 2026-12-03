import 'dart:async';
import 'dart:typed_data';

import 'package:camera_platform_interface/camera_platform_interface.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mark_smart_studio/screens/furniture_capture.dart';
import 'package:material_ui/material_ui.dart';

class _Camera extends CameraPlatform {
  _Camera({this.startup});

  final Completer<void>? startup;
  final sound = <bool>[];
  final used = <CameraLensDirection>[];
  final released = <int>[];

  @override
  Future<List<CameraDescription>> availableCameras() async => const [
    CameraDescription(
      name: 'front',
      lensDirection: CameraLensDirection.front,
      sensorOrientation: 90,
    ),
    CameraDescription(
      name: 'back',
      lensDirection: CameraLensDirection.back,
      sensorOrientation: 90,
    ),
  ];

  @override
  Future<int> createCameraWithSettings(
    CameraDescription description,
    MediaSettings settings,
  ) async {
    sound.add(settings.enableAudio);
    used.add(description.lensDirection);
    return used.length;
  }

  @override
  Future<void> initializeCamera(
    int id, {
    ImageFormatGroup imageFormatGroup = ImageFormatGroup.unknown,
  }) async {
    await startup?.future;
  }

  @override
  Stream<CameraInitializedEvent> onCameraInitialized(int id) => Stream.value(
    CameraInitializedEvent(
      id,
      1280,
      720,
      ExposureMode.auto,
      false,
      FocusMode.auto,
      false,
    ),
  );

  @override
  Stream<CameraErrorEvent> onCameraError(int id) =>
      StreamController<CameraErrorEvent>.broadcast().stream;

  @override
  Stream<DeviceOrientationChangedEvent> onDeviceOrientationChanged() =>
      const Stream.empty();

  @override
  Widget buildPreview(int id) => const ColoredBox(color: Colors.blue);

  @override
  Future<XFile> takePicture(int id) async =>
      XFile.fromData(Uint8List.fromList([255, 216, 255]), path: 'chair.jpg');

  @override
  Future<void> dispose(int id) async => released.add(id);
}

Widget _app(ValueNotifier<bool> enabled, List<XFile> selected) => MaterialApp(
  home: Scaffold(
    body: ValueListenableBuilder<bool>(
      valueListenable: enabled,
      builder: (_, active, _) =>
          FurnitureCapture(enabled: active, onPicked: selected.add),
    ),
  ),
);

void main() {
  testWidgets(
    'camera only starts on tap, releases on background and captures without audio',
    (tester) async {
      final previous = CameraPlatform.instance;
      final camera = _Camera();
      CameraPlatform.instance = camera;
      addTearDown(() => CameraPlatform.instance = previous);
      final enabled = ValueNotifier(true);
      final selected = <XFile>[];
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpWidget(_app(enabled, selected));
      expect(camera.used, isEmpty);

      await tester.tap(find.text('التقط صورة'));
      await tester.pumpAndSettle();
      expect(camera.used, [CameraLensDirection.back]);
      expect(camera.sound, [false]);

      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      await tester.pumpAndSettle();
      expect(camera.released, [1]);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(camera.used, [CameraLensDirection.back, CameraLensDirection.back]);

      await tester.tap(find.text('التقط الصورة'));
      await tester.pumpAndSettle();
      expect(selected.single.name, 'chair.jpg');
      expect(camera.released, [1, 2]);
      await tester.pumpWidget(const SizedBox());
      enabled.dispose();
    },
  );

  testWidgets(
    'access revocation closes capture and releases a camera that initializes late',
    (tester) async {
      final previous = CameraPlatform.instance;
      final startup = Completer<void>();
      final camera = _Camera(startup: startup);
      CameraPlatform.instance = camera;
      addTearDown(() => CameraPlatform.instance = previous);
      final enabled = ValueNotifier(true);
      final selected = <XFile>[];
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpWidget(_app(enabled, selected));

      await tester.tap(find.text('التقط صورة'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 250));
      expect(camera.used, [CameraLensDirection.back]);
      enabled.value = false;
      await tester.pumpAndSettle();
      expect(find.text('تصوير الأثاث'), findsNothing);

      startup.complete();
      await tester.pumpAndSettle();
      expect(camera.released, [1]);
      expect(selected, isEmpty);
      await tester.pumpWidget(const SizedBox());
      enabled.dispose();
    },
  );
}
