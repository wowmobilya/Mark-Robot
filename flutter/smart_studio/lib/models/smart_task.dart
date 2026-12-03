class SmartTask {
  const SmartTask({
    required this.id,
    required this.taskType,
    required this.prompt,
    required this.status,
    required this.createdAt,
    this.outputUrl,
    this.resultText,
    this.errorMessage,
  });

  factory SmartTask.fromJson(Map<String, dynamic> json) {
    final input = json['input_data'] as Map<String, dynamic>;
    return SmartTask(
      id: json['id'] as String,
      taskType: json['task_type'] as String,
      prompt: input['prompt'] as String,
      status: json['status'] as String,
      createdAt: DateTime.parse(json['created_at'] as String),
      outputUrl: json['output_url'] as String?,
      resultText: json['output_text'] as String?,
      errorMessage: switch (json['error_code']) {
        null => null,
        'PROVIDER_UNAVAILABLE' ||
        'PROVIDER_LIMIT' => 'خدمة التصميم غير متاحة حاليًا. جرّب لاحقًا.',
        'PROVIDER_CREDITS' => 'اكتمل رصيد مزوّد التصميم.',
        'PROVIDER_ACCESS' => 'صلاحية مزوّد التصميم تحتاج مراجعة الإدارة.',
        _ => 'تعذّر إكمال التصميم. جرّب طلبًا جديدًا.',
      },
    );
  }

  final String id;
  final String taskType;
  final String prompt;
  final String status;
  final DateTime createdAt;
  final String? outputUrl;
  final String? resultText;
  final String? errorMessage;
}
