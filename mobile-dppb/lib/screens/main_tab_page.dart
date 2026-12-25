import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/local_prefs_service.dart';
import '../theme/app_theme.dart';
import '../widgets/nusachain_logo.dart';
import 'beranda_page.dart';
import 'berita_page.dart';
import 'harga_page.dart';
import 'lapor_page.dart';
import 'logistik_page.dart';

class MainTabPage extends StatefulWidget {
  final ApiService? apiService;
  final String initialRegion;

  const MainTabPage({
    super.key,
    this.apiService,
    this.initialRegion = 'Semua Wilayah',
  });

  @override
  State<MainTabPage> createState() => _MainTabPageState();
}

class _MainTabPageState extends State<MainTabPage> {
  late final ApiService _api;
  int _currentIndex = 0;
  String _selectedRegion = 'Semua Wilayah';

  // Cross-tab prefill state (Harga -> Lapor)
  String? _prefillKomoditas;
  String? _prefillWilayah;
  int _prefillTick = 0;

  static const List<String> _regions = [
    'Semua Wilayah',
    'Kawasan Barat',
    'Kawasan Tengah',
    'Kawasan Timur',
  ];

  @override
  void initState() {
    super.initState();
    _selectedRegion = _regions.contains(widget.initialRegion)
        ? widget.initialRegion
        : 'Semua Wilayah';
    _api = widget.apiService ?? ApiService();
    _api.addListener(_onApiChanged);
    if (widget.apiService == null) {
      _initApp();
    }
  }

  Future<void> _initApp() async {
    final savedKawasan = await _api.loadSavedPreferences();
    if (!mounted) return;
    if (savedKawasan != null && _regions.contains(savedKawasan)) {
      setState(() => _selectedRegion = savedKawasan);
    }
    await _api.refreshAll(
      kawasan: _selectedRegion == 'Semua Wilayah' ? '' : _selectedRegion,
    );
  }

  @override
  void dispose() {
    _api.removeListener(_onApiChanged);
    if (widget.apiService == null) {
      _api.dispose();
    }
    super.dispose();
  }

  void _onApiChanged() {
    if (mounted) {
      setState(() {});
    }
  }

  void _jumpToLaporWithPrefill({
    required String komoditas,
    required String wilayah,
  }) {
    setState(() {
      _prefillKomoditas = komoditas;
      _prefillWilayah = wilayah;
      _prefillTick++;
      _currentIndex = 4;
    });
  }

