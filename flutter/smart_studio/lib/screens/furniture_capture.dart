import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:camera/camera.dart' hide XFile;
import 'package:cross_file/cross_file.dart';
import 'package:desktop_drop/desktop_drop.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:image_picker/image_picker.dart' show ImagePicker, ImageSource;
import 'package:material_ui/material_ui.dart';

import '../services/furniture_scanner_service.dart'
    show maxFurnitureCaptureBytes;

const _imageExtensions = ['jpg', 'jpeg', 'png', 'webp'];

class FurnitureCapture extends StatefulWidget {
  const FurnitureCapture({
    super.key,
    required this.onPicked,
    required this.enabled,
  });

  final ValueChanged<XFile> onPicked;
  final bool enabled;

  @override
  State<FurnitureCapture> createState() => _FurnitureCaptureState();
}

class _FurnitureCaptureState extends State<FurnitureCapture> {
  late final ValueNotifier<bool> _allowed = ValueNotifier(widget.enabled);
  bool _busy = false;
  bool _dragging = false;
  String? _error;

  bool get _galleryPicker =>
      !kIsWeb &&
      switch (defaultTargetPlatform) {
        TargetPlatform.android || TargetPlatform.iOS => true,
        _ => false,
      };

  bool get _dropSupported =>
      kIsWeb ||
      switch (defaultTargetPlatform) {
        TargetPlatform.windows ||
        TargetPlatform.macOS ||
        TargetPlatform.linux => true,
        _ => false,
      };

