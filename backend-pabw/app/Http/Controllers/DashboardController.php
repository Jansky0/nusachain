<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;

class DashboardController extends Controller
{
    public function __invoke(Request $request): View
    {
        $totalKapal = KapalLogistik::count();
        $kapalTertunda = KapalLogistik::where('status_pelayaran', 'Tertunda Cuaca')->count();
        $komoditasDiatasHet = KomoditasHarga::whereColumn('harga_pasar', '>', 'het_resmi')->count();
        $ketahananTerendah = KomoditasHarga::min('ketahanan_hari') ?? 0;
        $totalAduan = AduanHarga::count();

        return view('dashboard', [
            'totalKapal' => $totalKapal,
            'kapalTertunda' => $kapalTertunda,
            'komoditasDiatasHet' => $komoditasDiatasHet,
            'ketahananTerendah' => $ketahananTerendah,
            'totalAduan' => $totalAduan,
            'totalUsers' => $request->user()->isAdmin() ? User::count() : null,
            'recentKapals' => KapalLogistik::orderBy('eta_tiba')->take(5)->get(),
            'recentAduans' => AduanHarga::latest()->take(5)->get(),
        ]);
    }
}
