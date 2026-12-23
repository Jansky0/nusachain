import 'package:shared_preferences/shared_preferences.dart';

class LocalPrefsService {
  static const String _keyBaseUrl = 'api_base_url';
  static const String _keyKawasan = 'selected_kawasan';
  static const String _keyNamaPelapor = 'nama_pelapor';

  static Future<void> simpanBaseUrl(String url) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyBaseUrl, url.trim());
    } catch (_) {
      // Ignore plugin errors in unsupported/test environments.
    }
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
    } catch (_) {
      // Ignore plugin errors in unsupported/test environments.
    }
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
    } catch (_) {
      // Ignore plugin errors in unsupported/test environments.
    }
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

  static Future<void> hapusPreferensi() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_keyBaseUrl);
      await prefs.remove(_keyKawasan);
      await prefs.remove(_keyNamaPelapor);
    } catch (_) {
      // Ignore plugin errors in unsupported/test environments.
    }
  }
}
