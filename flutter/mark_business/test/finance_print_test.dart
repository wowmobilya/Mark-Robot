import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  final url = MarkApp.accounting.uri.replace(fragment: 'finance');
  String? check({
    MarkApp app = MarkApp.accounting,
    bool top = true,
    Uri? origin,
    Uri? request,
    List<dynamic> args = const ['finance'],
  }) => financePrintRoute(
    app,
    mainFrame: top,
    origin: origin ?? Uri.parse(url.origin),
    request: request ?? url,
    args: args,
  );

  test('Allow one accounting section name on its own trusted page', () {
    for (final route in ['finance', 'payroll', 'metals']) {
      expect(
        check(
          args: [route],
          request: url.replace(fragment: route),
        ),
        route,
      );
    }
    expect(
      check(request: url.resolve('index.html?wf-cloud=employee')),
      'finance',
    );
  });
  test('Reject subframes, other apps and other origins', () {
    expect(check(top: false), isNull);
    expect(check(app: MarkApp.showroom, request: MarkApp.showroom.uri), isNull);
    expect(check(request: MarkApp.showroom.uri), isNull);
    expect(check(request: url.replace(scheme: 'http')), isNull);
    expect(check(origin: url.replace(port: 8443)), isNull);
    expect(check(origin: url.replace(host: 'other.test')), isNull);
    expect(check(request: url.replace(path: '/platform/')), isNull);
  });
  test('Never accept HTML, arbitrary commands or additional data', () {
    for (final args in <List<dynamic>>[
      [],
      [null],
      ['invoices'],
      ['<h1>Report</h1>'],
      ['finance', 'A4'],
      [
        {'route': 'finance'},
      ],
    ]) {
      expect(check(args: args), isNull);
    }
  });
}
