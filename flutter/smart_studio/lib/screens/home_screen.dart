import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';
import 'package:responsive_framework/responsive_framework.dart';

import '../models/smart_task.dart';
import '../services/smart_server_service.dart';
import '../widgets/settings_modal.dart';

class SmartStudioScreen extends StatefulWidget {
  const SmartStudioScreen({
    super.key,
    required this.service,
    required this.onOpenViewer,
    required this.reducedMotion,
    required this.themeMode,
    this.onSignOut,
    this.onOpenScanner,
  });

  final SmartServerService service;
  final VoidCallback onOpenViewer;
  final VoidCallback? onOpenScanner;
  final VoidCallback? onSignOut;
  final ValueNotifier<bool> reducedMotion;
  final ValueNotifier<ThemeMode> themeMode;

  @override
  State<SmartStudioScreen> createState() => _SmartStudioScreenState();
}

class _SmartStudioScreenState extends State<SmartStudioScreen> {
  final _prompt = TextEditingController();
  final _form = GlobalKey<FormState>();
  late Stream<List<SmartTask>> _tasks;
  String _taskType = 'room_render';
  bool _submitting = false;
  String? _feedback;
  bool _submissionFailed = false;

  @override
  void initState() {
    super.initState();
    _tasks = widget.service.watchTasks();
  }

