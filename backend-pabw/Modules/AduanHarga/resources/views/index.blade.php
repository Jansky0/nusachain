@extends('layouts.app')

@section('title', 'Aduan Harga Warga')

@section('content')
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
            <h4 class="mb-1">Aduan Lonjakan Harga Pasar</h4>
            <p class="text-muted mb-0 small">Laporan harga dari warga & aplikasi Flutter DPPB (CRUD AJAX + Modal + Upload Foto Bukti).</p>
        </div>
        <button type="button" class="btn btn-primary" id="addBtn">
            <i class="bi bi-megaphone me-1"></i> Buat Aduan Harga
        </button>
    </div>

    <div id="alert-container"></div>

    <div class="card">
        <div class="card-header py-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span class="fw-semibold">
                Daftar Aduan Masuk <span class="badge text-bg-light border ms-1" id="total-count">0</span>
            </span>
            <div class="input-group" style="max-width: 300px">
                <span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
                <input type="search" id="search" class="form-control border-start-0" placeholder="Cari pelapor, pasar, komoditas...">
            </div>
        </div>

        <div class="table-responsive">
            <table class="table table-hover align-middle">
                <thead>
                    <tr>
                        <th width="5%">No</th>
                        <th>Pelapor & Wilayah</th>
                        <th>Lokasi Pasar</th>
                        <th>Komoditas</th>
                        <th>Harga vs HET</th>
                        <th>Foto Bukti</th>
                        <th>Status</th>
                        @if (auth()->user()->isAdmin())
                            <th class="text-end" width="14%">Aksi</th>
                        @endif
                    </tr>
                </thead>
                <tbody id="table-body">
                    <tr>
                        <td colspan="{{ auth()->user()->isAdmin() ? 8 : 7 }}" class="text-center text-muted py-4">
                            <div class="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
                            Memuat data aduan...
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </div>

    <!-- Modal Tambah / Edit Aduan -->
    <div class="modal fade" id="aduanModal" tabindex="-1" aria-labelledby="aduanModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered modal-lg">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="aduanModalLabel">Buat Aduan Lonjakan Harga</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Tutup"></button>
                </div>
                <form id="aduanForm" enctype="multipart/form-data">
                    <div class="modal-body p-4">
                        <input type="hidden" id="aduan_id" name="id">
                        <div class="row g-3">
                            <div class="col-md-6">
                                <label for="nama_pelapor" class="form-label">Nama Pelapor <span class="text-danger">*</span></label>
                                <input type="text" class="form-control" id="nama_pelapor" name="nama_pelapor" value="{{ auth()->user()->name }}" required>
                                <div class="invalid-feedback" id="error-nama_pelapor"></div>
                            </div>
                            <div class="col-md-6">
                                <label for="wilayah" class="form-label">Wilayah <span class="text-danger">*</span></label>
                                <input type="text" class="form-control" id="wilayah" name="wilayah" placeholder="Contoh: Kalabahi (Alor)" required>
                                <div class="invalid-feedback" id="error-wilayah"></div>
                            </div>
                            <div class="col-md-6">
                                <label for="lokasi_pasar" class="form-label">Nama Pasar / Toko <span class="text-danger">*</span></label>
                                <input type="text" class="form-control" id="lokasi_pasar" name="lokasi_pasar" placeholder="Contoh: Pasar Inpres Kalabahi" required>
                                <div class="invalid-feedback" id="error-lokasi_pasar"></div>
                            </div>
                            <div class="col-md-6">
                                <label for="nama_komoditas" class="form-label">Komoditas <span class="text-danger">*</span></label>
                                <input type="text" class="form-control" id="nama_komoditas" name="nama_komoditas" list="komoditasSuggestions" placeholder="Beras Medium" required>
                                <datalist id="komoditasSuggestions">
                                    @foreach ($komoditasAcuan as $k)
                                        <option value="{{ $k->nama_komoditas }}" data-het="{{ $k->het_resmi }}">
                                    @endforeach
                                </datalist>
                                <div class="invalid-feedback" id="error-nama_komoditas"></div>
                            </div>
                            <div class="col-md-6">
                                <label for="harga_dilaporkan" class="form-label">Harga Ditemukan (Rp) <span class="text-danger">*</span></label>
                                <input type="number" class="form-control" id="harga_dilaporkan" name="harga_dilaporkan" placeholder="18000" min="100" required>
                                <div class="invalid-feedback" id="error-harga_dilaporkan"></div>
                            </div>
                            <div class="col-md-6">
                                <label for="het_acuan" class="form-label">HET Acuan (Rp) <span class="text-danger">*</span></label>
                                <input type="number" class="form-control" id="het_acuan" name="het_acuan" placeholder="12500" min="100" required>
                                <div class="invalid-feedback" id="error-het_acuan"></div>
                            </div>
                            <div class="col-12">
                                <label for="keterangan" class="form-label">Keterangan Lapangan</label>
                                <textarea class="form-control" id="keterangan" name="keterangan" rows="2" placeholder="Catatan kondisi stok atau alasan kenaikan harga dari pedagang..."></textarea>
                                <div class="invalid-feedback" id="error-keterangan"></div>
                            </div>
                            @if (auth()->user()->isAdmin())
                                <div class="col-md-6" id="status-wrapper">
                                    <label for="status_verifikasi" class="form-label">Status Verifikasi Petugas</label>
                                    <select class="form-select" id="status_verifikasi" name="status_verifikasi">
                                        @foreach ($statusList as $s)
                                            <option value="{{ $s }}">{{ $s }}</option>
                                        @endforeach
                                    </select>
                                    <div class="invalid-feedback" id="error-status_verifikasi"></div>
                                </div>
                            @endif
                            <div class="col-12">
                                <label for="foto_bukti" class="form-label">Foto Nota / Papan Harga (Opsional)</label>
                                <input type="file" class="form-control" id="foto_bukti" name="foto_bukti" accept=".jpg,.jpeg,.png,.webp,.pdf">
                                <div class="invalid-feedback" id="error-foto_bukti"></div>
                                <div class="form-text">Format: JPG, PNG, WEBP, atau PDF (maksimal 2 MB).</div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer bg-light">
                        <button type="button" class="btn btn-light border" data-bs-dismiss="modal">Batal</button>
                        <button type="submit" class="btn btn-primary" id="saveBtn">
                            <i class="bi bi-send me-1"></i> Simpan Aduan
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
@endsection

