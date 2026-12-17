import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  const blob = 'blob:https://$site/71c8a72c-88a8-4946-8468-dca0950dd038';
  for (final app in MarkApp.values) {
    test(
      'Share requires a trusted top-frame, local blob and export role for ${app.name}',
      () {
        bool verify({
          bool top = true,
          String origin = 'https://$site',
          String source = blob,
          Uri? url,
          String name = 'كشف حساب.xlsx',
          String grant = 'payments.export',
        }) => validDocumentShare(
          app,
          mainFrame: top,
          origin: Uri.parse(origin),
          request: url ?? app.uri,
          args: [source, name, grant],
        );
        expect(verify(), isTrue);
        expect(verify(grant: 'invoices.export', name: 'Proforma.pdf'), isTrue);
        expect(verify(top: false), isFalse);
        expect(verify(origin: 'https://$site.evil.org'), isFalse);
        expect(verify(url: Uri.parse('https://$site/chat/')), isFalse);
        expect(verify(source: 'https://$site/foo.pdf'), isFalse);
        expect(verify(source: '$blob?foo'), isFalse);
        expect(verify(name: 'foo.pdf.exe'), isFalse);
        expect(verify(grant: 'invoices.read'), isFalse);
      },
    );
  }
}
