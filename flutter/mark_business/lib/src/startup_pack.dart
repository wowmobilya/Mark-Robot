part of '../mark_business.dart';

/// Serves only the signed public shell on an ordinary launch. The WebView
/// retains its real HTTPS origin, IndexedDB, account checks and service worker.
class BusinessStartupPack {
  BusinessStartupPack(this.app, {AssetBundle? bundle})
    : _bundle = bundle ?? rootBundle;

  final MarkApp app;
  final AssetBundle _bundle;
  Future<bool>? _pending;
  late Uint8List _bytes;
  late Map<String, dynamic> _index;
  bool _localDocument = false;

  Future<bool> prepare() => _pending ??= _load();

  Future<bool> _load() async {
    try {
      final buffer = await _bundle.load('wow-business.pack');
      final start = 4 + buffer.getUint32(0);
      final data = Uint8List.sublistView(buffer);
      _index = jsonDecode(
        utf8.decode(Uint8List.sublistView(data, 4, start)),
      ) as Map<String, dynamic>;
      _bytes = Uint8List.sublistView(data, start);
      return _index.containsKey('/index.html');
    } catch (_) {
      // Builds without the pack still use normal secured web delivery.
      return false;
    }
  }

  Future<WebResourceResponse?> intercept(WebResourceRequest request) async {
    final url = request.url;
    final main = request.isForMainFrame == true;
    if (main) _localDocument = false;
    if (request.method != 'GET' ||
        !trusted(url) ||
        request.isRedirect == true ||
        request.headers?.entries.any((e) {
              final key = e.key.toLowerCase();
              return const {
                    'authorization',
                    'apikey',
                    'range',
                    'proxy-authorization',
                  }.contains(key) ||
                  (key == 'cache-control' &&
                      e.value.toLowerCase().contains('no-store'));
            }) ==
            true) {
      return null;
    }
    if (main) {
      if (url.toString() != app.uri.toString()) return null;
    } else if (!_localDocument || request.isForMainFrame != false) {
      return null;
    }
    if (!await prepare()) return null;
    final path = main
        ? '/index.html'
        : url.toString().substring(app.uri.origin.length);
    if (!main && path == '/index.html') return null;
    final entry = _index[path];
    if (entry is! List || entry.length != 3) return null;
    final mime = entry[0] as String,
        offset = entry[1] as int,
        length = entry[2] as int;
    if (length <= 0 || offset < 0 || offset + length > _bytes.length) {
      return null;
    }
    if (main) _localDocument = true;
    return WebResourceResponse(
      contentType: mime,
      contentEncoding: mime.startsWith('text/') || mime.endsWith('+json')
          ? 'utf-8'
          : null,
      data: Uint8List.sublistView(_bytes, offset, offset + length),
      statusCode: 200,
      reasonPhrase: 'OK',
      headers: const {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    );
  }
}
