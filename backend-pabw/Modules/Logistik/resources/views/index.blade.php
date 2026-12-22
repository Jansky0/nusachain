@extends('layouts.app')

@section('title', 'Logistik & ETA Kapal')

@section('content')
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
            <h4 class="mb-1">Logistik & Jadwal Kapal Tol Laut</h4>
            <p class="text-muted mb-0 small">Transparansi pelayaran, tinggi gelombang, dan estimasi tiba (ETA) wilayah 3T (CRUD Synchronous).</p>
        </div>
        @if (auth()->user()->isAdmin())
            <a href="{{ route('logistik.create') }}" class="btn btn-primary">
                <i class="bi bi-plus-lg me-1"></i> Tambah Jadwal Kapal
            </a>
        @endif
    </div>

    <div class="card mb-4">
        <div class="card-body">
            <form method="GET" action="{{ route('logistik.index') }}" class="row g-2 align-items-center">
                <div class="col-md-5">
                    <div class="input-group">
                        <span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
                        <input type="search" name="search" class="form-control border-start-0" placeholder="Cari kode, nama kapal, rute, atau muatan..." value="{{ $search }}">
                    </div>
                </div>
                <div class="col-md-4">
                    <select name="status" class="form-select" onchange="this.form.submit()">
                        <option value="">-- Semua Status Pelayaran --</option>
                        @foreach ($statusList as $s)
                            <option value="{{ $s }}" @selected($selectedStatus === $s)>{{ $s }}</option>
                        @endforeach
                    </select>
                </div>
                <div class="col-md-3 d-flex gap-2">
                    <button type="submit" class="btn btn-primary flex-grow-1">
                        <i class="bi bi-funnel me-1"></i> Filter
                    </button>
                    @if ($search !== '' || $selectedStatus !== '')
                        <a href="{{ route('logistik.index') }}" class="btn btn-outline-secondary" title="Reset filter">
                            <i class="bi bi-arrow-counterclockwise"></i>
                        </a>
                    @endif
                </div>
            </form>
        </div>
    </div>

    <div class="card">
        <div class="card-header py-3 d-flex justify-content-between align-items-center">
            <span class="fw-semibold">
                Daftar Armada Pelayaran <span class="badge text-bg-light border ms-1">{{ $kapals->total() }}</span>
            </span>
        </div>
        <div class="table-responsive">
            <table class="table table-hover align-middle">
                <thead>
                    <tr>
                        <th width="5%">No</th>
                        <th>Kapal</th>
                        <th>Rute Pelayaran</th>
                        <th>Muatan & Kapasitas</th>
                        <th>ETA Tiba</th>
                        <th>Gelombang</th>
                        <th>Progres</th>
                        <th>Status</th>
                        @if (auth()->user()->isAdmin())
                            <th class="text-end">Aksi</th>
                        @endif
                    </tr>
                </thead>
                <tbody>
                    @forelse ($kapals as $index => $item)
                        <tr>
                            <td class="text-muted">{{ $kapals->firstItem() + $index }}</td>
                            <td>
                                <div class="fw-semibold">{{ $item->nama_kapal }}</div>
                                <div class="small text-muted">{{ $item->kode_kapal }}</div>
                            </td>
                            <td>
                                <span class="fw-medium">{{ $item->rute_asal }}</span>
                                <i class="bi bi-arrow-right mx-1 text-muted"></i>
                                <span class="fw-semibold text-primary">{{ $item->rute_tujuan }}</span>
                            </td>
                            <td>
                                <div>{{ $item->muatan_utama }}</div>
                                <div class="small text-muted">{{ number_format($item->kapasitas_ton) }} ton</div>
                            </td>
                            <td class="text-nowrap">{{ $item->eta_tiba->format('d M Y') }}</td>
                            <td>
                                <span class="badge {{ $item->tinggi_gelombang_m >= 2.5 ? 'text-bg-warning' : 'text-bg-light border' }}">
                                    {{ number_format($item->tinggi_gelombang_m, 1) }} m
                                </span>
                            </td>
                            <td style="min-width: 120px">
                                <div class="d-flex align-items-center gap-2">
                                    <div class="progress flex-grow-1" style="height: 6px;">
                                        <div class="progress-bar {{ $item->status_pelayaran === 'Tertunda Cuaca' ? 'bg-danger' : ($item->status_pelayaran === 'Bersandar' ? 'bg-success' : 'bg-primary') }}" style="width: {{ $item->persentase_progres }}%"></div>
                                    </div>
                                    <small class="text-muted">{{ $item->persentase_progres }}%</small>
                                </div>
                            </td>
                            <td>
                                <span class="badge {{ $item->statusBadgeClass() }}">{{ $item->status_pelayaran }}</span>
                            </td>
                            @if (auth()->user()->isAdmin())
                                <td class="text-end text-nowrap">
                                    <a href="{{ route('logistik.edit', $item) }}" class="btn btn-sm btn-outline-primary" title="Edit">
                                        <i class="bi bi-pencil"></i>
                                    </a>
                                    <form method="POST" action="{{ route('logistik.destroy', $item) }}" class="d-inline" data-confirm="Hapus jadwal &quot;{{ $item->nama_kapal }}&quot;?">
                                        @csrf
                                        @method('DELETE')
                                        <button type="submit" class="btn btn-sm btn-outline-danger" title="Hapus">
                                            <i class="bi bi-trash"></i>
                                        </button>
                                    </form>
                                </td>
                            @endif
                        </tr>
                    @empty
                        <tr>
                            <td colspan="{{ auth()->user()->isAdmin() ? 9 : 8 }}">
                                <div class="empty-state">
                                    <i class="bi bi-compass fs-2 text-muted"></i>
                                    <p class="mt-2 mb-0 text-muted">Belum ada data jadwal kapal logistik.</p>
                                </div>
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        @if ($kapals->hasPages())
            <div class="card-footer bg-white d-flex justify-content-between align-items-center">
                <small class="text-muted">Menampilkan {{ $kapals->firstItem() }}-{{ $kapals->lastItem() }} dari {{ $kapals->total() }} kapal</small>
                {{ $kapals->links('pagination::bootstrap-4') }}
            </div>
        @endif
    </div>
@endsection
