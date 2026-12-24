import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';
import '../models/nusachain_models.dart';
import 'local_prefs_service.dart';
import 'offline_attachment_store.dart';

/// Transactional SQLite store for crash-safe offline complaint queue & saved citizen tickets.
class OfflineQueueDb {
  static const int _schemaVersion = 1;
  static const String tableQueue = 'offline_aduan_queue';
  static const String tableTickets = 'saved_tickets';

  final DatabaseFactory? _factory;
  final String? _customPath;
  Database? _db;

  @visibleForTesting
  bool simulateInsertFailure = false;

  OfflineQueueDb({DatabaseFactory? factory, String? customPath})
      : _factory = factory,
        _customPath = customPath;

  bool get isSupported => !kIsWeb || _factory != null;

  bool get shouldCleanupOrphans => !kIsWeb;

  Future<Database> _open() async {
    if (_db != null && _db!.isOpen) return _db!;
    final dbFactory = _factory ?? databaseFactory;
    final String path;
    if (_customPath != null) {
      path = _customPath;
    } else {
      final dir = await dbFactory.getDatabasesPath();
      path = p.join(dir, 'nusachain_offline.db');
    }

    _db = await dbFactory.openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: _schemaVersion,
        onCreate: (db, version) async {
          await db.execute('''
            CREATE TABLE $tableQueue (
              client_submission_id TEXT PRIMARY KEY,
              payload_json TEXT NOT NULL,
              foto_path TEXT,
              foto_nama TEXT,
              foto_sha256 TEXT,
              requires_photo INTEGER NOT NULL DEFAULT 0,
              status TEXT NOT NULL,
              last_error TEXT,
              retry_count INTEGER NOT NULL DEFAULT 0,
              next_retry_at_iso TEXT,
              created_at_iso TEXT NOT NULL
            )
          ''');
          await db.execute('''
            CREATE TABLE $tableTickets (
              kode_tiket TEXT PRIMARY KEY,
              tracking_token TEXT NOT NULL,
              client_submission_id TEXT,
              wilayah TEXT NOT NULL,
              nama_komoditas TEXT NOT NULL,
              lokasi_pasar TEXT NOT NULL,
              harga_dilaporkan INTEGER NOT NULL,
              het_acuan INTEGER,
              status_acuan TEXT NOT NULL,
              status_verifikasi TEXT NOT NULL,
              ringkasan_publik TEXT,
              alasan_penolakan TEXT,
              has_foto INTEGER NOT NULL DEFAULT 0,
              updated_at_iso TEXT NOT NULL
            )
          ''');
        },
      ),
    );
    return _db!;
  }

  Future<void> close() async {
    if (_db != null && _db!.isOpen) {
      await _db!.close();
    }
    _db = null;
  }

  Future<void> upsertQueueItem(OfflineAduanItem item) async {
    if (simulateInsertFailure) {
      throw const OfflineStorageException('Simulasi kegagalan transaksi database lokal.');
    }
    final db = await _open();
    await db.transaction((txn) async {
      await txn.insert(
        tableQueue,
        item.toDbRow(),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    });
  }

  Future<List<OfflineAduanItem>> getAllQueueItems() async {
    final db = await _open();
    final rows = await db.query(tableQueue, orderBy: 'created_at_iso DESC');
    return rows.map(OfflineAduanItem.fromDbRow).toList();
  }

  Future<OfflineAduanItem?> getQueueItem(String clientSubmissionId) async {
    final db = await _open();
    final rows = await db.query(
      tableQueue,
      where: 'client_submission_id = ?',
      whereArgs: [clientSubmissionId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return OfflineAduanItem.fromDbRow(rows.first);
  }

  Future<void> updateQueueItem(OfflineAduanItem item) async {
    final db = await _open();
    await db.transaction((txn) async {
      await txn.update(
        tableQueue,
        item.toDbRow(),
        where: 'client_submission_id = ?',
        whereArgs: [item.clientSubmissionId],
      );
    });
  }

  Future<void> deleteQueueItem(String clientSubmissionId) async {
    final db = await _open();
    await db.transaction((txn) async {
      await txn.delete(
        tableQueue,
        where: 'client_submission_id = ?',
        whereArgs: [clientSubmissionId],
      );
    });
  }

  Future<void> confirmDelivery(SavedTicket ticket) async {
    if (ticket.trackingToken.isEmpty) throw StateError('Token tiket belum tersedia');
    final db = await _open();
    await db.transaction((txn) async {
      await txn.insert(tableTickets, ticket.toDbRow(),
          conflictAlgorithm: ConflictAlgorithm.replace);
      await txn.delete(tableQueue, where: 'client_submission_id = ?',
          whereArgs: [ticket.clientSubmissionId]);
    });
  }

  Future<void> upsertSavedTicket(SavedTicket ticket) async {
    final db = await _open();
    await db.transaction((txn) async {
      await txn.insert(
        tableTickets,
        ticket.toDbRow(),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    });
  }

  Future<List<SavedTicket>> getSavedTickets() async {
    final db = await _open();
    final rows = await db.query(tableTickets, orderBy: 'updated_at_iso DESC');
    return rows.map(SavedTicket.fromDbRow).toList();
  }

  /// Idempotently migrate legacy SharedPreferences queue items (Base64 and/or path)
  /// into transactional SQLite. Clears legacy SharedPreferences key ONLY after
  /// every item and attachment copy is verified in SQLite.
  Future<({int migrated, bool clearedLegacy, String? error})> migrateFromLegacyPrefs() async {
    final legacyItems = await LocalPrefsService.ambilAntreanAduan();
    if (legacyItems.isEmpty) {
      return (migrated: 0, clearedLegacy: false, error: null);
    }

    final converted = <OfflineAduanItem>[];
    for (final raw in legacyItems) {
      try {
        final item = OfflineAduanItem.fromStorageJson(raw);
        if (item.clientSubmissionId.trim().isEmpty) {
          throw const OfflineStorageException('Item antrean lama tidak memiliki ID pengiriman.');
        }

        String? finalPath = item.fotoPath;
        String? sha256Hex = item.fotoSha256;
        final needsPhoto = (item.fotoPath != null && item.fotoPath!.isNotEmpty) ||
            (item.fotoBase64 != null && item.fotoBase64!.isNotEmpty);

        if ((finalPath == null || finalPath.isEmpty) &&
            item.fotoBase64 != null &&
            item.fotoBase64!.isNotEmpty) {
          final bytes = base64Decode(item.fotoBase64!);
          final saved = await OfflineAttachmentStore.saveBytesStrict(
            item.clientSubmissionId,
            item.fotoNama ?? 'bukti_harga.jpg',
            bytes,
          );
          finalPath = saved.path;
          sha256Hex = saved.sha256Hex;
        } else if (finalPath != null && finalPath.isNotEmpty && sha256Hex == null) {
          final check = await OfflineAttachmentStore.readAndVerify(finalPath);
          if (!check.missingOrCorrupt) {
            sha256Hex = check.sha256Hex;
          }
        }

        converted.add(
          item.copyWith(
            fotoPath: finalPath,
            fotoSha256: sha256Hex,
            requiresPhoto: needsPhoto,
            clearBase64: true,
          ),
        );
      } catch (e) {
        // Keep legacy SharedPreferences key completely intact so next launch retries safely.
        return (migrated: 0, clearedLegacy: false, error: e.toString());
      }
    }

    final db = await _open();
    try {
      await db.transaction((txn) async {
        for (final item in converted) {
          await txn.insert(
            tableQueue,
            item.toDbRow(),
            conflictAlgorithm: ConflictAlgorithm.ignore,
          );
        }
      });

      // Verify every migrated client_submission_id exists in SQLite before deleting legacy key.
      for (final item in converted) {
        final rows = await db.query(
          tableQueue,
          columns: ['client_submission_id'],
          where: 'client_submission_id = ?',
          whereArgs: [item.clientSubmissionId],
          limit: 1,
        );
        if (rows.isEmpty) {
          return (
            migrated: 0,
            clearedLegacy: false,
            error: 'Verifikasi migrasi gagal untuk ${item.clientSubmissionId}.',
          );
        }
      }

      await LocalPrefsService.hapusAntreanAduanLama();
      return (migrated: converted.length, clearedLegacy: true, error: null);
    } catch (e) {
      return (migrated: 0, clearedLegacy: false, error: e.toString());
    }
  }
}
