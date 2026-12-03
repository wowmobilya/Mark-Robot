import 'package:flutter_test/flutter_test.dart';
import 'package:mark_device_tools/cad_tools.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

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
  testWidgets(
    'search filters localized commands, Escape restores the tools and then closes',
    (tester) async {
      final invoked = <String>[];
      await tester.pumpWidget(
        CadTools(
          title: 'أدوات الرسم',
          closeLabel: 'إغلاق',
          rtl: true,
          language: 'ar',
          commands: const {'ruler': 'قياس', 'circle': 'دائرة'},
          invoke: invoked.add,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('بحث عن أداة'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'دائر');
      await tester.pumpAndSettle();
      expect(find.text('قياس'), findsNothing);
      expect(find.text('دائرة'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'غير مطابق');
      await tester.pumpAndSettle();
      expect(find.text('لم نعثر على أداة مطابقة'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.text('قياس'), findsOneWidget);
      expect(invoked, isEmpty);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(invoked, ['close']);
    },
  );
}