  @override
  void didUpdateWidget(FurnitureCapture oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.enabled == widget.enabled) return;
    _allowed.value = widget.enabled;
    _dragging = false;
  }

  @override
  void dispose() {
    _allowed.value = false;
    _allowed.dispose();
    super.dispose();
  }

  Future<XFile?> _pickPhoto() async {
    if (_galleryPicker) {
      return ImagePicker().pickImage(
        source: ImageSource.gallery,
        requestFullMetadata: false,
        imageQuality: 94,
      );
    }
    return (await FilePicker.pickFile(
      type: FileType.custom,
      allowedExtensions: _imageExtensions,
      dialogTitle: 'اختر صورة الأثاث',
    ))?.xFile;
  }

  Future<XFile?> _takePhoto() async {
    final duration = MediaQuery.disableAnimationsOf(context)
        ? Duration.zero
        : const Duration(milliseconds: 220);
    final result = await Navigator.of(context).push<Object>(
      PageRouteBuilder<Object>(
        pageBuilder: (context, animation, secondary) =>
            _FurnitureCamera(allowed: _allowed),
        transitionDuration: duration,
        reverseTransitionDuration: duration,
        transitionsBuilder: (context, animation, secondary, child) =>
            FadeTransition(
              opacity: animation.drive(CurveTween(curve: Curves.easeOutQuart)),
              child: child,
            ),
      ),
    );
    if (result == _CameraFallback.chooseFile && mounted && widget.enabled) {
      return _pickPhoto();
    }
    return result is XFile ? result : null;
  }

  Future<void> _acquire(Future<XFile?> Function() pick) async {
    if (_busy || !widget.enabled) return;
    setState(() {
      _busy = true;
      _dragging = false;
      _error = null;
    });
    try {
      final file = await pick();
      if (file == null || !mounted || !widget.enabled) return;
      final extension = file.name.split('.').last.toLowerCase();
      if (extension == 'heic' || extension == 'heif') {
        setState(
          () => _error =
              'صيغة HEIC تحتاج تحويل إلى JPEG. فيك تلتقط صورة بالكاميرا هون.',
        );
        return;
      }
      widget.onPicked(file);
    } on _CaptureInputException catch (error) {
      if (mounted && widget.enabled) setState(() => _error = error.message);
    } catch (_) {
      if (mounted && widget.enabled) {
        setState(
          () => _error = 'ما قدرنا نفتح الصورة. اختر ملف JPEG أو PNG أو WebP.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<XFile?> _droppedPhoto(DropDoneDetails details) async {
    if (details.files.isEmpty) return null;
    if (details.files.length != 1) {
      throw const _CaptureInputException('اسحب صورة واحدة لكل نموذج.');
    }
    final file = details.files.single;
    if (file is! DropItemFile ||
        !_imageExtensions.contains(file.name.split('.').last.toLowerCase())) {
      throw const _CaptureInputException('اسحب ملف JPEG أو PNG أو WebP.');
    }
    final bookmark = file.extraAppleBookmark;
    if (bookmark == null || bookmark.isEmpty) return file;

    // A sandboxed Mac can read the drop only while this bookmark is held.
    final plugin = DesktopDrop.instance;
    final active = await plugin.startAccessingSecurityScopedResource(
      bookmark: bookmark,
    );
    try {
      final size = await file.length();
      if (size == 0 || size > maxFurnitureCaptureBytes) {
        throw const _CaptureInputException(
          'اختَر صورة حجمها ٨ ميغابايت أو أقل.',
        );
      }
      // Bound the read even if the file changes after its length was checked.
      final bytes = BytesBuilder(copy: false);
      await for (final chunk in file.openRead(0, size + 1)) {
        bytes.add(chunk);
      }
      if (bytes.length != size) {
        throw const _CaptureInputException(
          'تغيّر الملف أثناء فتحه. اختَر الصورة من جديد.',
        );
      }
      return XFile.fromData(
        bytes.takeBytes(),
        path: file.name,
        name: file.name,
        mimeType: file.mimeType,
      );
    } finally {
      if (active) {
        await plugin.stopAccessingSecurityScopedResource(bookmark: bookmark);
      }
    }
  }

  void _onDrag(bool dragging) {
    if (!mounted || _dragging == dragging) return;
    setState(() => _dragging = dragging);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final available = widget.enabled && !_busy;
    final controls = <Widget>[
      FilledButton.icon(
        onPressed: available ? () => unawaited(_acquire(_takePhoto)) : null,
        icon: const Icon(Icons.photo_camera_outlined),
        label: const Text('التقط صورة'),
      ),
      OutlinedButton.icon(
        onPressed: available ? () => unawaited(_acquire(_pickPhoto)) : null,
        icon: const Icon(Icons.add_photo_alternate_outlined),
        label: Text(_galleryPicker ? 'اختَر من الصور' : 'اختَر ملف صورة'),
      ),
    ];
    final picker = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        LayoutBuilder(
          builder: (context, constraints) => constraints.maxWidth >= 420
              ? Row(
                  children: [
                    Expanded(child: controls[0]),
                    const SizedBox(width: 10),
                    Expanded(child: controls[1]),
                  ],
                )
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    controls[0],
                    const SizedBox(height: 8),
                    controls[1],
                  ],
                ),
        ),
        if (_dropSupported) ...[
          const SizedBox(height: 10),
          Text(
            'أو اسحب صورة الأثاث إلى هنا',
            style: theme.textTheme.bodySmall,
            textAlign: TextAlign.center,
          ),
        ],
      ],
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_dropSupported)
          DropTarget(
            enable: available && ModalRoute.isCurrentOf(context) != false,
            onDragEntered: (_) => _onDrag(true),
            onDragExited: (_) => _onDrag(false),
            onDragDone: (details) =>
                unawaited(_acquire(() => _droppedPhoto(details))),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: _dragging
                    ? colors.primaryContainer
                    : colors.surfaceContainerLow,
                border: Border.all(
                  color: _dragging ? colors.primary : colors.outlineVariant,
                ),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Padding(padding: const EdgeInsets.all(12), child: picker),
            ),
          )
        else
          picker,
        if (_error case final error?) ...[
          const SizedBox(height: 8),
          Semantics(
            liveRegion: true,
            child: Text(
              error,
              style: theme.textTheme.bodySmall?.copyWith(color: colors.error),
            ),
          ),
        ],
      ],
    );
  }
}

class _CaptureInputException implements Exception {
  const _CaptureInputException(this.message);
  final String message;
}

