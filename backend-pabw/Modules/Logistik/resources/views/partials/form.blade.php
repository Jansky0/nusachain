@php($kapal = $kapal ?? null)
<div class="row g-3">
    <div class="col-md-4">
        <label for="kode_kapal" class="form-label">Kode Kapal <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('kode_kapal') is-invalid @enderror" id="kode_kapal" name="kode_kapal" value="{{ old('kode_kapal', $kapal?->kode_kapal) }}" placeholder="TL-13-KM01" required>
        @error('kode_kapal') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-8">
        <label for="nama_kapal" class="form-label">Nama Kapal <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('nama_kapal') is-invalid @enderror" id="nama_kapal" name="nama_kapal" value="{{ old('nama_kapal', $kapal?->nama_kapal) }}" placeholder="KM Logistik Nusantara 3" required>
        @error('nama_kapal') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-6">
        <label for="rute_asal" class="form-label">Pelabuhan Asal <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('rute_asal') is-invalid @enderror" id="rute_asal" name="rute_asal" value="{{ old('rute_asal', $kapal?->rute_asal) }}" placeholder="Tenau (Kupang)" required>
        @error('rute_asal') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-6">
        <label for="rute_tujuan" class="form-label">Pelabuhan Tujuan <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('rute_tujuan') is-invalid @enderror" id="rute_tujuan" name="rute_tujuan" value="{{ old('rute_tujuan', $kapal?->rute_tujuan) }}" placeholder="Kalabahi (Alor)" required>
        @error('rute_tujuan') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-8">
        <label for="muatan_utama" class="form-label">Muatan Utama <span class="text-danger">*</span></label>
        <input type="text" class="form-control @error('muatan_utama') is-invalid @enderror" id="muatan_utama" name="muatan_utama" value="{{ old('muatan_utama', $kapal?->muatan_utama) }}" placeholder="Beras Bulog, Minyak Goreng, LPG" required>
        @error('muatan_utama') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-4">
        <label for="kapasitas_ton" class="form-label">Kapasitas (Ton) <span class="text-danger">*</span></label>
        <input type="number" class="form-control @error('kapasitas_ton') is-invalid @enderror" id="kapasitas_ton" name="kapasitas_ton" value="{{ old('kapasitas_ton', $kapal?->kapasitas_ton ?? 250) }}" min="1" required>
        @error('kapasitas_ton') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-3">
        <label for="eta_tiba" class="form-label">ETA Tiba <span class="text-danger">*</span></label>
        <input type="date" class="form-control @error('eta_tiba') is-invalid @enderror" id="eta_tiba" name="eta_tiba" value="{{ old('eta_tiba', $kapal?->eta_tiba?->format('Y-m-d')) }}" required>
        @error('eta_tiba') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-3">
        <label for="tinggi_gelombang_m" class="form-label">Gelombang (m) <span class="text-danger">*</span></label>
        <input type="number" step="0.1" class="form-control @error('tinggi_gelombang_m') is-invalid @enderror" id="tinggi_gelombang_m" name="tinggi_gelombang_m" value="{{ old('tinggi_gelombang_m', $kapal?->tinggi_gelombang_m ?? 1.2) }}" min="0" max="20" required>
        @error('tinggi_gelombang_m') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-3">
        <label for="status_pelayaran" class="form-label">Status Pelayaran <span class="text-danger">*</span></label>
        <select class="form-select @error('status_pelayaran') is-invalid @enderror" id="status_pelayaran" name="status_pelayaran" required>
            @foreach ($statusList as $s)
                <option value="{{ $s }}" @selected(old('status_pelayaran', $kapal?->status_pelayaran) === $s)>{{ $s }}</option>
            @endforeach
        </select>
        @error('status_pelayaran') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-3">
        <label for="persentase_progres" class="form-label">Progres (%) <span class="text-danger">*</span></label>
        <input type="number" class="form-control @error('persentase_progres') is-invalid @enderror" id="persentase_progres" name="persentase_progres" value="{{ old('persentase_progres', $kapal?->persentase_progres ?? 50) }}" min="0" max="100" required>
        @error('persentase_progres') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-6">
        <label for="latitude" class="form-label">Latitude Posisi</label>
        <input type="number" step="0.000001" class="form-control @error('latitude') is-invalid @enderror" id="latitude" name="latitude" value="{{ old('latitude', $kapal?->latitude) }}" placeholder="-9.123456">
        @error('latitude') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-md-6">
        <label for="longitude" class="form-label">Longitude Posisi</label>
        <input type="number" step="0.000001" class="form-control @error('longitude') is-invalid @enderror" id="longitude" name="longitude" value="{{ old('longitude', $kapal?->longitude) }}" placeholder="124.456789">
        @error('longitude') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
    <div class="col-12">
        <label for="catatan" class="form-label">Catatan Pelayaran / Cuaca BMKG</label>
        <textarea class="form-control @error('catatan') is-invalid @enderror" id="catatan" name="catatan" rows="2" placeholder="Contoh: Menunggu redanya gelombang di Selat Pantar...">{{ old('catatan', $kapal?->catatan) }}</textarea>
        @error('catatan') <div class="invalid-feedback">{{ $message }}</div> @enderror
    </div>
</div>
