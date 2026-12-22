@php($komoditas = $komoditas ?? null)
<div class="row g-3">
    <div class="col-md-6">
        <label for="nama_komoditas" class="form-label">Nama Komoditas <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('nama_komoditas') is-invalid @enderror" id="nama_komoditas" name="nama_komoditas" value="{{ old('nama_komoditas', $komoditas?->nama_komoditas) }}" placeholder="Beras Medium" required>
        @error('nama_komoditas') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-2">
        <label for="satuan" class="form-label">Satuan <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('satuan') is-invalid @enderror" id="satuan" name="satuan" value="{{ old('satuan', $komoditas?->satuan ?? 'kg') }}" placeholder="kg" required>
        @error('satuan') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-4">
        <label for="wilayah" class="form-label">Wilayah <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('wilayah') is-invalid @enderror" id="wilayah" name="wilayah" value="{{ old('wilayah', $komoditas?->wilayah) }}" placeholder="Kalabahi (Alor)" required>
        @error('wilayah') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-3">
        <label for="het_resmi" class="form-label">HET Resmi (Rp) <span class="text-danger">*</span></label>
        <input type="number" class="form-control @error('het_resmi') is-invalid @enderror" id="het_resmi" name="het_resmi" value="{{ old('het_resmi', $komoditas?->het_resmi) }}" min="100" required>
        @error('het_resmi') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-3">
        <label for="harga_pasar" class="form-label">Harga Pasar (Rp) <span class="text-danger">*</span></label>
        <input type="number" class="form-control @error('harga_pasar') is-invalid @enderror" id="harga_pasar" name="harga_pasar" value="{{ old('harga_pasar', $komoditas?->harga_pasar) }}" min="100" required>
        @error('harga_pasar') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-2">
        <label for="stok_ton" class="form-label">Stok (Ton) <span class="text-danger">*</span></label>
        <input type="number" step="0.1" class="form-control @error('stok_ton') is-invalid @enderror" id="stok_ton" name="stok_ton" value="{{ old('stok_ton', $komoditas?->stok_ton ?? 10) }}" min="0" required>
        @error('stok_ton') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-2">
        <label for="ketahanan_hari" class="form-label">Ketahanan (Hari) <span class="text-danger">*</span></label>
        <input type="number" class="form-control @error('ketahanan_hari') is-invalid @enderror" id="ketahanan_hari" name="ketahanan_hari" value="{{ old('ketahanan_hari', $komoditas?->ketahanan_hari ?? 7) }}" min="0" required>
        @error('ketahanan_hari') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-2">
        <label for="status_stok" class="form-label">Status Stok <span class="text-danger">*</span></label>
        <select class="form-select @error('status_stok') is-invalid @enderror" id="status_stok" name="status_stok" required>
            @foreach ($statusList as $s)
                <option value="{{ $s }}" @selected(old('status_stok', $komoditas?->status_stok) === $s)>{{ $s }}</option>
            @endforeach
        </select>
        @error('status_stok') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
</div>
