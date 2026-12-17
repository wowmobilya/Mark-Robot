part of '../mark_business.dart';

/// Serves only the signed public shell on an ordinary launch. The WebView
/// retains its real HTTPS origin, IndexedDB, account checks and live synchronization.
class BusinessStartupPack {
  BusinessStartupPack(this.app, {AssetBundle? bundle})
    : _bundle = bundle ?? rootBundle;

  final MarkApp app;
  final AssetBundle _bundle;
  Future<bool>? _pending;
  late Uint8List _bytes;
  late Map<String, dynamic> _index;
  bool _localDocument = false;
  int _navigation = 0;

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

  static final _assetKey = RegExp(r'^wow-static/[0-9a-f]{64}\.[a-z0-9]{1,16}$');
  static final _range = RegExp(
    r'^bytes=(\d{0,18})-(\d{0,18})$',
    caseSensitive: false,
  );
  static const _limit = 16 * 1024 * 1024;

  Future<WebResourceResponse?> intercept(WebResourceRequest request) async {
    final url = request.url;
    final main = request.isForMainFrame == true;
    if (main) {
      _localDocument = false;
      _navigation++;
    }
    final navigation = _navigation;
    if (request.method != 'GET' ||
        !trusted(url) ||
        request.isRedirect == true) {
      return null;
    }
    if (main) {
      if (url.toString() != app.uri.toString() &&
          url.toString() != app.uri.resolve('index.html').toString()) {
        return null;
      }
    } else if (!_localDocument || request.isForMainFrame != false) {
      return null;
    }
    String? range;
    for (final header
        in request.headers?.entries ?? const <MapEntry<String, String>>[]) {
      final key = header.key.toLowerCase();
      if (const {
            'authorization',
            'apikey',
            'proxy-authorization',
            'if-range',
          }.contains(key) ||
          (key == 'cache-control' &&
              header.value.toLowerCase().contains('no-store'))) {
        return null;
      }
      if (key == 'range') {
        if (main || range != null) return null;
        range = header.value.trim();
      }
    }
    if (!await prepare() || navigation != _navigation) return null;
    final path = main
        ? '/index.html'
        : url.toString().substring(app.uri.origin.length);
    if (!main && path == '/index.html') return null;
    final entry = _index[path];
    if (entry is! List ||
        entry.length != 3 ||
        entry[0] is! String ||
        entry[2] is! int) {
      return null;
    }
    final mime = entry[0] as String,
        source = entry[1],
        length = entry[2] as int;
    if (length <= 0 ||
        length > _limit ||
        (main && (source is! int || mime != 'text/html'))) {
      return null;
    }

    final media = mime.startsWith('audio/') || mime.startsWith('video/');
    final headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      if (media) 'Accept-Ranges': 'bytes',
    };
    int first = 0, end = length;
    if (range != null) {
      if (!media) return null;
      final match = _range.firstMatch(range);
      if (match == null || (match[1]!.isEmpty && match[2]!.isEmpty)) {
        return null;
      }
      if (match[1]!.isEmpty) {
        first = math.max(0, length - int.parse(match[2]!));
      } else {
        first = int.parse(match[1]!);
        if (match[2]!.isNotEmpty) {
          end = math.min(length, int.parse(match[2]!) + 1);
        }
      }
      if (first >= end) {
        return WebResourceResponse(
          contentType: mime,
          data: Uint8List(0),
          statusCode: 416,
          reasonPhrase: 'Range Not Satisfiable',
          headers: {
            ...headers,
            'Content-Range': 'bytes */$length',
            'Content-Length': '0',
          },
        );
      }
      headers['Content-Range'] = 'bytes $first-${end - 1}/$length';
    }
    // APK signing protects both the index and the lazy assets. No request
    // text is ever used as a bundle key, and no account data enters the pack.
    final Uint8List bytes;
    if (source is int) {
      if (source < 0 || source > _bytes.length - length) return null;
      bytes = Uint8List.sublistView(_bytes, source + first, source + end);
    } else if (source is String && _assetKey.hasMatch(source)) {
      try {
        final payload = await _bundle.load(source);
        if (navigation != _navigation ||
            !_localDocument ||
            payload.lengthInBytes != length) {
          return null;
        }
        bytes = Uint8List.sublistView(payload, first, end);
      } catch (_) {
        return null;
      }
    } else {
      return null;
    }
    if (main) _localDocument = true;
    headers['Content-Length'] = bytes.length.toString();
    return WebResourceResponse(
      contentType: mime,
      contentEncoding:
          mime.startsWith('text/') ||
              mime.endsWith('+json') ||
              mime == 'application/json'
          ? 'utf-8'
          : null,
      data: bytes,
      statusCode: range == null ? 200 : 206,
      reasonPhrase: range == null ? 'OK' : 'Partial Content',
      headers: headers,
    );
  }
}
