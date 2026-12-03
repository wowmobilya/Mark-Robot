import 'package:material_ui/material_ui.dart';

class CadTools extends StatelessWidget {
  const CadTools({
    super.key,
    required this.title,
    required this.closeLabel,
    required this.rtl,
    required this.commands,
    required this.invoke,
  });
  final String title, closeLabel;
  final bool rtl;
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
  Widget build(BuildContext context) {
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
        textDirection: rtl ? TextDirection.rtl : TextDirection.ltr,
        child: Scaffold(
          appBar: AppBar(
            title: Text(title),
            actions: [
              IconButton(
                tooltip: closeLabel,
                icon: const Icon(Icons.close),
                onPressed: () => invoke('close'),
              ),
            ],
          ),
          body: SafeArea(
            child: ListView(
              padding: const EdgeInsetsDirectional.fromSTEB(12, 0, 12, 12),
              children: [
                for (final entry in commands.entries)
                  ListTile(
                    minTileHeight: 48,
                    leading: Icon(icons[entry.key] ?? Icons.build_outlined),
                    title: Text(entry.value),
                    onTap: () => invoke(entry.key),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
