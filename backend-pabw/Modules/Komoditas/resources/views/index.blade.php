@extends('layouts.app')

@section('title', 'Stok & Harga HET')

@section('content')
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
            <h4 class="mb-1">Monitoring Stok Gudang & Harga Pasar vs HET</h4>
            <p class="text-muted mb-0 small">Pemantauan disparitas harga pangan terhadap Harga Eceran Tertinggi (CRUD Synchronous).</p>
        </div>
        @if (auth()->user()->isAdmin())
            <a href="{{ route('komoditas.create') }}" class="btn btn-primary">
                <i class="bi bi-plus-lg me-1"></i> Tambah Komoditas
            </a>
        @endif
    </div>

    <div class="card mb-4">
        <div class="card-body">
            <form method="GET" action="{{ route('komoditas.index') }}" class="row g-2 align-items-center">
                <div class="col-md-4">
                    <div class="input-group">
                        <span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
                        <input type="search" name="search" class="form-control border-start-0" placeholder="Cari komoditas atau wilayah..." value="{{ $search }}">
                    </div>
                </div>
                <div class="col-md-3">
                    <select name="wilayah" class="form-select" onchange="this.form.submit()">
                        <option value="">-- Semua Wilayah --</option>
                        @foreach ($wilayahList as $w)
                            <option value="{{ $w }}" @selected($selectedWilayah === $w)>{{ $w }}</option>
                        @endforeach
                    </select>
                </div>
                <div class="col-md-3">
                    <select name="status" class="form-select" onchange="this.form.submit()">
                        <option value="">-- Semua Status Stok --</option>
                        @foreach ($statusList as $s)
                            <option value="{{ $s }}" @selected($selectedStatus === $s)>{{ $s }}</option>
                        @endforeach
                    </select>
                </div>
                <div class="col-md-2 d-flex gap-2">
                    <button type="submit" class="btn btn-primary flex-grow-1">
                        <i class="bi bi-funnel me-1"></i> Filter
                    </button>
                    @if ($search !== '' || $selectedWilayah !== '' || $selectedStatus !== '')
                        <a href="{{ route('komoditas.index') }}" class="btn btn-outline-secondary" title="Reset">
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
                Daftar Komoditas Pangan & Energi <span class="badge text-bg-light border ms-1">{{ $komoditasList->total() }}</span>
            </span>
        </div>
        <div class="table-responsive">
            <table class="table table-hover align-middle">
                <thead>
                    <tr>
                        <th width="5%">No</th>
                        <th>Komoditas</th>
                        <th>Wilayah</th>
                        <th>HET Resmi</th>
                        <th>Harga Pasar</th>
                        <th>Disparitas</th>
                        <th>Stok & Ketahanan</th>
                        <th>Status</th>
                        @if (auth()->user()->isAdmin())
                            <th class="text-end">Aksi</th>
                        @endif
                    </tr>
                </thead>
                <tbody>
                    @forelse ($komoditasList as $index => $item)
                        <tr>
                            <td class="text-muted">{{ $komoditasList->firstItem() + $index }}</td>
                            <td>
                                <div class="fw-semibold">{{ $item->nama_komoditas }}</div>
                                <div class="small text-muted">per {{ $item->satuan }}</div>
                            </td>
                            <td>{{ $item->wilayah }}</td>
                            <td class="text-nowrap">Rp {{ number_format($item->het_resmi, 0, ',', '.') }}</td>
                            <td class="fw-semibold text-nowrap {{ $item->selisih_het > 0 ? 'text-danger' : 'text-success' }}">
                                Rp {{ number_format($item->harga_pasar, 0, ',', '.') }}
                            </td>
                            <td class="text-nowrap">
                                @if ($item->selisih_het > 0)
                                    <span class="badge text-bg-danger">+{{ $item->persen_disparitas }}%</span>
                                @else
                                    <span class="badge text-bg-success">Sesuai HET</span>
                                @endif
                            </td>
                            <td>
                                <div class="fw-medium">{{ number_format($item->stok_ton, 1) }} ton</div>
                                <div class="small {{ $item->ketahanan_hari <= 4 ? 'text-danger fw-semibold' : 'text-muted' }}">
                                    Cukup {{ $item->ketahanan_hari }} hari
                                </div>
                            </td>
                            <td>
                                <span class="badge {{ $item->statusBadgeClass() }}">{{ $item->status_stok }}</span>
                            </td>
                            @if (auth()->user()->isAdmin())
                                <td class="text-end text-nowrap">
                                    <a href="{{ route('komoditas.edit', $item) }}" class="btn btn-sm btn-outline-primary" title="Edit">
                                        <i class="bi bi-pencil"></i>
                                    </a>
                                    <form method="POST" action="{{ route('komoditas.destroy', $item) }}" class="d-inline" data-confirm="Hapus data &quot;{{ $item->nama_komoditas }} ({{ $item->wilayah }})&quot;?">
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
                                    <i class="bi bi-box-seam fs-2 text-muted"></i>
                                    <p class="mt-2 mb-0 text-muted">Belum ada data komoditas.</p>
                                </div>
                            </td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>
        @if ($komoditasList->hasPages())
            <div class="card-footer bg-white d-flex justify-content-between align-items-center">
                <small class="text-muted">Menampilkan {{ $komoditasList->firstItem() }}-{{ $komoditasList->lastItem() }} dari {{ $komoditasList->total() }} komoditas</small>
                {{ $komoditasList->links('pagination::bootstrap-4') }}
            </div>
        @endif
    </div>
@endsection
