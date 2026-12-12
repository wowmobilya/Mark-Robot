import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  for (final app in MarkApp.values) {
    test('${app.name} keeps its own origin and app boundary', () {
      expect(app.contains(app.uri.replace(fragment: 'invoices')), isTrue);
      expect(
        app.contains(app.uri.resolve('index.html?wf-cloud=employee')),
        isTrue,
      );
      for (final other in MarkApp.values.where((other) => app != other)) {
        expect(app.contains(other.uri), isFalse);
      }
      for (final bad in [
        'http://$site',
        'https://$site:8443',
        'https://$site.example',
        'https://name@$site',
      ]) {
        expect(app.contains(Uri.parse('$bad/${app.name}/')), isFalse);
      }
    });
  }
}
