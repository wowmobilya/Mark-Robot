import 'dart:async';

import 'package:cross_file/cross_file.dart';
import 'package:material_ui/material_ui.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../models/furniture_scan.dart';
import '../services/furniture_scanner_service.dart';
import 'furniture_capture.dart';

class FurnitureScannerScreen extends StatefulWidget {
  const FurnitureScannerScreen({
    super.key,
    required this.scanner,
    required this.onPreview,
  });

  final FurnitureScanner scanner;
  final Future<void> Function(BuildContext context, Uri url) onPreview;

  @override
  State<FurnitureScannerScreen> createState() => _FurnitureScannerScreenState();
}

class _FurnitureScannerScreenState extends State<FurnitureScannerScreen>
    with WidgetsBindingObserver {
  late final StreamSubscription<List<FurnitureScan>> _subscription;
  final _scans = <String, FurnitureScan>{};
  XFile? _photo;
  String? _requestId, _autoPreviewId, _message;
  bool _submitting = false,
      _opening = false,
      _loading = true,
      _readError = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _subscription = widget.scanner.watch().listen(
      (rows) {
        setState(() {
          for (final scan in rows) {
            _remember(scan);
          }
          _loading = _readError = false;
        });
        _tryAutoPreview();
      },
      onError: (Object _) {
        if (mounted) {
          setState(() {
            _loading = false;
            _readError = true;
          });
        }
      },
    );
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(widget.scanner.refresh());
      _tryAutoPreview();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(_subscription.cancel());
    super.dispose();
  }

  void _choose(XFile file) {
    if (_submitting) return;
    _photo = file;
    _requestId = widget.scanner.newRequestId();
    unawaited(_submit());
  }

  void _remember(FurnitureScan scan) {
    final previous = _scans[scan.id];
    if (previous?.updatedAt case final time?) {
      if (scan.updatedAt?.isBefore(time) == true) return;
    }
    _scans[scan.id] = scan;
  }

  Future<void> _submit() async {
    final photo = _photo, requestId = _requestId;
    if (photo == null || requestId == null || _submitting) return;
    setState(() {
      _submitting = true;
      _message = null;
    });
    try {
      final accepted = await widget.scanner.submit(photo, requestId);
      if (!mounted) return;
      setState(() {
        // A faster Realtime read may have already returned a later server state.
        _remember(accepted);
        _photo = null;
        _requestId = null;
        _autoPreviewId = accepted.id;
      });
      _tryAutoPreview();
    } on FurnitureCaptureException catch (error) {
      if (!mounted) return;
      setState(() {
        _photo = null;
        _requestId = null;
        _message = error.message;
      });
    } on PostgrestException catch (error) {
      if (!mounted) return;
      final unavailable = const [
        '42883',
        '42P01',
        'PGRST202',
        'PGRST205',
      ].contains(error.code);
      setState(
        () => _message = unavailable
            ? 'ماسح الأثاث بانتظار تفعيل السيرفر.'
            : 'تعذّر إرسال الصورة. تحقق من الاتصال والصلاحية ثم أعد المحاولة.',
      );
    } catch (_) {
      if (mounted) {
        setState(() => _message = 'تعذّر إرسال الصورة. يمكنك إعادة المحاولة.');
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  bool get _isForeground =>
      ModalRoute.of(context)?.isCurrent == true &&
      (WidgetsBinding.instance.lifecycleState == null ||
          WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed);

  void _tryAutoPreview() {
    if (!mounted || !_isForeground || _opening) return;
    final scan = _scans[_autoPreviewId];
    if (scan?.status == 'completed') {
      _autoPreviewId = null;
      unawaited(_open(scan!));
    } else if (scan?.status == 'failed') {
      _autoPreviewId = null;
    }
  }

  Future<void> _open(FurnitureScan scan) async {
    if (_opening) return;
    setState(() => _opening = true);
    try {
      final url = await widget.scanner.previewUrl(scan);
      if (!mounted) return;
      if (_isForeground) {
        await widget.onPreview(context, url);
      } else {
        _autoPreviewId ??= scan.id;
      }
    } catch (_) {
      if (mounted) {
        setState(() => _message = 'تعذّر فتح المجسم. جرّب فتحه مجددًا.');
      }
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  String _status(FurnitureScan scan) => switch (scan.status) {
    'queued' => 'بانتظار التحويل',
    'processing' => 'جارٍ بناء المجسم',
    'completed' => 'المجسم جاهز',
    'failed' => 'تعذّر بناء المجسم',
    _ => 'بانتظار الصورة',
  };

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final rows =
        _scans.values.where((scan) => scan.status != 'awaiting_upload').toList()
          ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return Scaffold(
      appBar: AppBar(title: const Text('التقاط الأثاث ثلاثي الأبعاد')),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 860),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  margin: EdgeInsets.zero,
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'صوّر القطعة كاملة',
                          style: theme.textTheme.titleLarge,
                        ),
                        const SizedBox(height: 6),
                        const Text(
                          'صوّرها من زاوية ٤٥° بإضاءة واضحة. بعد اختيار الصورة ترسلها مساحة مارك الخاصة إلى خدمة التحويل على Hugging Face لإنتاج مجسم تقريبي.',
                        ),
                        const SizedBox(height: 14),
                        FurnitureCapture(
                          enabled: !_submitting,
                          onPicked: _choose,
                        ),
                        if (_submitting) ...[
                          const SizedBox(height: 12),
                          const LinearProgressIndicator(
                            semanticsLabel: 'رفع صورة الأثاث',
                          ),
                          const Text('جارٍ رفع الصورة…'),
                        ],
                        if (_message case final text?)
                          Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: Semantics(
                              liveRegion: true,
                              child: Text(text),
                            ),
                          ),
                        if (_photo != null && !_submitting)
                          TextButton(
                            onPressed: _submit,
                            child: const Text('إعادة إرسال الصورة'),
                          ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 22),
                Text('مجسماتي', style: theme.textTheme.titleLarge),
                if (_readError)
                  ListTile(
                    title: const Text('تعذّر قراءة آخر حالة للمهام.'),
                    trailing: TextButton(
                      onPressed: widget.scanner.refresh,
                      child: const Text('تحديث'),
                    ),
                  )
                else if (_loading)
                  const Padding(
                    padding: EdgeInsets.all(12),
                    child: LinearProgressIndicator(
                      semanticsLabel: 'تحميل المجسمات',
                    ),
                  )
                else if (rows.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text('تظهر صورك المحوّلة هنا.'),
                  ),
                for (final scan in rows.take(24))
                  Card(
                    key: ValueKey(scan.id),
                    child: ListTile(
                      leading: Icon(
                        scan.status == 'completed'
                            ? Icons.view_in_ar_rounded
                            : Icons.photo_camera_outlined,
                      ),
                      title: Text(_status(scan)),
                      subtitle: Text(
                        MaterialLocalizations.of(context)
                            .formatShortDate(scan.createdAt.toLocal()),
                      ),
                      trailing: scan.status == 'completed'
                          ? TextButton(
                              onPressed: _opening ? null : () => _open(scan),
                              child: const Text('عاين'),
                            )
                          : null,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
