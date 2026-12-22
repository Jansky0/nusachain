@extends('layouts.guest')

@section('title', 'Login')

@section('content')
    <h5 class="mb-1">Masuk ke NusaChain</h5>
    <p class="text-muted small mb-4">Gunakan email dan password akun Dinas atau Warga.</p>

    <form method="POST" action="{{ route('login.store') }}">
        @csrf

        <div class="mb-3">
            <label for="email" class="form-label">Email</label>
            <input type="email" class="form-control @error('email') is-invalid @enderror" id="email" name="email" value="{{ old('email') }}" placeholder="nama@nusachain.id" required autofocus autocomplete="username">
            @error('email')
                <div class="invalid-feedback">{{ $message }}</div>
            @enderror
        </div>

        <div class="mb-3">
            <label for="password" class="form-label">Password</label>
            <div class="input-group has-validation">
                <input type="password" class="form-control @error('password') is-invalid @enderror" id="password" name="password" required autocomplete="current-password">
                <button type="button" class="btn btn-outline-secondary" data-toggle-password="password" aria-label="Tampilkan password">
                    <i class="bi bi-eye"></i>
                </button>
                @error('password')
                    <div class="invalid-feedback">{{ $message }}</div>
                @enderror
            </div>
        </div>

        <div class="mb-4 form-check">
            <input type="checkbox" class="form-check-input" id="remember" name="remember">
            <label class="form-check-label" for="remember">Ingat saya</label>
        </div>

        <button type="submit" class="btn btn-primary w-100">Masuk</button>
    </form>

    <div class="mt-4 pt-3 border-top">
        <div class="small text-muted mb-2">Akun Demo (klik untuk isi otomatis):</div>
        <div class="d-grid gap-2">
            <button type="button" class="btn btn-sm btn-light border text-start d-flex justify-content-between align-items-center" onclick="fillDemo('admin@nusachain.id', 'password')">
                <span><strong>Admin Dinas:</strong> admin@nusachain.id</span>
                <span class="badge text-bg-primary">Admin</span>
            </button>
            <button type="button" class="btn btn-sm btn-light border text-start d-flex justify-content-between align-items-center" onclick="fillDemo('warga@nusachain.id', 'password')">
                <span><strong>Warga Pelapor:</strong> warga@nusachain.id</span>
                <span class="badge text-bg-secondary">User</span>
            </button>
        </div>
    </div>

    <p class="text-center small text-muted mt-4 mb-0">
        Belum punya akun? <a href="{{ route('register') }}">Daftar di sini</a>
    </p>
@endsection

@push('scripts')
<script>
    function fillDemo(email, password) {
        document.getElementById('email').value = email;
        document.getElementById('password').value = password;
    }
</script>
@endpush
