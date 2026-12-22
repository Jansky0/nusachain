@extends('layouts.app')

@section('title', 'Tambah Jadwal Kapal')

@section('content')
    <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
            <h4 class="mb-1">Tambah Jadwal Kapal Logistik</h4>
            <p class="text-muted mb-0 small">Input armada Tol Laut atau kapal perintis baru ke sistem NusaChain.</p>
        </div>
        <a href="{{ route('logistik.index') }}" class="btn btn-light border">
            <i class="bi bi-arrow-left me-1"></i> Kembali
        </a>
    </div>

    <div class="card">
        <div class="card-body p-4">
            <form method="POST" action="{{ route('logistik.store') }}">
                @csrf
                @include('logistik::partials.form')
                <div class="d-flex justify-content-end gap-2 mt-4">
                    <a href="{{ route('logistik.index') }}" class="btn btn-light border">Batal</a>
                    <button type="submit" class="btn btn-primary">
                        <i class="bi bi-save me-1"></i> Simpan Jadwal
                    </button>
                </div>
            </form>
        </div>
    </div>
@endsection
