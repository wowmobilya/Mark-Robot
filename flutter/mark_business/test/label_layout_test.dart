import 'dart:io';

import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    // Use the actual packaged fonts instead of measuring test square glyphs.
    for (final family in ['Alexandria', 'Manrope']) {
      final font = FontLoader('packages/mark_business/$family');
      font.addFont(
        File('assets/${family.toLowerCase()}.ttf')
            .readAsBytes()
            .then((data) => ByteData.sublistView(data)),
      );
      await font.load();
    }
  });

  for (final app in MarkApp.values) {
    testWidgets('$app exit labels stay whole at phone and tablet sizes', (
      tester,
    ) async {
      addTearDown(() => tester.binding.setSurfaceSize(null));
      for (final size in [
        const Size(280, 560),
        const Size(320, 480),
        const Size(820, 460),
      ]) {
        await tester.binding.setSurfaceSize(size);
        for (final language in ['ar', 'en', 'fr', 'tr', 'ru']) {
          final look = BusinessLook(app, language, reduced: true);
          await tester.pumpWidget(
            MaterialApp(
              home: MediaQuery(
                data: MediaQueryData(
                  size: size,
                  textScaler: TextScaler.linear(2),
                ),
                child: BusinessExit(look),
              ),
            ),
          );
          await tester.pumpAndSettle();
          for (final label in [look.exit, look.stay]) {
            final paragraph = tester.renderObject<RenderParagraph>(
              find.text(label),
            );
            final lines = paragraph
                .getBoxesForSelection(
                  TextSelection(baseOffset: 0, extentOffset: label.length),
                )
                .map((box) => box.top)
                .toSet();
            expect(lines.length, 1, reason: '$label $size');
            expect(
              tester.getSize(find.widgetWithText(FilledButton, label)).height,
              greaterThanOrEqualTo(48),
            );
          }
          expect(tester.takeException(), isNull);
        }
      }
    });
    testWidgets(
      '$app history heading remains complete under Arabic text scaling',
      (tester) async {
        addTearDown(() => tester.binding.setSurfaceSize(null));
        const size = Size(280, 350);
        await tester.binding.setSurfaceSize(size);
        final look = BusinessLook(app, 'ar', reduced: true);
        await tester.pumpWidget(
          MaterialApp(
            home: MediaQuery(
              data: MediaQueryData(
                size: size,
                textScaler: TextScaler.linear(2.4),
              ),
              child: BusinessHistorySheet(
                look: look,
                rows: List.generate(
                  83,
                  (i) => {
                    'eventId': 'id-$i',
                    'title': 'مراجعة',
                    'body': 'إشعار',
                  },
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final heading = tester.renderObject<RenderParagraph>(
          find.text('الإشعارات الفائتة (83)'),
        );
        expect(heading.didExceedMaxLines, isFalse);
        expect(find.byTooltip('إغلاق'), findsOneWidget);
        expect(tester.getSize(find.byType(ListView)).height, greaterThan(48));
        expect(tester.takeException(), isNull);
      },
    );
  }
}
