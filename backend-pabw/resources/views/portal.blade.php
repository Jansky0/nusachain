<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    @include('layouts.partials.head')
</head>
<body>
    <nav class="navbar navbar-expand-lg bg-white border-bottom py-2 sticky-top">
        <div class="container">
            <a class="navbar-brand d-flex align-items-center gap-2 fw-bold text-primary" href="{{ route('portal.index') }}">
                <span class="logo"><i class="bi bi-compass"></i></span>
                <span>NusaChain</span>
            </a>
            <div class="d-flex align-items-center gap-2">
                <a href="#jadwal-kapal" class="btn btn-sm btn-light border d-none d-md-inline-flex">Jadwal & ETA</a>
                <a href="#pantau-harga" class="btn btn-sm btn-light border d-none d-md-inline-flex">Harga vs HET</a>
                @auth
                    <a href="{{ route('dashboard') }}" class="btn btn-sm btn-primary">
                        <i class="bi bi-grid me-1"></i> Dashboard
                    </a>
                @else
                    <a href="{{ route('login') }}" class="btn btn-sm btn-primary">
                        <i class="bi bi-box-arrow-in-right me-1"></i> Masuk / Command Center
                    </a>
                @endauth
            </div>
        </div>
    </nav>

    <main class="container py-4">
        <!-- EWS Status Strip -->
        <div class="ews-strip {{ $kapalTertunda ? 'p-3 mb-4 d-flex flex-wrap justify-content-between align-items-center gap-2' : 'ews-normal p-3 mb-4 d-flex flex-wrap justify-content-between align-items-center gap-2' }}">
            <div class="d-flex align-items-center gap-3">
                <span class="icon-box {{ $kapalTertunda ? 'amber' : 'green' }}">
                    <i class="bi {{ $kapalTertunda ? 'bi-exclamation-triangle-fill' : 'bi-shield-check' }}"></i>
                </span>
                <div>
                    <div class="fw-bold">
                        @if ($kapalTertunda)
                            Status Logistik NTT: Waspada Tingkat II — Gelombang Tinggi {{ number_format($maxGelombang, 1) }} m
                        @else
                            Status Logistik NTT: Normal — Seluruh Pelayaran Tol Laut Lancar
                        @endif
                    </div>
                    <div class="small">
                        @if ($kapalTertunda)
                            {{ $kapalTertunda->nama_kapal }} ({{ $kapalTertunda->rute_asal }} → {{ $kapalTertunda->rute_tujuan }}) tertahan sementara. Estimasi tiba: {{ $kapalTertunda->eta_tiba->format('d M Y') }}.
                        @else
                            Pasokan pangan pokok di gudang penyangga dalam kondisi terkendali.
                        @endif
                    </div>
                </div>
            </div>
            <a href="{{ auth()->check() ? route('aduan.index') : route('login') }}" class="btn btn-sm btn-primary">
                <i class="bi bi-megaphone me-1"></i> Laporkan Lonjakan Harga
            </a>
        </div>

        <!-- Ringkasan Koridor & Keamanan Maritim (Tanpa Peta Koordinat Publik) -->
        <div class="row g-4 mb-4">
            <div class="col-lg-8">
                <div class="card h-100">
                    <div class="card-header py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <div>
                            <h6 class="mb-0 fw-bold">Status Koridor Pelayaran Tol Laut NTT</h6>
                            <small class="text-muted">Pemantauan tahap pengiriman dan estimasi sandar (ETA) secara aman</small>
                        </div>
                        <span class="badge text-bg-light border text-primary">
                            <i class="bi bi-shield-lock me-1"></i> Koordinat GPS Disamarkan
                        </span>
                    </div>
                    <div class="card-body d-flex flex-column gap-3">
                        <div class="alert alert-light border small mb-0 d-flex align-items-center gap-2">
                            <i class="bi bi-lock-fill text-primary"></i>
                            <span>Koordinat GPS kapal disamarkan demi keamanan pelayaran (anti-pembajakan); publik memantau status koridor &amp; ETA sandar.</span>
                        </div>
                        @foreach ($kapals->take(4) as $kapal)
                            <div class="p-3 rounded-3 bg-light border">
                                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                                    <div>
                                        <span class="fw-bold">{{ $kapal->nama_kapal }}</span>
                                        <span class="text-muted small ms-1">({{ $kapal->kode_kapal }})</span>
                                    </div>
                                    <span class="badge {{ $kapal->statusBadgeClass() }}">{{ $kapal->status_pelayaran }}</span>
                                </div>
                                <div class="d-flex justify-content-between small text-muted mb-2">
                                    <span>{{ $kapal->rute_asal }} <i class="bi bi-arrow-right mx-1"></i> <strong class="text-primary">{{ $kapal->rute_tujuan }}</strong></span>
                                    <span>ETA: <strong>{{ $kapal->eta_tiba->format('d M Y') }}</strong></span>
                                </div>
                                <div class="progress" style="height: 7px;">
                                    <div class="progress-bar {{ $kapal->status_pelayaran === 'Tertunda Cuaca' ? 'bg-danger' : ($kapal->status_pelayaran === 'Bersandar' ? 'bg-success' : 'bg-primary') }}" style="width: {{ $kapal->persentase_progres }}%"></div>
                                </div>
                            </div>
                        @endforeach
                    </div>
                </div>
            </div>
            <div class="col-lg-4">
                <div class="card h-100">
                    <div class="card-header py-3">
                        <h6 class="mb-0 fw-bold">Ringkasan Transparansi Publik</h6>
                    </div>
                    <div class="card-body d-flex flex-column gap-3">
                        <div class="d-flex align-items-center gap-3 p-3 rounded-3 bg-light border">
                            <span class="icon-box blue"><i class="bi bi-tsunami"></i></span>
                            <div>
                                <div class="small text-muted">Armada Terpantau</div>
                                <div class="fs-5 fw-bold">{{ $kapals->count() }} Kapal Aktif</div>
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-3 p-3 rounded-3 bg-light border">
                            <span class="icon-box red"><i class="bi bi-graph-up-arrow"></i></span>
                            <div>
                                <div class="small text-muted">Komoditas di Atas HET</div>
                                <div class="fs-5 fw-bold">{{ $komoditas->filter(fn ($c) => $c->selisih_het > 0)->count() }} Komoditas</div>
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-3 p-3 rounded-3 bg-light border">
                            <span class="icon-box green"><i class="bi bi-chat-square-text"></i></span>
                            <div>
                                <div class="small text-muted">Aduan Harga Masuk</div>
                                <div class="fs-5 fw-bold">{{ $aduanTerbaru->count() }} Laporan Terbaru</div>
                            </div>
                        </div>
                        <div class="mt-auto small text-muted">
                            Portal publik NusaChain membantu warga memantau <strong>ETA kedatangan kapal (X2)</strong> dan <strong>kewajaran harga terhadap HET (X1)</strong> untuk mencegah spekulasi pasar.
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Jadwal & ETA Kapal (X2) -->
        <div class="card mb-4" id="jadwal-kapal">
            <div class="card-header py-3 d-flex justify-content-between align-items-center">
                <div>
                    <h6 class="mb-0 fw-bold">Jadwal & Estimasi Tiba Kapal Logistik (Transparansi Logistik)</h6>
                    <small class="text-muted">Memastikan masyarakat tahu kapan pasokan pangan tiba di pelabuhan tujuan.</small>
                </div>
            </div>
            <div class="table-responsive">
                <table class="table table-hover align-middle">
                    <thead>
                        <tr>
                            <th>Kapal</th>
                            <th>Rute</th>
                            <th>Muatan</th>
                            <th>ETA Tiba</th>
                            <th>Gelombang</th>
                            <th>Progres</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($kapals as $kapal)
                            <tr>
                                <td>
                                    <div class="fw-semibold">{{ $kapal->nama_kapal }}</div>
                                    <div class="small text-muted">{{ $kapal->kode_kapal }}</div>
                                </td>
                                <td>{{ $kapal->rute_asal }} → <strong class="text-primary">{{ $kapal->rute_tujuan }}</strong></td>
                                <td>
                                    <div>{{ $kapal->muatan_utama }}</div>
                                    <small class="text-muted">{{ number_format($kapal->kapasitas_ton) }} ton</small>
                                </td>
                                <td class="text-nowrap">{{ $kapal->eta_tiba->format('d M Y') }}</td>
                                <td>{{ number_format($kapal->tinggi_gelombang_m, 1) }} m</td>
                                <td style="min-width: 110px">
                                    <div class="d-flex align-items-center gap-2">
                                        <div class="progress flex-grow-1" style="height: 6px;">
                                            <div class="progress-bar {{ $kapal->status_pelayaran === 'Tertunda Cuaca' ? 'bg-danger' : ($kapal->status_pelayaran === 'Bersandar' ? 'bg-success' : 'bg-primary') }}" style="width: {{ $kapal->persentase_progres }}%"></div>
                                        </div>
                                        <small class="text-muted">{{ $kapal->persentase_progres }}%</small>
                                    </div>
                                </td>
                                <td><span class="badge {{ $kapal->statusBadgeClass() }}">{{ $kapal->status_pelayaran }}</span></td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Harga Pasar vs HET (X1) -->
        <div class="card mb-4" id="pantau-harga">
            <div class="card-header py-3 d-flex justify-content-between align-items-center">
                <div>
                    <h6 class="mb-0 fw-bold">Pantauan Harga Pasar vs HET Resmi & Ketahanan Stok</h6>
                    <small class="text-muted">Deteksi dini lonjakan harga pangan di wilayah 3T terhadap patokan resmi pemerintah.</small>
                </div>
            </div>
            <div class="table-responsive">
                <table class="table table-hover align-middle">
                    <thead>
                        <tr>
                            <th>Komoditas</th>
                            <th>Wilayah</th>
                            <th>HET Resmi</th>
                            <th>Harga Pasar</th>
                            <th>Disparitas</th>
                            <th>Ketahanan Stok</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($komoditas as $item)
                            <tr>
                                <td>
                                    <div class="fw-semibold">{{ $item->nama_komoditas }}</div>
                                    <div class="small text-muted">per {{ $item->satuan }}</div>
                                </td>
                                <td>{{ $item->wilayah }}</td>
                                <td>Rp {{ number_format($item->het_resmi, 0, ',', '.') }}</td>
                                <td class="fw-semibold {{ $item->selisih_het > 0 ? 'text-danger' : 'text-success' }}">
                                    Rp {{ number_format($item->harga_pasar, 0, ',', '.') }}
                                </td>
                                <td>
                                    @if ($item->selisih_het > 0)
                                        <span class="badge text-bg-danger">+{{ $item->persen_disparitas }}%</span>
                                    @else
                                        <span class="badge text-bg-success">Sesuai HET</span>
                                    @endif
                                </td>
                                <td>{{ number_format($item->stok_ton, 1) }} ton ({{ $item->ketahanan_hari }} hari)</td>
                                <td><span class="badge {{ $item->statusBadgeClass() }}">{{ $item->status_stok }}</span></td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Berita & Hasil Tindak Lanjut Laporan Warga -->
        <div class="card mb-4" id="berita-laporan">
            <div class="card-header py-3 d-flex justify-content-between align-items-center">
                <div>
                    <h6 class="mb-0 fw-bold">Berita &amp; Hasil Tindak Lanjut Laporan Warga</h6>
                    <small class="text-muted">Bukti nyata dampak aduan masyarakat terhadap operasi pasar dan stabilisasi harga.</small>
                </div>
                <span class="badge text-bg-light border text-primary">{{ $beritas->count() }} Rilis</span>
            </div>
            <div class="card-body">
                <div class="row g-3">
                    @foreach ($beritas as $berita)
                        <div class="col-md-6">
                            <div class="p-3 rounded-3 border bg-light h-100 d-flex flex-column">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <span class="badge text-bg-primary">{{ $berita->kategori }}</span>
                                    <small class="text-muted">{{ $berita->tanggal_terbit->format('d M Y') }} · {{ $berita->wilayah }}</small>
                                </div>
                                <h6 class="fw-bold mb-2">{{ $berita->judul }}</h6>
                                <p class="small text-muted mb-3">{{ $berita->ringkasan }}</p>
                                @if ($berita->dampak_sebelum && $berita->dampak_sesudah)
                                    <div class="mt-auto p-2 rounded bg-white border d-flex justify-content-between align-items-center small">
                                        <span class="text-danger fw-semibold">{{ $berita->dampak_sebelum }}</span>
                                        <i class="bi bi-arrow-right text-muted"></i>
                                        <span class="text-success fw-bold">{{ $berita->dampak_sesudah }}</span>
                                    </div>
                                @endif
                            </div>
                        </div>
                    @endforeach
                </div>
            </div>
        </div>
    </main>

    @include('layouts.partials.scripts')
</body>
</html>
