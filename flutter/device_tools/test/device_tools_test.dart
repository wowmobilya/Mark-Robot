import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mark_device_tools/screen.dart';

void main() {
  testWidgets('Arabic tools are RTL and operate on the selected file', (tester) async {
    final requests = <String>[];
    await tester.pumpWidget(DeviceTools(
      language: 'ar',
      dispatch: (operation) async {
        requests.add(operation);
        return operation == 'choose' ? 'ZIKON.step' : '';
      },
    ));
    await tester.pumpAndSettle();
    expect(Directionality.of(tester.element(find.text('اختر ملفاً'))), TextDirection.rtl);
    final open = find.ancestor(of: find.text('فتح'), matching: find.byWidgetPredicate((widget) => widget is OutlinedButton));
    expect(tester.widget<OutlinedButton>(open).onPressed,isNull);
    await tester.tap(find.text('اختر ملفاً'));
    await tester.pumpAndSettle();
    expect(find.text('ZIKON.step'), findsOneWidget);
    await tester.tap(find.text('مشاركة'));
    await tester.pumpAndSettle();
    expect(requests, ['choose','share']);
  });

  testWidgets('map becomes available only after a location result', (tester) async {
    await tester.pumpWidget(DeviceTools(language: 'en', dispatch: (_) async => '40.08,29.51 ± 12 m'));
    await tester.pumpAndSettle();
    expect(find.text('Open in Maps'), findsNothing);
    await tester.tap(find.text('Find my location'));
    await tester.pumpAndSettle();
    expect(find.text('40.08,29.51 ± 12 m'), findsOneWidget);
    expect(find.text('Open in Maps'), findsOneWidget);
  });
}
