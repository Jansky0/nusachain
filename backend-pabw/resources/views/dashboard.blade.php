@extends('layouts.app')

@section('title', 'Dashboard')

@section('content')
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
            <h4 class="mb-1">Selamat Datang di NusaChain, {{ auth()->user()->name }}</h4>
            <p class="text-muted mb-0">Command Center Logistik Maritim & Transparansi Harga Wilayah 3T. Masuk sebagai <strong>{{ auth()->user()->role->label() }}</strong>.</p>
        </div>
        <a href="{{ route('portal.index') }}" class="btn btn-outline-primary btn-sm">
            <i class="bi bi-map me-1"></i> Lihat Peta Publik
        </a>
    </div>

    <div class="row g-3 mb-4">
        <div class="col-md-6 col-lg-3">
            <div class="card h-100">
                <div class="card-body d-flex align-items-center gap-3">
                    <span class="icon-box blue"><i class="bi bi-tsunami"></i></span>
                    <div class="flex-grow-1">
                        <div class="text-muted small">Armada Kapal</div>
                        <div class="fs-4 fw-semibold">{{ $totalKapal }}</div>
                        <div class="small {{ $kapalTertunda > 0 ? 'text-danger' : 'text-success' }}">{{ $kapalTertunda }} tertunda cuaca</div>
                    </div>
                </div>
                <div class="card-footer bg-white border-top-0 pt-0">
                    <a href="{{ route('logistik.index') }}" class="small text-decoration-none">
                        Kelola logistik <i class="bi bi-arrow-right"></i>
                    </a>
                </div>
            </div>
        </div>

        <div class="col-md-6 col-lg-3">
            <div class="card h-100">
                <div class="card-body d-flex align-items-center gap-3">
                    <span class="icon-box red"><i class="bi bi-graph-up-arrow"></i></span>
                    <div class="flex-grow-1">
                        <div class="text-muted small">Di Atas HET</div>
                        <div class="fs-4 fw-semibold">{{ $komoditasDiatasHet }}</div>
                        <div class="small text-muted">Komoditas terpantau</div>
                    </div>
                </div>
                <div class="card-footer bg-white border-top-0 pt-0">
                    <a href="{{ route('komoditas.index') }}" class="small text-decoration-none text-danger">
                        Cek disparitas HET <i class="bi bi-arrow-right"></i>
                    </a>
                </div>
            </div>
        </div>

        <div class="col-md-6 col-lg-3">
            <div class="card h-100">
                <div class="card-body d-flex align-items-center gap-3">
                    <span class="icon-box amber"><i class="bi bi-hourglass-split"></i></span>
                    <div class="flex-grow-1">
                        <div class="text-muted small">Ketahanan Terendah</div>
                        <div class="fs-4 fw-semibold">{{ $ketahananTerendah }} Hari</div>
                        <div class="small text-muted">Batas aman &ge; 4 hari</div>
                    </div>
                </div>
                <div class="card-footer bg-white border-top-0 pt-0">
                    <a href="{{ route('komoditas.index', ['status' => 'Kritis']) }}" class="small text-decoration-none">
                        Stok kritis <i class="bi bi-arrow-right"></i>
                    </a>
                </div>
            </div>
        </div>

        <div class="col-md-6 col-lg-3">
            <div class="card h-100">
                <div class="card-body d-flex align-items-center gap-3">
                    <span class="icon-box green"><i class="bi bi-megaphone"></i></span>
                    <div class="flex-grow-1">
                        <div class="text-muted small">Aduan Harga (AJAX)</div>
                        <div class="fs-4 fw-semibold">{{ $totalAduan }}</div>
                        <div class="small text-muted">Web &amp; Mobile DPPB</div>
                    </div>
                </div>
                <div class="card-footer bg-white border-top-0 pt-0">
                    <a href="{{ route('aduan.index') }}" class="small text-decoration-none">
                        Lihat aduan warga <i class="bi bi-arrow-right"></i>
                    </a>
                </div>
            </div>
        </div>
    </div>

    <div class="row g-4">
        <div class="col-lg-6">
            <div class="card h-100">
                <div class="card-header py-3 d-flex justify-content-between align-items-center">
                    <span class="fw-semibold">Pelayaran Terdekat</span>
                    <a href="{{ route('logistik.index') }}" class="small text-decoration-none">Semua</a>
                </div>
                <div class="table-responsive">
                    <table class="table table-hover align-middle">
                        <thead>
                            <tr>
                                <th>Kapal</th>
                                <th>Tujuan</th>
                                <th>ETA</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse ($recentKapals as $kapal)
                                <tr>
                                    <td class="fw-medium">{{ $kapal->nama_kapal }}</td>
                                    <td>{{ $kapal->rute_tujuan }}</td>
                                    <td class="text-nowrap">{{ $kapal->eta_tiba->format('d M') }}</td>
                                    <td><span class="badge {{ $kapal->statusBadgeClass() }}">{{ $kapal->status_pelayaran }}</span></td>
                                </tr>
                            @empty
                                <tr><td colspan="4" class="text-center text-muted py-3">Belum ada data kapal.</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="col-lg-6">
            <div class="card h-100">
                <div class="card-header py-3 d-flex justify-content-between align-items-center">
                    <span class="fw-semibold">Aduan Harga Terbaru</span>
                    <a href="{{ route('aduan.index') }}" class="small text-decoration-none">Semua</a>
                </div>
                <div class="table-responsive">
                    <table class="table table-hover align-middle">
                        <thead>
                            <tr>
                                <th>Pelapor</th>
                                <th>Komoditas</th>
                                <th>Harga</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            @forelse ($recentAduans as $aduan)
                                <tr>
                                    <td>
                                        <div class="fw-medium">{{ $aduan->nama_pelapor }}</div>
                                        <div class="small text-muted">{{ $aduan->wilayah }}</div>
                                    </td>
                                    <td>{{ $aduan->nama_komoditas }}</td>
                                    <td class="fw-semibold text-danger">Rp {{ number_format($aduan->harga_dilaporkan, 0, ',', '.') }}</td>
                                    <td>
                                        <span class="badge {{ $aduan->status_verifikasi === 'Ditindaklanjuti' ? 'text-bg-success' : ($aduan->status_verifikasi === 'Terverifikasi' ? 'text-bg-primary' : 'text-bg-warning') }}">
                                            {{ $aduan->status_verifikasi }}
                                        </span>
                                    </td>
                                </tr>
                            @empty
                                <tr><td colspan="4" class="text-center text-muted py-3">Belum ada aduan masuk.</td></tr>
                            @endforelse
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
@endsection