  @override
  void didUpdateWidget(SmartStudioScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.service != widget.service) {
      _tasks = widget.service.watchTasks();
    }
  }

  @override
  void dispose() {
    _prompt.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting || !_form.currentState!.validate()) return;
    final prompt = _prompt.text.trim();
    setState(() {
      _submitting = true;
      _feedback = null;
    });
    try {
      await widget.service.submitTask(taskType: _taskType, prompt: prompt);
      if (!mounted) return;
      if (_prompt.text.trim() == prompt) _prompt.clear();
      setState(() {
        _feedback = 'انرسل الطلب. النتيجة بتظهر هون لما تجهز.';
        _submissionFailed = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _feedback = 'ما تأكّد إرسال الطلب. تأكد من الاتصال وحاول مرة تانية.';
        _submissionFailed = true;
      });
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _refresh() async {
    try {
      await widget.service.refresh();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تعذّر تحديث المهام. جرّب مرة تانية.')),
      );
    }
  }

  Widget _compose(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      clipBehavior: Clip.antiAlias,
      margin: EdgeInsets.zero,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('مهمة جديدة', style: theme.textTheme.titleLarge),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                initialValue: _taskType,
                isExpanded: true,
                itemHeight: 52,
                decoration: const InputDecoration(labelText: 'نوع المهمة'),
                items: const [
                  DropdownMenuItem(
                    value: 'room_render',
                    child: Text('إنشاء صورة للغرفة'),
                  ),
                  DropdownMenuItem(
                    value: 'decor_suggestion',
                    child: Text('اقتراح ديكور مكتوب'),
                  ),
                ],
                onChanged: _submitting
                    ? null
                    : (kind) {
                        if (kind != null) setState(() => _taskType = kind);
                      },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _prompt,
                decoration: InputDecoration(
                  labelText: 'وصف الغرفة',
                  hintText: _taskType == 'room_render'
                      ? 'مثلاً صالون فاتح مع كنبة زيتونية وطاولة جوز…'
                      : 'مثلاً بدي توزيع أثاث لصالون صغير مع مساحة للمشي…',
                ),
                minLines: 3,
                maxLines: 6,
                maxLength: 2000,
                validator: (value) {
                  final length = value?.trim().runes.length ?? 0;
                  if (length == 0) return 'اكتب وصفاً للغرفة.';
                  if (length > 2000) return 'اختصر الوصف إلى 2000 حرف.';
                  return null;
                },
              ),
              const SizedBox(height: 4),
              FilledButton.icon(
                onPressed: _submitting ? null : _submit,
                icon: _submitting
                    ? const SizedBox.square(
                        dimension: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.auto_awesome_rounded),
                label: Text(_submitting ? 'جارٍ الإرسال…' : 'إرسال المهمة'),
              ),
              if (_feedback case final feedback?)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Semantics(
                    liveRegion: true,
                    child: Text(
                      feedback,
                      style: TextStyle(
                        color: _submissionFailed
                            ? theme.colorScheme.error
                            : theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _results(AsyncSnapshot<List<SmartTask>> snapshot) {
    final tasks = snapshot.data;
    if (snapshot.hasError && (tasks?.isEmpty ?? true)) {
      return _TaskNotice(
        icon: Icons.cloud_off_rounded,
        text: 'تعذّر تحميل المهام.',
        action: TextButton(
          onPressed: _refresh,
          child: const Text('إعادة المحاولة'),
        ),
      );
    }
    if (tasks == null) {
      return const Padding(
        padding: EdgeInsets.all(30),
        child: Center(
          child: CircularProgressIndicator(semanticsLabel: 'تحميل المهام'),
        ),
      );
    }
    if (tasks.isEmpty) {
      return const _TaskNotice(
        icon: Icons.inbox_outlined,
        text: 'لسّا ما عندك مهام. جرّب ترسل وصفاً لغرفتك.',
      );
    }
    final latestResult = tasks.indexWhere((task) => task.status == 'completed');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (snapshot.hasError)
          _TaskNotice(
            icon: Icons.sync_problem_rounded,
            text: 'النتائج المعروضة قد تحتاج تحديث.',
            action: TextButton(onPressed: _refresh, child: const Text('تحديث')),
          ),
        for (final (index, task) in tasks.indexed)
          Padding(
            key: ValueKey(task.id),
            padding: const EdgeInsets.only(bottom: 8),
            child: _TaskTile(
              task: task,
              service: widget.service,
              reducedMotion: widget.reducedMotion,
              initiallyOpen: index == latestResult,
            ),
          ),
      ],
    );
  }

  void _openSettings() => showStudioSettings(
    context,
    reducedMotion: widget.reducedMotion,
    themeMode: widget.themeMode,
  );

  @override
  Widget build(BuildContext context) => StreamBuilder<List<SmartTask>>(
    key: ObjectKey(widget.service),
    stream: _tasks,
    builder: _buildStudio,
  );

  Widget _buildStudio(
    BuildContext context,
    AsyncSnapshot<List<SmartTask>> snapshot,
  ) {
    final theme = Theme.of(context);
    final wide = ResponsiveBreakpoints.of(context).largerThan(MOBILE);
    final requests = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(child: Text('المهام', style: theme.textTheme.titleLarge)),
            IconButton(
              onPressed: _refresh,
              icon: const Icon(Icons.refresh_rounded),
              tooltip: 'تحديث المهام',
            ),
          ],
        ),
        _results(snapshot),
      ],
    );
    final content = RefreshIndicator(
      onRefresh: _refresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(wide ? 32 : 16, 20, wide ? 32 : 16, 24),
        children: [
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1080),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('استوديو مارك', style: theme.textTheme.headlineMedium),
                  const SizedBox(height: 8),
                  const Text(
                    'صمّم غرفتك، تابع النتائج، وعاين الأثاث ثلاثي الأبعاد.',
                  ),
                  if (widget.onOpenScanner case final openScanner?) ...[
                    const SizedBox(height: 14),
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: FilledButton.tonalIcon(
                        onPressed: openScanner,
                        icon: const Icon(Icons.document_scanner_outlined),
                        label: const Text('التقط قطعة أثاث وحوّلها إلى 3D'),
                      ),
                    ),
                  ],
                  const SizedBox(height: 22),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final composer = _compose(context);
                      return constraints.maxWidth >= 760
                          ? Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(flex: 4, child: composer),
                                const SizedBox(width: 22),
                                Expanded(flex: 5, child: requests),
                              ],
                            )
                          : Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                composer,
                                const SizedBox(height: 22),
                                requests,
                              ],
                            );
                    },
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            CircleAvatar(
              radius: 19,
              backgroundColor: Colors.white,
              child: SvgPicture.asset(
                'assets/mark-face.svg',
                width: 29,
                height: 29,
                excludeFromSemantics: true,
              ),
            ),
            const SizedBox(width: 8),
            const Flexible(
              child: Text('مارك روبوت', overflow: TextOverflow.ellipsis),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'الإعدادات',
            onPressed: _openSettings,
            icon: const Icon(Icons.settings_outlined),
          ),
          if (widget.onSignOut case final signOut?)
            IconButton(
              tooltip: 'تسجيل الخروج',
              onPressed: signOut,
              icon: const Icon(Icons.logout_rounded),
            ),
        ],
      ),
      body: wide
          ? Row(
              children: [
                NavigationRail(
                  selectedIndex: 0,
                  labelType: NavigationRailLabelType.all,
                  onDestinationSelected: (index) {
                    if (index == 1) widget.onOpenViewer();
                  },
                  destinations: const [
                    NavigationRailDestination(
                      icon: Icon(Icons.auto_awesome_outlined),
                      label: Text('المهام'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.view_in_ar_outlined),
                      label: Text('عارض الأثاث'),
                    ),
                  ],
                ),
                const VerticalDivider(width: 1),
                Expanded(child: content),
              ],
            )
          : content,
      bottomNavigationBar: wide
          ? null
          : SafeArea(
              minimum: const EdgeInsets.fromLTRB(16, 0, 16, 8),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(24),
                child: NavigationBar(
                  selectedIndex: 0,
                  height: 68,
                  onDestinationSelected: (index) {
                    if (index == 1) widget.onOpenViewer();
                  },
                  destinations: const [
                    NavigationDestination(
                      icon: Icon(Icons.auto_awesome_outlined),
                      label: 'المهام',
                    ),
                    NavigationDestination(
                      icon: Icon(Icons.view_in_ar_outlined),
                      label: 'عارض الأثاث',
                    ),
                  ],
                ),
              ),
            ),
    );
  }
}

