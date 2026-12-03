import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:material_ui/material_ui.dart';
import 'package:model_viewer_plus/model_viewer_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import 'viewer_loader.dart';

const _modelAsset = 'assets/console.glb';
const _quickLookAsset = 'assets/console.usdz';
const _viewerScript = 'packages/model_viewer_plus/assets/model-viewer.min.js';

void warmFurniturePreview() {
  // Flutter's bundle retains these small assets for the subsequent viewer.
  Future.wait([rootBundle.load(_modelAsset), rootBundle.load(_quickLookAsset)])
      .then<void>((_) {}, onError: (Object _) {});
}

class ArViewerScreen extends StatefulWidget {
  const ArViewerScreen({super.key});

  @override
  State<ArViewerScreen> createState() => _ArViewerScreenState();
}

class _ArViewerScreenState extends State<ArViewerScreen> {
  late final Future<String> _desktopDocument;
  late final Future<void> _webViewer;
  bool _desktopFailure = false;

  bool get _desktop =>
      !kIsWeb &&
      {
        TargetPlatform.windows,
        TargetPlatform.macOS,
      }.contains(defaultTargetPlatform);

  @override
  void initState() {
    super.initState();
    if (_desktop) _desktopDocument = _buildDesktopDocument();
    if (kIsWeb) _webViewer = loadWebViewer();
  }

  Future<String> _buildDesktopDocument() async {
    final files = await Future.wait([
      rootBundle.load(_modelAsset),
      rootBundle.load(_viewerScript),
    ]);
    String uri(int index) {
      final data = files[index];
      return base64Encode(
        data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes),
      );
    }

    return '''
<!doctype html><html lang="ar">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src data:; style-src 'unsafe-inline'; connect-src data:; img-src data: blob:; worker-src blob:">
<script type="module" src="data:text/javascript;base64,${uri(1)}"></script>
<style>body{margin:0;overflow:hidden;color-scheme:light dark;background:#f5f6f8}model-viewer{width:100vw;height:100vh} @media(prefers-color-scheme:dark){body{background:#1a2533}}</style>
</head><body><model-viewer src="data:model/gltf-binary;base64,${uri(0)}" alt="درسوار جوزي من مارك كاد"
 environment-image="neutral" shadow-intensity="1.5" exposure="1.1" camera-controls touch-action="pan-y"></model-viewer></body></html>
''';
  }

  Future<void> _openRoom() async {
    try {
      final link = Uri.parse(
        (await rootBundle.loadString('assets/room_link.txt')).trim(),
      );
      if (link.scheme == 'https' &&
          link.host == 'markrobot.wowfurniture.com.tr' &&
          link.path == '/mark-designer/web/room-ar.html' &&
          await launchUrl(link, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // Keep the inline model available if the system browser is unavailable.
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذّر فتح عارض الغرفة في المتصفح.')),
      );
    }
  }

  Widget _preview() {
    if (!kIsWeb && !_desktop) {
      return ModelViewer(
        src: _modelAsset,
        alt: 'درسوار جوزي من مارك كاد',
        backgroundColor: Theme.of(context).colorScheme.surfaceContainerLow,
        ar: true,
        arModes: const ['scene-viewer', 'webxr', 'quick-look'],
        cameraControls: true,
        environmentImage: 'neutral',
        relatedJs: "document.querySelector('model-viewer')?.setAttribute('shadow-intensity', '1.5');",
        exposure: 1.1,
        loading: Loading.eager,
      );
    }
    if (kIsWeb) {
      return FutureBuilder<void>(
        future: _webViewer,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(
              child: OutlinedButton(
                onPressed: _openRoom,
                child: const Text('افتح الموديل في المتصفح'),
              ),
            );
          }
          return snapshot.connectionState == ConnectionState.done
              ? buildWebViewer(
                  Theme.of(context).colorScheme.surfaceContainerLow,
                )
              : const Center(child: CircularProgressIndicator());
        },
      );
    }
    return FutureBuilder<String>(
      future: _desktopDocument,
      builder: (context, snapshot) {
        if (snapshot.hasError || _desktopFailure) {
          return Center(
            child: OutlinedButton(
              onPressed: _openRoom,
              child: const Text('افتح الموديل في المتصفح'),
            ),
          );
        }
        if (!snapshot.hasData) {
          return const Center(child: CircularProgressIndicator());
        }
        return InAppWebView(
          initialData: InAppWebViewInitialData(data: snapshot.data!),
          initialSettings: InAppWebViewSettings(
            supportZoom: false,
            useShouldOverrideUrlLoading: true,
          ),
          shouldOverrideUrlLoading: (controller, navigation) async {
            final uri = navigation.request.url;
            return uri == null || uri.scheme == 'about' || uri.scheme == 'data'
                ? NavigationActionPolicy.ALLOW
                : NavigationActionPolicy.CANCEL;
          },
          onReceivedError: (controller, request, error) {
            if (mounted && request.isForMainFrame == true) {
              setState(() => _desktopFailure = true);
            }
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('عاين الأثاث في غرفتك')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(20),
                  child: ColoredBox(
                    color: Theme.of(context).colorScheme.surfaceContainerLow,
                    child: _preview(),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              const Text('درسوار جوزي · ١٤٠ × ٩٠ سم'),
              const Text(
                'دوّر الموديل للمراجعة. لتجربة الحجم الحقيقي افتح عارض الغرفة بهاتف يدعم تتبّع الأسطح.',
              ),
              const SizedBox(height: 8),
              FilledButton.icon(
                onPressed: _openRoom,
                icon: const Icon(Icons.view_in_ar_rounded),
                label: const Text('جرّبه في غرفتك'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
