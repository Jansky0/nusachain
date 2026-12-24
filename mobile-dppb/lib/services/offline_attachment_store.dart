import 'dart:io';
import 'package:crypto/crypto.dart';
import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

class OfflineStorageException implements Exception {
  final String message;
  const OfflineStorageException(this.message);

  @override
  String toString() => 'OfflineStorageException: $message';
}

class OfflineAttachmentReadResult {
  final Uint8List? bytes;
  final String? sha256Hex;
  final bool missingOrCorrupt;
  final String? error;

  const OfflineAttachmentReadResult({
    this.bytes,
    this.sha256Hex,
    this.missingOrCorrupt = false,
    this.error,
  });
}

class OfflineAttachmentStore {
  @visibleForTesting
  static Directory? testDirectoryOverride;

  static bool get hasDirectoryOverride => testDirectoryOverride != null;

  @visibleForTesting
  static bool simulateWriteFailure = false;

  static String computeSha256(Uint8List bytes) {
    return sha256.convert(bytes).toString();
  }

  static Future<Directory?> _dir() async {
    if (testDirectoryOverride != null) {
      if (!await testDirectoryOverride!.exists()) {
        await testDirectoryOverride!.create(recursive: true);
      }
      return testDirectoryOverride;
    }
    if (kIsWeb) return null;
    try {
      final supportDir = await getApplicationSupportDirectory();
      final folder = Directory(p.join(supportDir.path, 'offline_attachments'));
      if (!await folder.exists()) {
        await folder.create(recursive: true);
      }
      return folder;
    } catch (e) {
      throw OfflineStorageException('Tidak dapat mengakses penyimpanan privat perangkat: $e');
    }
  }

  /// Atomically save photo bytes via temp file + size/hash check + rename.
  /// Throws [OfflineStorageException] on failure instead of swallowing errors.
  static Future<({String path, String sha256Hex})> saveBytesStrict(
    String clientSubmissionId,
    String filename,
    Uint8List bytes,
  ) async {
    if (simulateWriteFailure) {
      throw const OfflineStorageException('Ruang penyimpanan penuh atau gagal menulis file lampiran.');
    }

    final folder = await _dir();
    if (folder == null) {
      throw const OfflineStorageException('Penyimpanan file privat tidak tersedia pada platform ini.');
    }

    final safeName = filename.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
    final safeId = clientSubmissionId.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
    final finalPath = p.join(folder.path, '${safeId}_$safeName');
    final tempPath = '$finalPath.tmp';
    final tempFile = File(tempPath);
    final finalFile = File(finalPath);
    final expectedHash = computeSha256(bytes);

    try {
      await tempFile.writeAsBytes(bytes, flush: true);
      final stat = await tempFile.stat();
      if (stat.size != bytes.length) {
        if (await tempFile.exists()) await tempFile.delete();
        throw const OfflineStorageException('Ukuran file lampiran tidak sesuai setelah penulisan.');
      }

      final writtenBytes = await tempFile.readAsBytes();
      final actualHash = computeSha256(writtenBytes);
      if (actualHash != expectedHash) {
        if (await tempFile.exists()) await tempFile.delete();
        throw const OfflineStorageException('Verifikasi integritas file lampiran gagal.');
      }

      if (await finalFile.exists()) {
        await finalFile.delete();
      }
      await tempFile.rename(finalPath);
      return (path: finalPath, sha256Hex: expectedHash);
    } on OfflineStorageException {
      rethrow;
    } catch (e) {
      try {
        if (await tempFile.exists()) await tempFile.delete();
      } catch (_) {}
      throw OfflineStorageException('Gagal menyimpan file bukti secara aman: $e');
    }
  }

  /// Convenience wrapper returning null when platform is Web.
  static Future<String?> saveBytes(
    String clientSubmissionId,
    String filename,
    Uint8List bytes,
  ) async {
    if (kIsWeb && testDirectoryOverride == null) return null;
    final saved = await saveBytesStrict(clientSubmissionId, filename, bytes);
    return saved.path;
  }

  static Future<OfflineAttachmentReadResult> readAndVerify(
    String? path, {
    String? expectedSha256,
  }) async {
    if (kIsWeb && testDirectoryOverride == null) {
      return const OfflineAttachmentReadResult(
        missingOrCorrupt: true,
        error: 'Penyimpanan file lokal tidak tersedia pada Web.',
      );
    }
    if (path == null || path.trim().isEmpty) {
      return const OfflineAttachmentReadResult(
        missingOrCorrupt: true,
        error: 'Lokasi file lampiran tidak ditemukan.',
      );
    }

    try {
      final file = File(path);
      if (!await file.exists()) {
        return const OfflineAttachmentReadResult(
          missingOrCorrupt: true,
          error: 'File foto bukti sudah tidak ada di perangkat.',
        );
      }
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty) {
        return const OfflineAttachmentReadResult(
          missingOrCorrupt: true,
          error: 'File foto bukti kosong atau rusak.',
        );
      }
      final actualHash = computeSha256(bytes);
      if (expectedSha256 != null &&
          expectedSha256.isNotEmpty &&
          actualHash != expectedSha256) {
        return const OfflineAttachmentReadResult(
          missingOrCorrupt: true,
          error: 'Integritas file foto bukti tidak cocok (mungkin rusak).',
        );
      }
      return OfflineAttachmentReadResult(bytes: bytes, sha256Hex: actualHash);
    } catch (e) {
      return OfflineAttachmentReadResult(
        missingOrCorrupt: true,
        error: 'Gagal membaca file foto bukti: $e',
      );
    }
  }

  static Future<Uint8List?> readBytes(String path) async {
    final res = await readAndVerify(path);
    return res.bytes;
  }

  static Future<void> deleteFile(String? path) async {
    if ((kIsWeb && testDirectoryOverride == null) || path == null || path.isEmpty) {
      return;
    }
    try {
      final file = File(path);
      if (await file.exists()) {
        await file.delete();
      }
    } catch (_) {}
  }

  /// Remove orphaned files left behind if app crashed between file write and DB insert.
  static Future<int> cleanupOrphanFiles(Set<String> activePaths) async {
    if (kIsWeb && testDirectoryOverride == null) return 0;
    try {
      final folder = await _dir();
      if (folder == null || !await folder.exists()) return 0;
      var removed = 0;
      await for (final entity in folder.list()) {
        if (entity is! File) continue;
        final normalized = p.normalize(entity.path);
        if (normalized.endsWith('.tmp')) {
          await entity.delete();
          removed++;
          continue;
        }
        if (!activePaths.contains(normalized) && !activePaths.contains(entity.path)) {
          await entity.delete();
          removed++;
        }
      }
      return removed;
    } catch (_) {
      return 0;
    }
  }
}
