import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

void main() {
  const blob = 'blob:https://$site/71c8a72c-88a8-4946-8468-dca0950dd038';
  for (final app in MarkApp.values) {
    test(
      'Print requires a trusted local PDF and print role for ${app.name}',
      () {
        bool verify({
          bool top = true,
          String origin = 'https://$site',
          Uri? url,
          String source = blob,
          String name = 'عرض سعر.pdf',
          String grant = 'invoices.print',
        }) => validDocumentShare(
          app,
          printPdf: true,
          mainFrame: top,
          origin: Uri.parse(origin),
          request: url ?? app.uri,
          args: [source, name, grant],
        );
        expect(verify(), isTrue);
        expect(verify(grant: 'payments.print', name: 'Receipt.PDF'), isTrue);
        expect(verify(top: false), isFalse);
        expect(verify(origin: 'https://$site:8443'), isFalse);
        expect(verify(url: Uri.parse('https://$site/chat/')), isFalse);
        expect(verify(source: '$blob?foo'), isFalse);
        expect(verify(source: 'data:application/pdf;base64,JVBERi0='), isFalse);
        expect(verify(source: 'blob:https://other.test/doc.pdf'), isFalse);
        for (final name in [
          '../x.pdf',
          r'c:\x.pdf',
          'a.xlsx',
          'x.pdf.exe',
          '.pdf',
        ]) {
          expect(verify(name: name), isFalse);
        }
        for (final role in [
          'payments.export',
          'invoices.export',
          'invoices.read',
        ]) {
          expect(verify(grant: role), isFalse);
        }
      },
    );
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
        expect(verify(grant: 'invoices.print', name: 'proforma.pdf'), isFalse);
      },
    );
  }
}
