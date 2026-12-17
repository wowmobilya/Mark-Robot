import 'dart:async';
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

class _SignedFiles extends CachingAssetBundle {
  static final key = "wow-static/${'a' * 64}.mp3";
  final requested = <String>[];
  Completer<ByteData>? delay;
  static ByteData get payload =>
      ByteData.sublistView(Uint8List.fromList(utf8.encode('0123456789')));

  @override
  Future<ByteData> load(String asset) async {
    if (asset != 'wow-business.pack') {
      requested.add(asset);
      if (asset != key) throw StateError('missing');
      return delay?.future ?? payload;
    }
    final index = utf8.encode(
      jsonEncode({
        '/index.html': ['text/html', 0, 4],
        '/public.mp3?v=1': ['audio/mpeg', key, 10],
        '/video.mp4': ['video/mp4', 4, 5],
        '/missing.mp3': ['audio/mpeg', key.replaceAll('.mp3', '.ogg'), 10],
        '/truncated.mp3': ['audio/mpeg', key, 11],
        '/huge.mp3': ['audio/mpeg', key, 16 * 1024 * 1024 + 1],
        '/escape.mp3': ['audio/mpeg', '../$key', 10],
        '/bad.mp3': ['audio/mpeg', key.toUpperCase(), 10],
        '/offset.mp3': ['audio/mpeg', 5, 10],
        '/malformed.mp3': ['audio/mpeg', null, 10],
      }),
    );
    final size = ByteData(4)..setUint32(0, index.length);
    return ByteData.sublistView(
      Uint8List.fromList([
        ...size.buffer.asUint8List(),
        ...index,
        ...utf8.encode('htmlVIDEO'),
      ]),
    );
  }
}

void main() {
  for (final app in MarkApp.values) {
    test(
      '${app.name} serves exact signed APK assets with bounded media ranges',
      () async {
        final bundle = _SignedFiles();
        final pack = BusinessStartupPack(app, bundle: bundle);
        const song = '/public.mp3?v=1';
        Future<WebResourceResponse?> read(
          String path, {
          bool main = false,
          String? range,
          Map<String, String>? headers,
        }) => pack.intercept(
          WebResourceRequest(
            url: WebUri.uri(app.uri.resolve(path)),
            isForMainFrame: main,
            method: 'GET',
            headers: {...?headers, 'rANge': ?range},
          ),
        );
        expect(await read(song), isNull);
        expect((await read('index.html', main: true))?.statusCode, 200);
        for (final path in [
          '/public.mp3?v=2',
          '/public.mp3',
          '/public.mp3?v=1&code=x',
          '/huge.mp3',
          '/escape.mp3',
          '/bad.mp3',
          '/offset.mp3',
          '/malformed.mp3',
          'https://example.org/public.mp3?v=1',
        ]) {
          expect(await read(path), isNull, reason: path);
        }
        for (final range in [
          'bytes=',
          'bytes=-',
          'bytes=3-7,8-9',
          'items=0-1',
          'bytes=+3-',
          'bytes=1e6-',
        ]) {
          expect(await read(song, range: range), isNull);
        }
        for (final key in [
          'Authorization',
          'If-Range',
          'apikey',
          'Proxy-Authorization',
          'Cache-Control',
          'Range',
        ]) {
          expect(
            await read(song, range: 'bytes=0-', headers: {key: 'no-store'}),
            isNull,
          );
        }
        expect(bundle.requested, isEmpty);
        expect(await read('/missing.mp3'), isNull);
        expect(await read('/truncated.mp3'), isNull);
        final full = await read(song);
        expect(full?.statusCode, 200);
        expect(full?.headers?['Accept-Ranges'], 'bytes');
        expect(utf8.decode(full!.data!), '0123456789');
        for (final row in [
          (song, 'bytes=0-', '0123456789', 'bytes 0-9/10'),
          (song, 'bytes=3-5', '345', 'bytes 3-5/10'),
          (song, 'bytes=8-111', '89', 'bytes 8-9/10'),
          (song, 'bytes=-2', '89', 'bytes 8-9/10'),
          ('/video.mp4', 'bytes=1-3', 'IDE', 'bytes 1-3/5'),
        ]) {
          final partial = await read(row.$1, range: row.$2);
          expect(partial?.statusCode, 206);
          expect(partial?.headers?['Content-Range'], row.$4);
          expect(partial?.headers?['Content-Length'], row.$3.length.toString());
          expect(utf8.decode(partial!.data!), row.$3);
        }
        final unsatisfied = await read(song, range: 'bytes=10-');
        expect(unsatisfied?.statusCode, 416);
        expect(unsatisfied?.headers?['Content-Range'], 'bytes */10');
        bundle.delay = Completer<ByteData>();
        final pending = read(song);
        await Future<void>.delayed(Duration.zero);
        expect(await read('index.html?code=x', main: true), isNull);
        bundle.delay!.complete(_SignedFiles.payload);
        expect(await pending, isNull);
        expect(await read(song), isNull);
        expect((await read('', main: true))?.statusCode, 200);
        final earlier = read('', main: true);
        expect(await read('index.html?v=999', main: true), isNull);
        expect(await earlier, isNull);
        expect(await read(song), isNull);
      },
    );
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
