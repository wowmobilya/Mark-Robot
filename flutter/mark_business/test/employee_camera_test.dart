import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('mark/scan');
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  final url = MarkApp.accounting.uri.replace(fragment: 'payroll');
  final calls = <String>[];
  bool? permission;
  bool valid = true;

  setUp(() {
    calls.clear();
    permission = valid = true;
    messenger.setMockMethodCallHandler(channel, (call) async {
      calls.add(call.method);
      expect(call.arguments, isNull);
      return permission;
    });
  });
  tearDown(() => messenger.setMockMethodCallHandler(channel, null));

  Future<bool> prepare({
    MarkApp app = MarkApp.accounting,
    bool mainFrame = true,
    Uri? origin,
    Uri? request,
    List<dynamic> args = const [],
    bool close = false,
  }) => prepareEmployeeCamera(
    app,
    mainFrame: mainFrame,
    origin: origin ?? Uri.parse(url.origin),
    request: request ?? url,
    args: args,
    validTap: (finish) async {
      calls.add(finish ? 'finish' : 'tap');
      return valid;
    },
    resume: () async {
      calls.add('resume');
      if (close) valid = false;
    },
  );

  test(
    'Permission only for the accounting top frame with no arguments',
    () async {
      expect(await prepare(mainFrame: false), isFalse);
      expect(
        await prepare(app: MarkApp.showroom, request: MarkApp.showroom.uri),
        isFalse,
      );
      expect(await prepare(request: MarkApp.showroom.uri), isFalse);
      expect(
        await prepare(origin: url.replace(host: 'unrelated.test')),
        isFalse,
      );
      expect(await prepare(request: url.replace(scheme: 'http')), isFalse);
      expect(await prepare(args: ['camera']), isFalse);
      expect(calls, isEmpty);
      valid = false;
      expect(await prepare(), isFalse);
      expect(calls, ['tap']);
    },
  );

  test(
    'Declined, unavailable, or cancelled permission never starts capture',
    () async {
      for (permission in [false, null]) {
        calls.clear();
        expect(await prepare(), isFalse);
        expect(calls, ['tap', 'employeeCamera']);
      }
      messenger.setMockMethodCallHandler(channel, null);
      expect(await prepare(), isFalse);
    },
  );

  test('Only the same editor after resume can open the camera', () async {
    expect(await prepare(close: true), isFalse);
    expect(calls, ['tap', 'employeeCamera', 'resume', 'finish']);
    calls.clear();
    valid = true;
    expect(
      await prepare(request: url.resolve('index.html?wf-cloud=employee')),
      isTrue,
    );
    expect(calls, ['tap', 'employeeCamera', 'resume', 'finish']);
  });
}
