import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class LocalPrefsService {
  static const String _keyBaseUrl = 'api_base_url';
  static const String _keyKawasan = 'selected_kawasan';
  static const String _keyNamaPelapor = 'nama_pelapor';
  static const String _keyNoTelepon = 'no_telepon_pelapor';
  static const String _keyOnboardingSelesai = 'onboarding_selesai';
  static const String _keyLastSyncedAt = 'last_synced_at';
  static const String _keyOfflineQueue = 'offline_aduan_queue';

  static Future<void> simpanBaseUrl(String url) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyBaseUrl, url.trim());
    } catch (_) {}
  }

  static Future<String?> ambilBaseUrl() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = prefs.getString(_keyBaseUrl)?.trim();
      return (value == null || value.isEmpty) ? null : value;
    } catch (_) {
      return null;
    }
  }

  static Future<void> simpanKawasan(String kawasan) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyKawasan, kawasan.trim());
    } catch (_) {}
  }

  static Future<String?> ambilKawasan() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = prefs.getString(_keyKawasan)?.trim();
      return (value == null || value.isEmpty) ? null : value;
    } catch (_) {
      return null;
    }
  }

  static Future<void> simpanNamaPelapor(String nama) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyNamaPelapor, nama.trim());
    } catch (_) {}
  }

  static Future<String?> ambilNamaPelapor() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = prefs.getString(_keyNamaPelapor)?.trim();
      return (value == null || value.isEmpty) ? null : value;
    } catch (_) {
      return null;
    }
  }

  static Future<void> simpanNoTelepon(String telp) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyNoTelepon, telp.trim());
    } catch (_) {}
  }

  static Future<String?> ambilNoTelepon() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = prefs.getString(_keyNoTelepon)?.trim();
      return (value == null || value.isEmpty) ? null : value;
    } catch (_) {
      return null;
    }
  }

  static Future<void> setSudahOnboarding(bool value) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyOnboardingSelesai, value);
    } catch (_) {}
  }

  static Future<bool> sudahOnboarding() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_keyOnboardingSelesai) ?? false;
    } catch (_) {
      return false;
    }
  }

  // --- Offline-first cache ---
  static Future<void> simpanCache(String key, String rawJson) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('cache_$key', rawJson);
    } catch (_) {}
  }

  static Future<String?> ambilCache(String key) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = prefs.getString('cache_$key');
      return (value == null || value.isEmpty) ? null : value;
    } catch (_) {
      return null;
    }
  }

  static Future<void> simpanLastSyncedAt(DateTime dt) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyLastSyncedAt, dt.toIso8601String());
    } catch (_) {}
  }

  static Future<DateTime?> ambilLastSyncedAt() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_keyLastSyncedAt);
      return raw == null ? null : DateTime.tryParse(raw);
    } catch (_) {
      return null;
    }
  }

  static Future<void> simpanLastSyncedSource(String source, DateTime dt) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('last_synced_$source', dt.toIso8601String());
    } catch (_) {}
  }

  static Future<DateTime?> ambilLastSyncedSource(String source) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('last_synced_$source');
      return raw == null ? null : DateTime.tryParse(raw);
    } catch (_) {
      return null;
    }
  }

  // --- Persistent offline complaint queue ---
  static Future<void> simpanAntreanAduan(List<Map<String, dynamic>> items) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyOfflineQueue, jsonEncode(items));
    } catch (_) {}
  }

  static Future<List<Map<String, dynamic>>> ambilAntreanAduan() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_keyOfflineQueue);
      if (raw == null || raw.isEmpty) return [];
      final decoded = jsonDecode(raw);
      if (decoded is! List) return [];
      return decoded
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    } catch (_) {
      return [];
    }
  }

  static Future<void> hapusAntreanAduanLama() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_keyOfflineQueue);
    } catch (_) {}
  }

  static Future<void> hapusPreferensi() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_keyBaseUrl);
      await prefs.remove(_keyKawasan);
      await prefs.remove(_keyNamaPelapor);
      await prefs.remove(_keyNoTelepon);
      await prefs.remove(_keyOnboardingSelesai);
      await prefs.remove(_keyLastSyncedAt);
      await prefs.remove(_keyOfflineQueue);
    } catch (_) {}
  }
}
