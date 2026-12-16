import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  for (final app in MarkApp.values) {
    testWidgets('${app.name} shows one centered static logo with no spinner', (
      tester,
    ) async {
      addTearDown(() => tester.binding.setSurfaceSize(null));
      for (final size in [
        const Size(320, 640),
        const Size(740, 360),
        const Size(820, 1180),
        const Size(1440, 900),
      ]) {
        final dark = size.width > 500;
        await tester.binding.setSurfaceSize(size);
        final look = BusinessLook(app, 'ar', dark: dark, reduced: dark);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: BusinessStartup(
                look,
                failed: false,
                slow: false,
                crashed: false,
                retry: () {},
                open: () {},
              ),
            ),
          ),
        );
        await tester.pump(const Duration(milliseconds: 200));
        final startup = find.byType(BusinessStartup);
        final logo = find.descendant(of: startup, matching: find.byType(Image));
        final asset = tester.widget<Image>(logo).image as AssetImage;
        expect(asset.keyName, 'packages/mark_business/assets/${app.name}.png');
        expect(
          tester.widget<Text>(find.text(look.name)).style!.color,
          look.ink,
        );
        expect(
          tester.getSize(logo),
          Size.square((size.shortestSide * .56).clamp(0.0, 244.0).toDouble()),
        );
        expect(find.text(look.name), findsOneWidget);
        expect(find.text(look.retry), findsNothing);
        expect(
          find.descendant(of: startup, matching: find.byType(CustomPaint)),
          findsNothing,
        );
        expect(tester.getCenter(logo).dx, tester.getCenter(startup).dx);
        expect(
          (tester.getCenter(logo).dy - tester.getCenter(startup).dy).abs(),
          lessThan(35),
        );
        expect(tester.binding.transientCallbackCount, 0);
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets(
      '${app.name} handles Arabic back, wink and explicit decisions',
      (tester) async {
        for (final size in [
          const Size(390, 845),
          const Size(568, 300),
          const Size(900, 680),
        ]) {
          await tester.binding.setSurfaceSize(size);
          addTearDown(() => tester.binding.setSurfaceSize(null));
          final look = BusinessLook(
            app,
            'ar',
            dark: size.width > 500,
            reduced: size.width > 600,
          );
          bool? action;
          await tester.pumpWidget(
            MaterialApp(
              home: Builder(
                builder: (c) => TextButton(
                  onPressed: () async {
                    action = await showDialog<bool>(
                      context: c,
                      builder: (_) => BusinessExit(look),
                    );
                  },
                  child: const Text('open'),
                ),
              ),
            ),
          );
          for (final leave in [false, true]) {
            await tester.tap(find.text('open'));
            await tester.pump();
            await tester.pump(const Duration(milliseconds: 490));
            expect(find.text('الخروج من ${app.title}؟'), findsOneWidget);
            expect(
              tester.getCenter(find.text('بقاء')).dx,
              greaterThan(tester.getCenter(find.text('خروج')).dx),
            );
            await tester.pumpAndSettle();
            final choice = find.text(leave ? 'خروج' : 'بقاء');
            await tester.ensureVisible(choice);
            await tester.pumpAndSettle();
            await tester.tap(choice);
            await tester.pumpAndSettle();
            expect(action, leave);
            expect(tester.takeException(), isNull);
          }
        }
      },
    );
    testWidgets(
      '${app.name} stalled resume keeps recovery separate from startup',
      (tester) async {
        final look = BusinessLook(app, 'ar');
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: BusinessStartup(
                look,
                recovering: true,
                failed: false,
                slow: true,
                crashed: false,
                retry: () {},
                open: () {},
              ),
            ),
          ),
        );
        expect(find.byType(Image), findsNothing);
        expect(find.text(look.resumeWarning), findsOneWidget);
        expect(find.text(look.retry), findsOneWidget);
      },
    );
    testWidgets('${app.name} recovery and reduced motion do not block retry', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(320, 280));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      for (final lang in ['ar', 'fr', 'ru', 'en', 'tr']) {
        var taps = 0;
        final look = BusinessLook(app, lang, reduced: true);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: BusinessStartup(
                look,
                failed: true,
                slow: false,
                crashed: false,
                retry: () => taps++,
                open: () {},
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text(look.name), findsOneWidget);
        final retry = find.text(look.retry);
        await tester.ensureVisible(retry);
        await tester.pumpAndSettle();
        await tester.tap(retry);
        expect(taps, 1);
        expect(tester.takeException(), isNull);
      }
    });
  }
}
