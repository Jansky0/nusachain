@extends('layouts.app')

@section('title', 'Edit Komoditas')

@section('content')
    <div class="d-flex justify-content-between align-items-center mb-4">
        <div>
            <h4 class="mb-1">Edit Komoditas: {{ $komoditas->nama_komoditas }}</h4>
            <p class="text-muted mb-0 small">Perbarui harga pasar, HET resmi, atau sisa stok gudang.</p>
        </div>
        <a href="{{ route('komoditas.index') }}" class="btn btn-light border">
            <i class="bi bi-arrow-left me-1"></i> Kembali
        </a>
    </div>

    <div class="card">
        <div class="card-body p-4">
            <form method="POST" action="{{ route('komoditas.update', $komoditas) }}">
                @csrf
                @method('PUT')
                @include('komoditas::partials.form', ['komoditas' => $komoditas])
                <div class="d-flex justify-content-end gap-2 mt-4">
                    <a href="{{ route('komoditas.index') }}" class="btn btn-light border">Batal</a>
                    <button type="submit" class="btn btn-primary">
                        <i class="bi bi-save me-1"></i> Simpan Perubahan
                    </button>
                </div>
            </form>
        </div>
    </div>
@endsection
