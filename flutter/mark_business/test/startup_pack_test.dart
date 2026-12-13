import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mark_business/mark_business.dart';

class _Bundle extends CachingAssetBundle {
  int reads = 0;
  @override
  Future<ByteData> load(String key) async {
    reads++;
    final index = utf8.encode(
      jsonEncode({
        '/index.html': ['text/html', 0, 4],
        '/site.js?v=5': ['text/javascript', 4, 2],
      }),
    );
    final bytes = Uint8List.fromList([
      0,
      0,
      0,
      index.length,
      ...index,
      ...utf8.encode('basejs'),
    ]);
    return ByteData.sublistView(bytes);
  }
}

void main() {
  for (final app in MarkApp.values) {
    test(
      'Only ordinary ${app.name} launch and matching public GETs use the APK',

      () async {
        final bundle = _Bundle();
        final pack = BusinessStartupPack(app, bundle: bundle);
        Future<String?> read(
          String path, {
          bool main = false,
          String method = 'GET',
          Map<String, String>? headers,
        }) async {
          final result = await pack.intercept(
            WebResourceRequest(
              url: WebUri(app.uri.resolve(path).toString()),
              method: method,
              isForMainFrame: main,
              headers: headers,
            ),
          );
          return result == null ? null : utf8.decode(result.data!);
        }

        const js = '/site.js?v=5';
        expect(await read(js), isNull);
        expect(await read('', main: true), 'base');
        expect(await read(js), 'js');
        for (final other in [
          '/site.js?v=6',
          '/site.js?v=5&token=abc',
          '/site.js',
          '/index.html',
          '/api',
          'https://example.com/site.js?v=5',
          'http://$site/site.js?v=5',
          'https://$site:8443/site.js?v=5',
        ]) {
          expect(await read(other), isNull);
        }
        expect(await read(js, method: 'POST'), isNull);
        for (final header in [
          'Range',
          'Authorization',
          'apikey',
          'Cache-Control',
        ]) {
          expect(await read(js, headers: {header: 'no-store'}), isNull);
        }
        for (final route in [
          '?code=x',
          '?wf-cloud=local',
          '/chat/',
          '/platform/',
          '/index.html',
          app == MarkApp.accounting ? '/showroom/' : '/accounting/',
        ]) {
          expect(await read(route, main: true), isNull);
          expect(await read(js), isNull);
        }
        expect(bundle.reads, 1);
      },
    );
  }
}
