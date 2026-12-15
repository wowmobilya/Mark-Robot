import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';
import 'package:material_ui/material_ui.dart';

Future<void> openHistory(
  WidgetTester tester,
  BusinessLook look, {
  int count = 83,
  Size size = const Size(320, 540),
  double scale = 1,
}) async {
  await tester.binding.setSurfaceSize(size);
  addTearDown(() => tester.binding.setSurfaceSize(null));
  final arabic = look.language == 'ar';
  final rows = List.generate(
    count,
    (i) => <String, dynamic>{
      'eventId': 'id-$i',
      'title': arabic ? 'إشعار رقم ${i + 1}' : 'Notice ${i + 1}',
      'body': arabic ? 'تم تحديث الطلب' : 'Updated order',
      'expiresAtMs': 1900000000000,
    },
  );
  if (count == 1) {
    rows.single['body'] = 'Long notification\n${'X' * 250}\nEnd of notice';
  }
  await tester.pumpWidget(
    MaterialApp(
      home: Builder(
        builder: (context) => TextButton(
          onPressed: () => showGeneralDialog<void>(
            context: context,
            transitionDuration: Duration.zero,
            pageBuilder: (context, _, _) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaler: TextScaler.linear(scale),
                disableAnimations: true,
              ),
              child: BusinessHistorySheet(look: look, rows: rows),
            ),
          ),
          child: const Text('open'),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
}

void main() {
  const close = ValueKey('history-close');
  testWidgets(
    'Arabic phone scrolls from the first to the 83rd notice in order',
    (tester) async {
      const look = BusinessLook(MarkApp.accounting, 'ar', reduced: true);
      await openHistory(tester, look);
      final heading = find.text('الإشعارات الفائتة (83)');
      final first = find.byKey(const ValueKey('history-id-0'));
      final last = find.byKey(const ValueKey('history-id-82'));
      expect(heading, findsOneWidget);
      expect(Directionality.of(tester.element(first)), TextDirection.rtl);
      expect(
        tester.getCenter(find.byKey(close)).dx,
        lessThan(tester.getCenter(heading).dx),
      );
      expect(
        tester.getSize(find.byKey(close)).shortestSide,
        greaterThanOrEqualTo(48),
      );
      expect(tester.getSemantics(first).label, 'إشعار رقم 1\nتم تحديث الطلب');
      expect(
        tester.getTopLeft(first).dy,
        lessThan(
          tester.getTopLeft(find.byKey(const ValueKey('history-id-1'))).dy,
        ),
      );
      expect(last, findsNothing);
      await tester.scrollUntilVisible(last, 300, maxScrolls: 100);
      await tester.pumpAndSettle();
      expect(find.text('إشعار رقم 83'), findsOneWidget);
      expect(tester.getSemantics(last).label, 'إشعار رقم 83\nتم تحديث الطلب');
      expect(heading, findsOneWidget);
      await tester.tap(find.byTooltip('إغلاق'));
      await tester.pumpAndSettle();
      expect(find.byType(BusinessHistorySheet), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'English dark sheet keeps long messages readable at large text size',
    (tester) async {
      const look = BusinessLook(MarkApp.showroom, 'en', dark: true);
      await openHistory(
        tester,
        look,
        size: const Size(320, 280),
        scale: 2,
        count: 1,
      );
      expect(find.text('1 missed notification'), findsOneWidget);
      final title = find.text('Notice 1');
      expect(Directionality.of(tester.element(title)), TextDirection.ltr);
      expect(tester.widget<Text>(title).style?.color, look.ink);
      final message = tester.widget<Text>(find.textContaining('End of notice'));
      expect(message.style?.color, look.muted);
      expect(message.maxLines, isNull);
      await tester.drag(find.byType(ListView), const Offset(0, -400));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Close'));
      await tester.pumpAndSettle();
      expect(find.byType(BusinessHistorySheet), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  for (final entry in const {
    'en': ['83 missed notifications', 'Close'],
    'tr': ['Kaçırılan bildirimler (83)', 'Kapat'],
    'fr': ['83 notifications manquées', 'Fermer'],
    'ru': ['Пропущенные уведомления (83)', 'Закрыть'],
  }.entries) {
    testWidgets('${entry.key} compact landscape header shows count and close', (
      tester,
    ) async {
      await openHistory(
        tester,
        BusinessLook(MarkApp.showroom, entry.key),
        size: const Size(568, 280),
      );
      expect(find.text(entry.value.first), findsOneWidget);
      await tester.tap(find.byTooltip(entry.value.last));
      await tester.pumpAndSettle();
      expect(find.byType(BusinessHistorySheet), findsNothing);
      expect(tester.takeException(), isNull);
    });
  }
}
