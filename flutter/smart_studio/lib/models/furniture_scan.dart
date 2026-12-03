class FurnitureScan {
  const FurnitureScan({
    required this.id,
    required this.status,
    required this.createdAt,
    this.updatedAt,
    this.capturePath,
    this.modelPath,
    this.errorCode,
  });

  factory FurnitureScan.fromJson(Map<String, dynamic> row) => FurnitureScan(
    id: row['id'] as String,
    status: row['status'] as String,
    createdAt: DateTime.parse(row['created_at'] as String),
    updatedAt: DateTime.tryParse(row['updated_at']?.toString() ?? ''),
    capturePath: row['capture_path'] as String?,
    modelPath: row['model_path'] as String?,
    errorCode: row['error_code'] as String?,
  );

  final String id, status;
  final DateTime createdAt;
  final DateTime? updatedAt;
  final String? capturePath, modelPath, errorCode;
}
