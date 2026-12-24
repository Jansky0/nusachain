import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

class OfflineAttachmentStore {
  static Future<Directory?> _dir() async {
    if (kIsWeb) return null;
    try {
      final supportDir = await getApplicationSupportDirectory();
      final folder = Directory('${supportDir.path}/offline_attachments');
      if (!await folder.exists()) {
        await folder.create(recursive: true);
      }
      return folder;
    } catch (_) {
      return null;
    }
  }

  /// Save photo bytes into private app support directory and verify copy size.
  static Future<String?> saveBytes(
    String clientSubmissionId,
    String filename,
    Uint8List bytes,
  ) async {
    final folder = await _dir();
    if (folder == null) return null;
    try {
      final safeName = filename.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
      final safeId = clientSubmissionId.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
      final file = File('${folder.path}/${safeId}_$safeName');
      await file.writeAsBytes(bytes, flush: true);
      final stat = await file.stat();
      if (stat.size != bytes.length) {
        await file.delete();
        return null;
      }
      return file.path;
    } catch (_) {
      return null;
    }
  }

  static Future<Uint8List?> readBytes(String path) async {
    if (kIsWeb || path.isEmpty) return null;
    try {
      final file = File(path);
      if (!await file.exists()) return null;
      return await file.readAsBytes();
    } catch (_) {
      return null;
    }
  }

  static Future<void> deleteFile(String? path) async {
    if (kIsWeb || path == null || path.isEmpty) return;
    try {
      final file = File(path);
      if (await file.exists()) {
        await file.delete();
      }
    } catch (_) {}
  }
}
