import 'dart:async';
import 'dart:typed_data';

import 'package:cross_file/cross_file.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mark_smart_studio/models/furniture_scan.dart';
import 'package:mark_smart_studio/screens/furniture_capture.dart';
import 'package:mark_smart_studio/screens/furniture_scanner_screen.dart';
import 'package:mark_smart_studio/services/furniture_scanner_service.dart';
import 'package:material_ui/material_ui.dart';

class _Scanner implements FurnitureScanner {
  final events = StreamController<List<FurnitureScan>>.broadcast();
  final completion = Completer<FurnitureScan>();
  int signed = 0;
  String? submitted;

  @override
  Stream<List<FurnitureScan>> watch() => events.stream;
  @override
  String newRequestId() => 'request-one';
  @override
  Future<FurnitureScan> submit(XFile photo, String requestId) {
    submitted = requestId;
    return completion.future;
  }

  @override
  Future<Uri> previewUrl(FurnitureScan scan) async {
    signed++;
    return Uri.parse('https://example.invalid/model.glb');
  }

  @override
  Future<void> refresh() async {}
}

void main() {
  test('photo format is determined by bytes, not filename or MIME label', () {
    expect(furnitureImageType([255, 216, 255, 5]), 'image/jpeg');
    expect(furnitureImageType([137, 80, 78, 71, 13, 10, 26, 10]), 'image/png');
    expect(furnitureImageType('RIFF0000WEBP'.codeUnits), 'image/webp');
    expect(furnitureImageType('<svg></svg>'.codeUnits), isNull);
    expect(furnitureImageType(Uint8List(maxFurnitureCaptureBytes + 1)), isNull);
  });

  testWidgets(
    'captures in the background and automatically opens a completed model once',
    (tester) async {
      final scanner = _Scanner();
      addTearDown(scanner.events.close);
      final createdAt = DateTime(2026, 12, 3);
      var opened = 0;
      FurnitureScan scan(String status) =>
          FurnitureScan(id: 'test-id', status: status, createdAt: createdAt);
      await tester.pumpWidget(
        MaterialApp(
          home: FurnitureScannerScreen(
            scanner: scanner,
            onPreview: (_, _) async {
              opened++;
            },
          ),
        ),
      );
      scanner.events.add([]);
      await tester.pumpAndSettle();
      tester
          .widget<FurnitureCapture>(find.byType(FurnitureCapture))
          .onPicked(
            XFile.fromData(
              Uint8List.fromList([255, 216, 255]),
              name: 'furniture.jpg',
            ),
          );
      await tester.pump();
      expect(scanner.submitted, 'request-one');
      expect(
        tester.widget<FurnitureCapture>(find.byType(FurnitureCapture)).enabled,
        false,
      );
      scanner.completion.complete(scan('queued'));
      await tester.pumpAndSettle();
      expect(find.text('بانتظار التحويل'), findsOneWidget);
      scanner.events.add([scan('processing')]);
      await tester.pumpAndSettle();
      expect(find.text('جارٍ بناء المجسم'), findsOneWidget);
      scanner.events.add([scan('completed')]);
      await tester.pumpAndSettle();
      scanner.events.add([scan('completed')]);
      await tester.pumpAndSettle();
      expect(scanner.signed, 1);
      expect(opened, 1);
      expect(find.text('المجسم جاهز'), findsOneWidget);
    },
  );
}