  void _showNotificationsSheet() {
    final summary = _api.summary;
    final kritisItems =
        _api.komoditas.where((k) => k.statusStok == 'Kritis').toList();
    final recentBerita = _api.beritas.take(2).toList();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return DraggableScrollableSheet(
          initialChildSize: 0.62,
          minChildSize: 0.4,
          maxChildSize: 0.88,
          expand: false,
          builder: (context, controller) {
            return Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 14, 16, 10),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.notifications_active_outlined,
                              color: AppTheme.primary),
                          SizedBox(width: 8),
                          Text(
                            'Peringatan Dini & Aktivitas',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                      IconButton(
                        onPressed: () => Navigator.pop(context),
                        icon: const Icon(Icons.close),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1, color: AppTheme.border),
                Expanded(
                  child: ListView(
                    controller: controller,
                    padding: const EdgeInsets.all(16),
                    children: [
                      if (summary != null)
                        _NotificationTile(
                          icon: Icons.tsunami,
                          color: AppTheme.warning,
                          bg: AppTheme.warningSoft,
                          title: summary.ewsTitle,
                          subtitle: summary.ewsDescription,
                          tag: 'Info Pasokan',
                          onTap: () {
                            Navigator.pop(context);
                            setState(() => _currentIndex = 1);
                          },
                        ),
                      ...kritisItems.map(
                        (item) => _NotificationTile(
                          icon: Icons.warning_amber_rounded,
                          color: AppTheme.danger,
                          bg: AppTheme.dangerSoft,
                          title:
                              'Stok Kritis: ${item.namaKomoditas} (${item.wilayah})',
                          subtitle:
                              'Harga pasar ${item.hargaPasar} (${item.ketahananHari} hari stok tersisa).',
                          tag: 'Harga & Stok',
                          onTap: () {
                            Navigator.pop(context);
                            setState(() => _currentIndex = 2);
                          },
                        ),
                      ),
                      ...recentBerita.map(
                        (b) => _NotificationTile(
                          icon: Icons.verified_outlined,
                          color: AppTheme.success,
                          bg: AppTheme.successSoft,
                          title: b.judul,
                          subtitle: '${b.kategori} · ${b.wilayah}',
                          tag: 'Hasil Laporan',
                          onTap: () {
                            Navigator.pop(context);
                            setState(() => _currentIndex = 3);
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        );
      },
    );
  }

  void _showServerSettings() {
    final controller = TextEditingController(text: _api.baseUrl);
    final isLive = !_api.isOffline;
    final syncedTime = _api.lastSyncedAt != null
        ? '${_api.lastSyncedAt!.hour.toString().padLeft(2, '0')}:${_api.lastSyncedAt!.minute.toString().padLeft(2, '0')}:${_api.lastSyncedAt!.second.toString().padLeft(2, '0')}'
        : null;

    showDialog<void>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Pengaturan Server API'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: isLive ? AppTheme.successSoft : AppTheme.warningSoft,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(
                            isLive ? Icons.check_circle_outline : Icons.cloud_off,
                            size: 16,
                            color: isLive ? AppTheme.success : AppTheme.warning,
                          ),
                          const SizedBox(width: 6),
                          Flexible(
                            child: Text(
                              isLive
                                  ? 'Terhubung ke Laravel API'
                                  : 'Mode Offline Fallback',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: isLive ? AppTheme.success : AppTheme.warning,
                              ),
                            ),
                          ),
                        ],
                      ),
                      if (isLive && syncedTime != null) ...[
                        const SizedBox(height: 3),
                        Text(
                          'Sinkron terakhir: $syncedTime',
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ] else if (!isLive && _api.lastError != null) ...[
                        const SizedBox(height: 3),
                        Text(
                          _api.lastError!,
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: controller,
                  decoration: const InputDecoration(
                    labelText: 'Base URL Laravel (/api/v1)',
                    hintText: 'http://127.0.0.1:8000/api/v1',
                  ),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Preset Cepat:',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textSecondary,
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    ActionChip(
                      label: const Text('Lokal / Web', style: TextStyle(fontSize: 11.5)),
                      onPressed: () {
                        setDialogState(() {
                          controller.text = 'http://127.0.0.1:8000/api/v1';
                        });
                      },
                    ),
                    ActionChip(
                      label: const Text('Emulator Android', style: TextStyle(fontSize: 11.5)),
                      onPressed: () {
                        setDialogState(() {
                          controller.text = 'http://10.0.2.2:8000/api/v1';
                        });
                      },
                    ),
                    ActionChip(
                      label: const Text('VPS Kampus', style: TextStyle(fontSize: 11.5)),
                      onPressed: () {
                        setDialogState(() {
                          controller.text = 'https://nusachain.sikc.my.id/api/v1';
                        });
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                const Text(
                  'Untuk HP fisik di Wi-Fi sama, pakai http://<IP-Laptop>:8000/api/v1',
                  style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: () {
                _api.updateBaseUrl(controller.text);
                Navigator.pop(context);
              },
              child: const Text('Simpan & Muat Ulang'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).width < 400;
    final titles = compact ? ['NusaChain', 'Kapal', 'Harga', 'Berita', 'Lapor Harga'] : [
      'NusaChain',
      'Jadwal & Status Kapal',
      'Pantau Harga & HET',
      'Berita & Tindak Lanjut',
      'Lapor Lonjakan Harga',
    ];

    final unreadCount = 1 +
        _api.komoditas.where((k) => k.statusStok == 'Kritis').length;

    final pages = [
      BerandaPage(
        api: _api,
        selectedRegion: _selectedRegion,
        regions: _regions,
        onRegionChanged: (region) {
          setState(() => _selectedRegion = region);
          LocalPrefsService.simpanKawasan(region);
          _api.refreshAll(kawasan: region == 'Semua Wilayah' ? '' : region);
        },
        onNavigateTab: (index) => setState(() => _currentIndex = index),
      ),
      LogistikPage(
        api: _api,
        selectedRegion: _selectedRegion,
      ),
      HargaPage(
        api: _api,
        selectedRegion: _selectedRegion,
        onReportPrice: _jumpToLaporWithPrefill,
      ),
      BeritaPage(
        api: _api,
        selectedRegion: _selectedRegion,
      ),
      LaporPage(
        api: _api,
        selectedRegion: _selectedRegion,
        prefillKomoditas: _prefillKomoditas,
        prefillWilayah: _prefillWilayah,
        prefillTick: _prefillTick,
        onGoHome: () => setState(() => _currentIndex = 0),
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            if (!compact) ...[
              const NusaChainLogo(size: 32, showShadow: false),
              const SizedBox(width: 10),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    titles[_currentIndex],
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 16.5,
                      fontWeight: FontWeight.w800,
                      color: AppTheme.textPrimary,
                    ),
                  ),
                  Text(
                    _selectedRegion,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                      color: AppTheme.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          Container(
            margin: const EdgeInsets.symmetric(vertical: 14),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: _api.isOffline ? AppTheme.warningSoft : AppTheme.successSoft,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _api.isOffline ? AppTheme.warning : AppTheme.success,
                  ),
                ),
                const SizedBox(width: 5),
                Text(
                  _api.isOffline ? 'Offline' : 'Terhubung',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: _api.isOffline ? AppTheme.warning : AppTheme.success,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Notifikasi & Peringatan',
            onPressed: _showNotificationsSheet,
            icon: Badge(
              label: Text('$unreadCount'),
              isLabelVisible: unreadCount > 0,
              child: const Icon(Icons.notifications_outlined),
            ),
          ),
          if (!kReleaseMode)
            IconButton(
              tooltip: 'Pengaturan Server API (Mode Dev)',
              onPressed: _showServerSettings,
              icon: const Icon(Icons.settings_outlined),
            ),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppTheme.border),
        ),
      ),
      body: Column(
        children: [
          if (_api.isOffline || _api.pendingQueue.isNotEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              color: _api.pendingQueue.isNotEmpty
                  ? AppTheme.warningSoft
                  : const Color(0xFFF1F5F9),
              child: Row(
                children: [
                  Icon(
                    _api.isOffline ? Icons.cloud_off_outlined : Icons.sync_outlined,
                    size: 16,
                    color: AppTheme.textPrimary,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _api.pendingQueue.isNotEmpty
                          ? '${_api.pendingQueue.length} laporan menunggu dikirim ulang.'
                          : (_api.lastSyncedAt != null
                              ? 'Mode offline · Sinkron terakhir ${_api.lastSyncedAt!.hour.toString().padLeft(2, '0')}:${_api.lastSyncedAt!.minute.toString().padLeft(2, '0')}'
                              : 'Tidak terhubung ke server. Periksa internet Anda.'),
                      style: const TextStyle(
                        fontSize: 11.5,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: _api.isLoading || _api.isSyncingQueue
                        ? null
                        : () => _api.refreshAll(retryNow: true),
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      minimumSize: Size.zero,
                    ),
                    child: Text(
                      _api.isSyncingQueue ? 'Mengirim...' : 'Sinkronkan',
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),
          Expanded(
            child: IndexedStack(
              index: _currentIndex,
              children: pages,
            ),
          ),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: AppTheme.surface,
          border: const Border(top: BorderSide(color: AppTheme.border)),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF0F172A).withValues(alpha: 0.04),
              blurRadius: 12,
              offset: const Offset(0, -3),
            ),
          ],
        ),
        child: NavigationBar(
          selectedIndex: _currentIndex,
          onDestinationSelected: (index) => setState(() => _currentIndex = index),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.home_outlined),
              selectedIcon: Icon(Icons.home, color: AppTheme.primary),
              label: 'Beranda',
            ),
            NavigationDestination(
              icon: Icon(Icons.directions_boat_outlined),
              selectedIcon: Icon(Icons.directions_boat, color: AppTheme.primary),
              label: 'Kapal',
            ),
            NavigationDestination(
              icon: Icon(Icons.price_check_outlined),
              selectedIcon: Icon(Icons.price_check, color: AppTheme.primary),
              label: 'Harga',
            ),
            NavigationDestination(
              icon: Icon(Icons.newspaper_outlined),
              selectedIcon: Icon(Icons.newspaper, color: AppTheme.primary),
              label: 'Berita',
            ),
            NavigationDestination(
              icon: Icon(Icons.campaign_outlined),
              selectedIcon: Icon(Icons.campaign, color: AppTheme.primary),
              label: 'Lapor',
            ),
          ],
        ),
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final Color bg;
  final String title;
  final String subtitle;
  final String tag;
  final VoidCallback onTap;

  const _NotificationTile({
    required this.icon,
    required this.color,
    required this.bg,
    required this.title,
    required this.subtitle,
    required this.tag,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: AppTheme.elevatedCardDecoration,
      clipBehavior: Clip.antiAlias,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
                  child: Icon(icon, color: color, size: 20),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        subtitle,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                      ),
                      const SizedBox(height: 5),
                      Text(
                        tag,
                        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: color),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
