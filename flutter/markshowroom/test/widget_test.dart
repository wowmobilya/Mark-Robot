import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  test('Dedicated showroom entry', () {
    expect(
      MarkApp.showroom.uri.toString(),
      'https://markrobot.wowfurniture.com.tr/showroom/',
    );
    expect(MarkApp.showroom.title, 'واو للمبيعات');
  });
}
