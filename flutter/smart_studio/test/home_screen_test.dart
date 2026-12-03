import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mark_smart_studio/models/smart_task.dart';
import 'package:mark_smart_studio/screens/home_screen.dart';
import 'package:mark_smart_studio/services/furniture_scanner_service.dart';
import 'package:mark_smart_studio/services/smart_server_service.dart';
import 'package:material_ui/material_ui.dart';
import 'package:responsive_framework/responsive_framework.dart';

class _FakeServer implements SmartServerService {
  final updates = StreamController<List<SmartTask>>.broadcast();
  final confirmation = Completer<void>();
  (String, String)? submitted;

  @override
  FurnitureScanner get furnitureScanner => throw UnimplementedError();

  @override
  Stream<List<SmartTask>> watchTasks() => updates.stream;

  @override
  Future<void> submitTask({required String taskType, required String prompt}) {
    submitted = (taskType, prompt);
    return confirmation.future;
  }

  @override
  Future<String?> resultUrl(SmartTask task) async => null;

  @override
  Future<void> refresh() async {}

  @override
  Future<void> dispose() => updates.close();
}

void main() {
  testWidgets(
    'publishes a task without blocking navigation and reveals its result',
    (tester) async {
      tester.view.physicalSize = const Size(390, 840);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final server = _FakeServer();
      final motion = ValueNotifier(false);
      final theme = ValueNotifier(ThemeMode.system);
      var viewerOpens = 0;
      addTearDown(server.dispose);
      addTearDown(motion.dispose);
      addTearDown(theme.dispose);

      await tester.pumpWidget(
        MaterialApp(
          builder: (context, child) => ResponsiveBreakpoints.builder(
            child: child!,
            breakpoints: const [
              Breakpoint(start: 0, end: 599, name: MOBILE),
              Breakpoint(start: 600, end: 1200, name: TABLET),
              Breakpoint(start: 1201, end: double.infinity, name: DESKTOP),
            ],
          ),
          home: Directionality(
            textDirection: TextDirection.rtl,
            child: SmartStudioScreen(
              service: server,
              onOpenViewer: () => viewerOpens++,
              reducedMotion: motion,
              themeMode: theme,
            ),
          ),
        ),
      );
      server.updates.add([]);
      await tester.pumpAndSettle();
      expect(find.byType(NavigationBar), findsOneWidget);
      expect(find.byType(NavigationRail), findsNothing);

      const prompt = 'صالون مع كنبة زيتونية وطاولة جوز';
      await tester.enterText(find.byType(TextFormField), prompt);
      await tester.tap(find.text('إرسال المهمة'));
      await tester.pump();
      expect(server.submitted, ('room_render', prompt));
      expect(find.text('جارٍ الإرسال…'), findsOneWidget);
      await tester.tap(find.text('عارض الأثاث'));
      expect(viewerOpens, 1);

      final createdAt = DateTime.utc(2026, 12, 3);
      server.confirmation.complete();
      server.updates.add([
        SmartTask(
          id: 'task-a',
          taskType: 'room_render',
          prompt: prompt,
          status: 'processing',
          createdAt: createdAt,
        ),
      ]);
      await tester.pumpAndSettle();
      expect(find.text('عم تنفّذ'), findsOneWidget);
      server.updates.add([
        SmartTask(
          id: 'task-a',
          taskType: 'room_render',
          prompt: prompt,
          status: 'completed',
          createdAt: createdAt,
          resultText: 'جرّب السجادة الفاتحة.',
        ),
      ]);
      await tester.pumpAndSettle();
      expect(find.text('جرّب السجادة الفاتحة.'), findsOneWidget);

      tester.view.physicalSize = const Size(1300, 900);
      await tester.pumpAndSettle();
      expect(find.byType(NavigationRail), findsOneWidget);
      expect(find.byType(NavigationBar), findsNothing);
      expect(tester.takeException(), isNull);

      await tester.tap(find.byTooltip('الإعدادات'));
      await tester.pumpAndSettle();
      expect(find.byType(BackdropFilter), findsOneWidget);
      await tester.tap(find.byType(SwitchListTile));
      await tester.pumpAndSettle();
      expect(motion.value, isTrue);
      await tester.tap(find.byTooltip('إغلاق الإعدادات'));
      await tester.pumpAndSettle();
      expect(find.byType(BackdropFilter), findsNothing);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox.shrink());
    },
  );
}
