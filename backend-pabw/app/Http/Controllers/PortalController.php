<?php

namespace App\Http\Controllers;

use App\Models\BeritaLaporan;
use Illuminate\View\View;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;

class PortalController extends Controller
{
    public function __invoke(): View
    {
        $kapals = KapalLogistik::query()->orderBy('eta_tiba')->get();
        $komoditas = KomoditasHarga::query()->orderBy('ketahanan_hari')->get();
        $aduanTerbaru = AduanHarga::query()->latest()->take(5)->get();
        $beritas = BeritaLaporan::query()->orderByDesc('tanggal_terbit')->orderByDesc('id')->get();

        $kapalTertunda = $kapals->where('status_pelayaran', 'Tertunda Cuaca')->first();
        $maxGelombang = $kapals->max('tinggi_gelombang_m') ?? 1.0;

        return view('portal', [
            'kapals' => $kapals,
            'komoditas' => $komoditas,
            'aduanTerbaru' => $aduanTerbaru,
            'beritas' => $beritas,
            'kapalTertunda' => $kapalTertunda,
            'maxGelombang' => $maxGelombang,
        ]);
    }
}