@push('scripts')
<script>
document.addEventListener('DOMContentLoaded', function () {
    const isAdmin = @json(auth()->user()->isAdmin());
    const hetMap = @json($komoditasAcuan->pluck('het_resmi', 'nama_komoditas'));
    const modalEl = document.getElementById('aduanModal');
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    const form = document.getElementById('aduanForm');
    const csrfToken = document.querySelector('meta[name="csrf-token"]').content;

    function formatRp(num) {
        return 'Rp ' + Number(num || 0).toLocaleString('id-ID');
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str ?? '';
        return div.innerHTML;
    }

    function showAlert(type, message) {
        document.getElementById('alert-container').innerHTML = `
            <div class="alert alert-${type} alert-dismissible fade show d-flex align-items-center gap-2" role="alert">
                <i class="bi ${type === 'success' ? 'bi-check-circle' : 'bi-exclamation-triangle'}"></i>
                <span>${escapeHtml(message)}</span>
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>`;
    }

    function clearErrors() {
        form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
        form.querySelectorAll('.invalid-feedback').forEach(el => el.textContent = '');
    }

    function statusBadge(status) {
        if (status === 'Ditindaklanjuti') return '<span class="badge text-bg-success">Ditindaklanjuti</span>';
        if (status === 'Terverifikasi') return '<span class="badge text-bg-primary">Terverifikasi</span>';
        return '<span class="badge text-bg-warning">Menunggu Verifikasi</span>';
    }

    function loadData(search = '') {
        const url = new URL(@json(route('aduan.data')), window.location.origin);
        if (search) url.searchParams.set('search', search);

        fetch(url, { headers: { 'Accept': 'application/json' } })
            .then(r => r.json())
            .then(rows => {
                document.getElementById('total-count').textContent = rows.length;
                const tbody = document.getElementById('table-body');

                if (!rows.length) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="${isAdmin ? 8 : 7}">
                                <div class="empty-state">
                                    <i class="bi bi-inbox fs-2 text-muted"></i>
                                    <p class="mt-2 mb-0 text-muted">Belum ada aduan harga yang masuk.</p>
                                </div>
                            </td>
                        </tr>`;
                    return;
                }

                tbody.innerHTML = rows.map((row, idx) => {
                    const diff = Number(row.harga_dilaporkan) - Number(row.het_acuan);
                    const diffText = diff > 0
                        ? `<span class="badge text-bg-danger">+${formatRp(diff)}</span>`
                        : `<span class="badge text-bg-success">Normal</span>`;
                    const fotoHtml = row.foto_url
                        ? `<a href="${row.foto_url}" target="_blank" class="btn btn-sm btn-outline-secondary"><i class="bi bi-image me-1"></i>Lihat</a>`
                        : '<span class="text-muted small">-</span>';
                    const aksiHtml = isAdmin
                        ? `<td class="text-end text-nowrap">
                                <button type="button" class="btn btn-sm btn-outline-primary btn-edit" data-id="${row.id}" title="Verifikasi / Edit"><i class="bi bi-pencil"></i></button>
                                <button type="button" class="btn btn-sm btn-outline-danger btn-delete" data-id="${row.id}" data-label="${escapeHtml(row.nama_komoditas)}" title="Hapus"><i class="bi bi-trash"></i></button>
                           </td>`
                        : '';

                    return `
                        <tr>
                            <td class="text-muted">${idx + 1}</td>
                            <td>
                                <div class="fw-semibold">${escapeHtml(row.nama_pelapor)}</div>
                                <div class="small text-muted">${escapeHtml(row.wilayah)}</div>
                            </td>
                            <td>
                                <div>${escapeHtml(row.lokasi_pasar)}</div>
                                ${row.keterangan ? `<div class="small text-muted text-truncate" style="max-width: 220px;">${escapeHtml(row.keterangan)}</div>` : ''}
                            </td>
                            <td class="fw-medium">${escapeHtml(row.nama_komoditas)}</td>
                            <td class="text-nowrap">
                                <div class="fw-semibold text-danger">${formatRp(row.harga_dilaporkan)}</div>
                                <div class="small text-muted">HET: ${formatRp(row.het_acuan)} ${diffText}</div>
                            </td>
                            <td>${fotoHtml}</td>
                            <td>${statusBadge(row.status_verifikasi)}</td>
                            ${aksiHtml}
                        </tr>`;
                }).join('');
            });
    }

    document.getElementById('nama_komoditas').addEventListener('change', function () {
        if (hetMap[this.value] && !document.getElementById('het_acuan').value) {
            document.getElementById('het_acuan').value = hetMap[this.value];
        }
    });

    document.getElementById('addBtn').addEventListener('click', function () {
        clearErrors();
        form.reset();
        document.getElementById('aduan_id').value = '';
        document.getElementById('nama_pelapor').value = @json(auth()->user()->name);
        document.getElementById('aduanModalLabel').textContent = 'Buat Aduan Lonjakan Harga';
        modal.show();
    });

    document.getElementById('search').addEventListener('input', function () {
        loadData(this.value.trim());
    });

    document.getElementById('table-body').addEventListener('click', function (e) {
        const editBtn = e.target.closest('.btn-edit');
        const deleteBtn = e.target.closest('.btn-delete');

        if (editBtn) {
            const id = editBtn.dataset.id;
            clearErrors();
            fetch(`/aduan-harga/${id}/edit`, { headers: { 'Accept': 'application/json' } })
                .then(r => r.json())
                .then(data => {
                    document.getElementById('aduan_id').value = data.id;
                    document.getElementById('nama_pelapor').value = data.nama_pelapor;
                    document.getElementById('wilayah').value = data.wilayah;
                    document.getElementById('lokasi_pasar').value = data.lokasi_pasar;
                    document.getElementById('nama_komoditas').value = data.nama_komoditas;
                    document.getElementById('harga_dilaporkan').value = data.harga_dilaporkan;
                    document.getElementById('het_acuan').value = data.het_acuan;
                    document.getElementById('keterangan').value = data.keterangan || '';
                    const statusSelect = document.getElementById('status_verifikasi');
                    if (statusSelect) statusSelect.value = data.status_verifikasi;
                    document.getElementById('aduanModalLabel').textContent = 'Verifikasi / Edit Aduan Harga';
                    modal.show();
                });
        }

        if (deleteBtn) {
            const id = deleteBtn.dataset.id;
            const label = deleteBtn.dataset.label;
            window.confirmDelete(`Hapus aduan harga untuk "${label}"?`).then(confirmed => {
                if (!confirmed) return;
                fetch(`/aduan-harga/${id}`, {
                    method: 'DELETE',
                    headers: { 'X-CSRF-TOKEN': csrfToken, 'Accept': 'application/json' },
                })
                    .then(r => r.json())
                    .then(res => {
                        showAlert('success', res.success);
                        loadData(document.getElementById('search').value.trim());
                    });
            });
        }
    });

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        clearErrors();

        const id = document.getElementById('aduan_id').value;
        const url = id ? `/aduan-harga/${id}` : @json(route('aduan.store'));
        const formData = new FormData(form);

        fetch(url, {
            method: 'POST',
            headers: { 'X-CSRF-TOKEN': csrfToken, 'Accept': 'application/json' },
            body: formData,
        })
            .then(async response => {
                const payload = await response.json();
                if (!response.ok) {
                    if (payload.errors) {
                        Object.entries(payload.errors).forEach(([field, messages]) => {
                            const input = document.getElementById(field);
                            const errEl = document.getElementById(`error-${field}`);
                            if (input) input.classList.add('is-invalid');
                            if (errEl) errEl.textContent = messages[0];
                        });
                    }
                    throw new Error(payload.message || 'Periksa kembali isian form.');
                }
                modal.hide();
                showAlert('success', payload.success);
                loadData(document.getElementById('search').value.trim());
            })
            .catch(err => showAlert('danger', err.message));
    });

    loadData();
});
</script>
@endpush