enum _CameraFallback { chooseFile }

class _FurnitureCamera extends StatefulWidget {
  const _FurnitureCamera({required this.allowed});

  final ValueListenable<bool> allowed;

  @override
  State<_FurnitureCamera> createState() => _FurnitureCameraState();
}

class _FurnitureCameraState extends State<_FurnitureCamera>
    with WidgetsBindingObserver {
  CameraController? _controller;
  Future<void> _cameraQueue = Future<void>.value();
  int _revision = 0;
  bool _active = false;
  bool _takingPhoto = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.allowed.addListener(_accessChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _changeCamera(widget.allowed.value && _foreground);
    });
  }

  bool get _foreground {
    final state = WidgetsBinding.instance.lifecycleState;
    return state == null || state == AppLifecycleState.resumed;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _changeCamera(widget.allowed.value && state == AppLifecycleState.resumed);
  }

  void _accessChanged() {
    if (widget.allowed.value) return;
    _changeCamera(false, updateView: false);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && ModalRoute.isCurrentOf(context) == true) {
        Navigator.of(context).pop();
      }
    });
  }

  @override
  void dispose() {
    widget.allowed.removeListener(_accessChanged);
    WidgetsBinding.instance.removeObserver(this);
    _changeCamera(false, updateView: false);
    super.dispose();
  }

  bool _ownsCamera(int revision) =>
      mounted && _active && widget.allowed.value && revision == _revision;

  void _changeCamera(
    bool active, {
    bool retry = false,
    bool updateView = true,
  }) {
    if (active == _active && !retry) return;
    _active = active;
    final revision = ++_revision;
    final previous = _controller;
    _controller = null;
    _error = null;
    _takingPhoto = false;
    if (updateView && mounted) setState(() {});
    // Dispose a prior handle before opening another, including after a late
    // permission prompt, an interrupted initialization or a fast resume.
    _cameraQueue = _cameraQueue.then((_) => _replaceCamera(previous, revision));
  }

  Future<void> _replaceCamera(CameraController? previous, int revision) async {
    await _disposeCamera(previous);
    if (!_ownsCamera(revision)) return;
    CameraController? opening;
    try {
      final cameras = await availableCameras();
      if (!_ownsCamera(revision)) return;
      if (cameras.isEmpty) {
        setState(() => _error = 'ما لقينا كاميرا متاحة على هالجهاز.');
        return;
      }
      final device = cameras.firstWhere(
        (camera) => camera.lensDirection == CameraLensDirection.back,
        orElse: () => cameras.first,
      );
      opening = CameraController(
        device,
        ResolutionPreset.high,
        enableAudio: false,
      );
      await opening.initialize();
      if (!_ownsCamera(revision)) return;
      setState(() => _controller = opening);
      opening = null;
    } on CameraException catch (error) {
      if (_ownsCamera(revision)) {
        setState(
          () => _error = switch (error.code) {
            'CameraAccessDenied' ||
            'CameraAccessDeniedWithoutPrompt' ||
            'CameraAccessRestricted' => 'الكاميرا غير مسموحة. فيك تسمح فيها من إعدادات الجهاز أو تختار صورة.',
            _ => 'ما اشتغلت الكاميرا. جرّب مرة ثانية أو اختر صورة.',
          },
        );
      }
    } catch (_) {
      if (_ownsCamera(revision)) {
        setState(() => _error = 'الكاميرا غير متاحة هون. فيك تختار صورة.');
      }
    } finally {
      await _disposeCamera(opening);
    }
  }

  static Future<void> _disposeCamera(CameraController? controller) async {
    try {
      await controller?.dispose();
    } catch (_) {
      // An interrupted plugin cleanup cannot prevent the next camera use.
    }
  }

  Future<void> _capture() async {
    final controller = _controller;
    final revision = _revision;
    if (controller == null || _takingPhoto || !_ownsCamera(revision)) return;
    setState(() => _takingPhoto = true);
    try {
      final file = await controller.takePicture();
      if (!mounted ||
          !_ownsCamera(revision) ||
          ModalRoute.isCurrentOf(context) != true) {
        return;
      }
      _changeCamera(false);
      Navigator.of(context).pop(file);
    } catch (_) {
      if (_ownsCamera(revision)) {
        _changeCamera(false);
        setState(() => _error = 'ما التقطنا الصورة. جرّب مرة ثانية.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final controller = _controller;
    return PopScope<Object>(
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) _changeCamera(false, updateView: false);
      },
      child: Scaffold(
        appBar: AppBar(title: const Text('تصوير الأثاث')),
        body: SafeArea(
          top: false,
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 840),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(20),
                        child: ColoredBox(
                          color: colors.surfaceContainerHighest,
                          child: controller != null
                              ? Center(
                                  child: CameraPreview(
                                    controller,
                                    child: const IgnorePointer(
                                      child: CustomPaint(
                                        painter: _AngleGuide(),
                                      ),
                                    ),
                                  ),
                                )
                              : Center(
                                  child: Padding(
                                    padding: const EdgeInsets.all(18),
                                    child: _error != null
                                        ? Semantics(
                                            liveRegion: true,
                                            child: Text(
                                              _error!,
                                              textAlign: TextAlign.center,
                                            ),
                                          )
                                        : _active
                                        ? const CircularProgressIndicator(
                                            semanticsLabel: 'جارٍ فتح الكاميرا',
                                          )
                                        : null,
                                  ),
                                ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'خلّي القطعة كاملة بالإطار وصوّرها من زاوية ٤٥°.',
                      style: theme.textTheme.bodyMedium,
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 6),
                      Wrap(
                        alignment: WrapAlignment.center,
                        spacing: 8,
                        children: [
                          OutlinedButton(
                            onPressed: () => _changeCamera(true, retry: true),
                            child: const Text('جرّب الكاميرا مرة ثانية'),
                          ),
                          TextButton(
                            onPressed: () =>
                                Navigator.of(context)
                                    .pop(_CameraFallback.chooseFile),
                            child: const Text('اختَر صورة من الجهاز'),
                          ),
                        ],
                      ),
                    ] else ...[
                      const SizedBox(height: 8),
                      FilledButton.icon(
                        onPressed: controller == null || _takingPhoto
                            ? null
                            : () => unawaited(_capture()),
                        icon: const Icon(Icons.photo_camera_outlined),
                        label: Text(_takingPhoto ? 'لحظة…' : 'التقط الصورة'),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _AngleGuide extends CustomPainter {
  const _AngleGuide();

  @override
  void paint(Canvas canvas, Size size) {
    final guideWidth = math.min(size.width * .78, size.height * 1.04);
    final guideHeight = guideWidth * .65;
    final guide = Rect.fromCenter(
      center: size.center(Offset.zero),
      width: guideWidth,
      height: guideHeight,
    );
    final frame = RRect.fromRectAndRadius(guide, const Radius.circular(14));
    canvas.drawPath(
      Path()
        ..fillType = PathFillType.evenOdd
        ..addRect(Offset.zero & size)
        ..addRRect(frame),
      Paint()..color = const Color(0x35000000),
    );
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6
      ..strokeJoin = StrokeJoin.round;
    line.color = const Color(0xbfffffff);
    canvas.drawRRect(frame, line);
    final corner = Offset(
      guide.left + guide.width * .14,
      guide.bottom - guide.height * .16,
    );
    final ray = math.min(guideWidth * .14, 28.0);
    line.strokeCap = StrokeCap.round;
    canvas.drawLine(corner, corner + Offset(ray, 0), line);
    canvas.drawLine(corner, corner + Offset(ray * .707, -ray * .707), line);
    canvas.drawArc(
      Rect.fromCircle(center: corner, radius: ray * .45),
      -math.pi / 4,
      math.pi / 4,
      false,
      line,
    );
  }

  @override
  bool shouldRepaint(covariant _AngleGuide oldDelegate) => false;
}
