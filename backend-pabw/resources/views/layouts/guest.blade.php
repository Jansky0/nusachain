<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    @include('layouts.partials.head')
</head>
<body>
    <div class="container">
        <div class="row justify-content-center align-items-center min-vh-100 py-4">
            <div class="col-sm-10 col-md-7 col-lg-5 col-xl-4">
                <div class="text-center mb-4">
                    <a href="{{ route('portal.index') }}" class="text-decoration-none text-dark">
                        <span class="mb-2 bg-primary text-white p-2 px-3 rounded-3 d-inline-block"><i class="bi bi-compass fs-3"></i></span>
                        <h5 class="fw-bold mb-0">{{ config('app.name', 'NusaChain') }}</h5>
                        <small class="text-muted">Transparansi Logistik Maritim & Harga 3T</small>
                    </a>
                </div>

                <div class="card shadow-sm">
                    <div class="card-body p-4">
                        @yield('content')
                    </div>
                </div>
            </div>
        </div>
    </div>

    @include('layouts.partials.scripts')
</body>
</html>
