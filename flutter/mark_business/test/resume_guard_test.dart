import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  late BusinessResumeGuard guard;
  late int warnings, restores, attempts;
  late bool active;
  void start(Future<bool> Function() probe) {
    guard.start(
      active: () => active,
      probe: () {
        attempts++;
        return probe();
      },
      showRecovery: () => warnings++,
      restored: () => restores++,
    );
  }

  setUp(() {
    guard = BusinessResumeGuard();
    active = true;
    warnings = restores = attempts = 0;
  });
  tearDown(() => guard.cancel());
  testWidgets('a healthy wake probes once within 120 ms', (tester) async {
    start(() async => true);
    await tester.pump(const Duration(milliseconds: 120));
    expect([attempts, restores, warnings], [1, 1, 0]);
  });
  testWidgets(
    'rapid background changes coalesce and healthy forms are left alone',
    (tester) async {
      for (int i = 0; i < 12; i++) {
        start(() async => true);
        await tester.pump(const Duration(milliseconds: 80));
      }
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(minutes: 2));
      expect([attempts, restores, warnings], [1, 1, 0]);
    },
  );
  testWidgets(
    'late responses cannot change a replacement page or a hidden window',
    (tester) async {
      final stale = Completer<bool>();
      start(() => stale.future);
      await tester.pump(const Duration(seconds: 1));
      start(() async => false);
      stale.complete(true);
      await tester.pump(const Duration(seconds: 1));
      active = false;
      await tester.pump(const Duration(seconds: 10));
      expect([attempts, restores, warnings], [2, 0, 0]);
    },
  );
  testWidgets(
    'temporary bridge failure and blank view recover without a reload',
    (tester) async {
      start(() async {
        if (attempts == 1) throw StateError('bridge');
        return attempts > 2;
      });
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 2));
      await tester.pump(const Duration(seconds: 2));
      expect([attempts, restores, warnings], [3, 1, 0]);
    },
  );
  testWidgets(
    'no response times out, surfaces recovery, and resumes the original form',
    (tester) async {
      final stale = Completer<bool>();
      start(() => attempts == 1 ? stale.future : Future.value(attempts == 4));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 4));
      await tester.pump(const Duration(seconds: 2));
      await tester.pump(const Duration(seconds: 2));
      expect([attempts, restores, warnings], [3, 0, 1]);
      await tester.pump(const Duration(seconds: 3));
      stale.complete(true);
      await tester.pump(const Duration(seconds: 10));
      expect([attempts, restores, warnings], [4, 1, 1]);
    },
  );
  testWidgets('cancel on pause or dispose suppresses pending work', (
    tester,
  ) async {
    final stale = Completer<bool>();
    start(() => stale.future);
    await tester.pump(const Duration(seconds: 1));
    guard.cancel();
    stale.complete(true);
    await tester.pump(const Duration(seconds: 12));
    expect([attempts, restores, warnings], [1, 0, 0]);
  });
}
