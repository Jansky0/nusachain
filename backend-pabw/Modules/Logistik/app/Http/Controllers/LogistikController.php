<?php

namespace Modules\Logistik\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Logistik\Http\Requests\LogistikRequest;
use Modules\Logistik\Models\KapalLogistik;

class LogistikController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $request->string('search')->trim()->toString();
        $status = $request->string('status')->trim()->toString();
        $kawasan = $request->string('kawasan')->trim()->toString();

        $kapals = KapalLogistik::query()
            ->with('updater:id,name,role')
            ->when($search !== '', function (Builder $query) use ($search) {
                $query->where(function (Builder $q) use ($search) {
                    $q->where('kode_kapal', 'like', "%{$search}%")
                        ->orWhere('mmsi', 'like', "%{$search}%")
                        ->orWhere('kawasan', 'like', "%{$search}%")
                        ->orWhere('nama_kapal', 'like', "%{$search}%")
                        ->orWhere('koridor_trayek', 'like', "%{$search}%")
                        ->orWhere('rute_asal', 'like', "%{$search}%")
                        ->orWhere('rute_tujuan', 'like', "%{$search}%")
                        ->orWhere('lokasi_perairan', 'like', "%{$search}%")
                        ->orWhere('muatan_utama', 'like', "%{$search}%");
                });
            })
            ->when($status !== '', fn (Builder $query) => $query->where('status_pelayaran', $status))
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->orderBy('eta_tiba')
            ->get();

        return response()->json($kapals);
    }

    public function show(int|string $id): JsonResponse
    {
        return response()->json($this->findKapal($id)->load('updater:id,name,role'));
    }

    public function store(LogistikRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['kawasan'] = $data['kawasan'] ?? 'Kawasan Tengah';
        $data['updated_by'] = $request->user()?->id;
        $data['kecepatan_knot'] = $data['kecepatan_knot'] ?? 10.0;
        $data['haluan_derajat'] = $data['haluan_derajat'] ?? 45;

        $kapal = KapalLogistik::create($data)->load('updater:id,name,role');

        return response()->json($kapal, 201);
    }

    public function update(LogistikRequest $request, int|string $id): JsonResponse
    {
        $kapal = $this->findKapal($id);
        $data = $request->validated();
        $data['kawasan'] = $data['kawasan'] ?? 'Kawasan Tengah';
        $data['updated_by'] = $request->user()?->id;

        $kapal->update($data);

        return response()->json($kapal->fresh()->load('updater:id,name,role'));
    }

    public function destroy(int|string $id): JsonResponse
    {
        $kapal = $this->findKapal($id);
        $kapal->delete();

        return response()->json([
            'message' => 'Data kapal logistik berhasil dihapus.',
        ]);
    }

    private function findKapal(int|string $id): KapalLogistik
    {
        $kapal = KapalLogistik::find($id);

        if (! $kapal) {
            abort(404, 'Data kapal logistik tidak ditemukan.');
        }

        return $kapal;
    }
}