class _TaskNotice extends StatelessWidget {
  const _TaskNotice({required this.icon, required this.text, this.action});
  final IconData icon;
  final String text;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 18),
    child: Row(
      children: [
        Icon(icon),
        const SizedBox(width: 12),
        Expanded(child: Text(text)),
        ?action,
      ],
    ),
  );
}

class _TaskTile extends StatefulWidget {
  const _TaskTile({
    required this.task,
    required this.service,
    required this.reducedMotion,
    required this.initiallyOpen,
  });
  final SmartTask task;
  final SmartServerService service;
  final ValueNotifier<bool> reducedMotion;
  final bool initiallyOpen;

  @override
  State<_TaskTile> createState() => _TaskTileState();
}

class _TaskTileState extends State<_TaskTile> {
  late bool _open = widget.initiallyOpen;

  @override
  void didUpdateWidget(_TaskTile oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.task.status != 'completed' &&
        widget.task.status == 'completed') {
      _open = true;
    }
  }

  @override
  Widget build(BuildContext context) {
    final task = widget.task;
    final (label, symbol) = switch (task.status) {
      'completed' => ('جاهزة', Icons.check_circle_outline_rounded),
      'failed' => ('تعذّرت', Icons.error_outline_rounded),
      'processing' || 'running' => ('عم تنفّذ', Icons.hourglass_top_rounded),
      _ => ('بالانتظار', Icons.schedule_rounded),
    };
    return Card(
      margin: EdgeInsets.zero,
      child: ListTile(
        leading: Icon(symbol),
        title: Text(task.prompt, maxLines: 2, overflow: TextOverflow.ellipsis),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(label),
            if (task.status == 'failed')
              if (task.errorMessage case final message?) Text(message),
            if (task.status == 'completed') ...[
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton.icon(
                  onPressed: () => setState(() => _open = !_open),
                  icon: Icon(
                    _open
                        ? Icons.expand_less_rounded
                        : Icons.expand_more_rounded,
                  ),
                  label: Text(_open ? 'إخفاء النتيجة' : 'عرض النتيجة'),
                ),
              ),
              if (_open)
                Padding(
                  padding: const EdgeInsets.only(top: 8, bottom: 4),
                  child: _TaskResult(
                    task: task,
                    service: widget.service,
                    reducedMotion: widget.reducedMotion,
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class _TaskResult extends StatefulWidget {
  const _TaskResult({
    required this.task,
    required this.service,
    required this.reducedMotion,
  });
  final SmartTask task;
  final SmartServerService service;
  final ValueNotifier<bool> reducedMotion;

  @override
  State<_TaskResult> createState() => _TaskResultState();
}

class _TaskResultState extends State<_TaskResult> {
  Future<String?>? _url;

  Future<String?> _load() => widget.service.resultUrl(widget.task);

  @override
  void initState() {
    super.initState();
    if (widget.task.resultText == null) _url = _load();
  }

  @override
  void didUpdateWidget(_TaskResult oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.task.outputUrl != widget.task.outputUrl ||
        oldWidget.task.resultText != widget.task.resultText ||
        oldWidget.service != widget.service) {
      _url = widget.task.resultText == null ? _load() : null;
    }
  }

  Widget _fade(Widget child) => ValueListenableBuilder<bool>(
    valueListenable: widget.reducedMotion,
    builder: (context, reduce, _) =>
        reduce || MediaQuery.disableAnimationsOf(context)
        ? child
        : child.animate().fadeIn(
            duration: const Duration(milliseconds: 220),
            curve: Curves.easeOutQuart,
          ),
  );

  @override
  Widget build(BuildContext context) {
    if (widget.task.resultText case final text?) {
      return _fade(SelectableText(text));
    }
    return FutureBuilder<String?>(
      future: _url,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const LinearProgressIndicator(semanticsLabel: 'تحميل النتيجة');
        }
        Widget retry() => TextButton(
          onPressed: () => setState(() => _url = _load()),
          child: const Text('أعد تحميل النتيجة'),
        );
        if (snapshot.data case final address?) {
          return _fade(
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.network(
                address,
                fit: BoxFit.contain,
                height: 280,
                semanticLabel: 'صورة الغرفة الناتجة عن المهمة',
                errorBuilder: (context, error, stack) => retry(),
              ),
            ),
          );
        }
        return retry();
      },
    );
  }
}
