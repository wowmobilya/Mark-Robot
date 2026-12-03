import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

class CadTools extends StatefulWidget {
  const CadTools({
    super.key,
    required this.title,
    required this.closeLabel,
    required this.rtl,
    required this.commands,
    required this.invoke,
    this.language = 'en',
  });
  final String title, closeLabel;
  final bool rtl;
  final String language;
  final Map<String, String> commands;
  final ValueChanged<String> invoke;
  static const icons = <String, IconData>{
    'select': Icons.near_me_outlined,
    'pan': Icons.pan_tool_outlined,
    'ruler': Icons.straighten,
    'sketcher': Icons.draw_outlined,
    'panel': Icons.crop_landscape,
    'rounded': Icons.rounded_corner,
    'capsule': Icons.stadium_outlined,
    'dEnd': Icons.chair_alt_outlined,
    'dBack': Icons.event_seat_outlined,
    'circle': Icons.circle_outlined,
    'fit': Icons.fit_screen_outlined,
    'undo': Icons.undo,
    'redo': Icons.redo,
  };
  @override
  State<CadTools> createState() => _CadToolsState();
}

class _CadToolsState extends State<CadTools> {
  final search = TextEditingController();
  final searchFocus = FocusNode();
  bool searching = false;

  static const searchLabels = {
    'ar': ['بحث عن أداة', 'لم نعثر على أداة مطابقة'],
    'en': ['Find a tool', 'No matching tools'],
    'tr': ['Araç ara', 'Eşleşen araç bulunamadı'],
    'fr': ['Rechercher un outil', 'Aucun outil correspondant'],
    'ru': ['Найти инструмент', 'Подходящих инструментов нет'],
  };

  void openSearch() {
    setState(() => searching = true);
    searchFocus.requestFocus();
  }

  void dismiss() {
    if (!searching) {
      widget.invoke('close');
      return;
    }
    setState(() {
      search.clear();
      searching = false;
    });
  }

  @override
  void dispose() {
    search.dispose();
    searchFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final copy =
        searchLabels[widget.language.split('-').first] ?? searchLabels['en']!;
    final query = search.text.trim().toLowerCase();
    final entries = widget.commands.entries.where(
      (entry) => entry.value.toLowerCase().contains(query),
    );
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xff205766),
        useMaterial3: true,
      ),
      darkTheme: ThemeData(
        colorSchemeSeed: const Color(0xff205766),
        brightness: Brightness.dark,
        useMaterial3: true,
      ),
      home: Directionality(
        textDirection: widget.rtl ? TextDirection.rtl : TextDirection.ltr,
        child: CallbackShortcuts(
          bindings: {
            const SingleActivator(LogicalKeyboardKey.escape): dismiss,
            const SingleActivator(LogicalKeyboardKey.keyF, control: true):
                openSearch,
            const SingleActivator(LogicalKeyboardKey.keyF, meta: true):
                openSearch,
          },
          child: Scaffold(
            appBar: AppBar(
              title: searching
                  ? TextField(
                      controller: search,
                      focusNode: searchFocus,
                      decoration: InputDecoration(hintText: copy[0]),
                      onChanged: (_) => setState(() {}),
                    )
                  : Text(widget.title),
              actions: [
                if (!searching)
                  IconButton(
                    icon: const Icon(Icons.search),
                    tooltip: copy[0],
                    onPressed: openSearch,
                  ),
                IconButton(
                  tooltip: widget.closeLabel,
                  icon: const Icon(Icons.close),
                  onPressed: dismiss,
                ),
              ],
            ),
            body: SafeArea(
              child: LayoutBuilder(
                builder: (context, bounds) {
                  final colors = Theme.of(context).colorScheme;
                  final wide =
                      bounds.maxWidth >= 540 &&
                      MediaQuery.textScalerOf(context).scale(16) <= 24;
                  final tileWidth =
                      (bounds.maxWidth - 24 - (wide ? 8 : 0)) / (wide ? 2 : 1);
                  return ListView(
                    padding: const EdgeInsetsDirectional.fromSTEB(
                      12,
                      4,
                      12,
                      12,
                    ),
                    children: [
                      if (entries.isEmpty)
                        Semantics(liveRegion: true, child: Text(copy[1])),
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        children: [
                          for (final entry in entries)
                            SizedBox(
                              width: tileWidth,
                              child: ListTile(
                                autofocus:
                                    !searching &&
                                    entry.key == widget.commands.keys.first,
                                minTileHeight: 48,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                tileColor: colors.surfaceContainerLow,
                                leading: Icon(
                                  CadTools.icons[entry.key] ??
                                      Icons.build_outlined,
                                  color: colors.primary,
                                ),
                                title: Text(entry.value),
                                onTap: () => widget.invoke(entry.key),
                              ),
                            ),
                        ],
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}
