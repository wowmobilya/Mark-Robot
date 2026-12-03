import 'package:flutter_test/flutter_test.dart';
import 'package:mark_device_tools/cad_tools.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  testWidgets(
    'CAD picker dispatches the real command key from an Arabic tile',
    (tester) async {
      String? action;
      await tester.pumpWidget(
        CadTools(
          title: 'أدوات الرسم',
          closeLabel: 'إغلاق',
          rtl: true,
          commands: const {'ruler': 'قياس بين نقطتين'},
          invoke: (key) => action = key,
        ),
      );
      await tester.pumpAndSettle();
      expect(
        Directionality.of(tester.element(find.text('قياس بين نقطتين'))),
        TextDirection.rtl,
      );
      await tester.tap(find.text('قياس بين نقطتين'));
      expect(action, 'ruler');
    },
  );
}
