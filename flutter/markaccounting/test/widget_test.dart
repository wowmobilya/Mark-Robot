import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  test('Dedicated accounting entry', () {
    expect(
      MarkApp.accounting.uri.toString(),
      'https://markrobot.wowfurniture.com.tr/accounting/',
    );
    expect(MarkApp.accounting.title, 'مارك المحاسبة');
  });
}
