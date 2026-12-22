<?php

namespace Modules\Komoditas\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Modules\Komoditas\Http\Requests\KomoditasRequest;
use Modules\Komoditas\Models\KomoditasHarga;

class KomoditasController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $request->string('search')->trim()->toString();
        $wilayah = $request->string('wilayah')->trim()->toString();
        $kawasan = $request->string('kawasan')->trim()->toString();
        $provinsi = $request->string('provinsi')->trim()->toString();
        $zonaHet = $request->string('zona_het')->trim()->toString();
        $status = $request->string('status')->trim()->toString();

        $komoditasList = KomoditasHarga::query()
            ->with('updater:id,name,role')
            ->when($search !== '', function (Builder $query) use ($search) {
                $query->where(function (Builder $q) use ($search) {
                    $q->where('nama_komoditas', 'like', "%{$search}%")
                        ->orWhere('kawasan', 'like', "%{$search}%")
                        ->orWhere('provinsi', 'like', "%{$search}%")
                        ->orWhere('zona_het', 'like', "%{$search}%")
                        ->orWhere('wilayah', 'like', "%{$search}%")
                        ->orWhere('nama_gudang', 'like', "%{$search}%")
                        ->orWhere('nomor_sk_bapanas', 'like', "%{$search}%");
                });
            })
            ->when($wilayah !== '', fn (Builder $query) => $query->where('wilayah', $wilayah))
            ->when($kawasan !== '', fn (Builder $query) => $query->where('kawasan', $kawasan))
            ->when($provinsi !== '', fn (Builder $query) => $query->where('provinsi', $provinsi))
            ->when($zonaHet !== '', fn (Builder $query) => $query->where('zona_het', $zonaHet))
            ->when($status !== '', fn (Builder $query) => $query->where('status_stok', $status))
            ->orderBy('ketahanan_hari')
            ->get();

        return response()->json($komoditasList);
    }

    public function show(int|string $id): JsonResponse
    {
        return response()->json($this->findKomoditas($id)->load('updater:id,name,role'));
    }

    public function store(KomoditasRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['updated_by'] = $request->user()?->id;
        $data['kawasan'] = $data['kawasan'] ?? 'Kawasan Tengah';
        $data['provinsi'] = $data['provinsi'] ?? 'Nusa Tenggara Timur';
        $data['zona_het'] = $data['zona_het'] ?? 'Zona 2';
        $data['nama_gudang'] = $data['nama_gudang'] ?? 'Gudang Bulog '.$data['wilayah'];
        $data['kapasitas_gudang_ton'] = $data['kapasitas_gudang_ton'] ?? max(150.0, (float) $data['stok_ton']);
        $data['konsumsi_harian_ton'] = $data['konsumsi_harian_ton'] ?? 6.0;
        $data['nomor_sk_bapanas'] = $data['nomor_sk_bapanas'] ?? "Perbadan Pangan No. 5/2024 ({$data['zona_het']})";

        if (! isset($data['ketahanan_hari'])) {
            $data['ketahanan_hari'] = (int) floor($data['stok_ton'] / max((float) $data['konsumsi_harian_ton'], 0.1));
        }

        if (! isset($data['status_stok'])) {
            $data['status_stok'] = $this->deriveStatusStok((int) $data['ketahanan_hari']);
        }

        $item = KomoditasHarga::create($data)->load('updater:id,name,role');

        return response()->json($item, 201);
    }

    public function update(KomoditasRequest $request, int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);
        $data = $request->validated();
        $data['updated_by'] = $request->user()?->id;

        if (! isset($data['ketahanan_hari']) && (isset($data['stok_ton']) || isset($data['konsumsi_harian_ton']))) {
            $stok = (float) ($data['stok_ton'] ?? $item->stok_ton);
            $konsumsi = max((float) ($data['konsumsi_harian_ton'] ?? $item->konsumsi_harian_ton ?: 6.0), 0.1);
            $data['ketahanan_hari'] = (int) floor($stok / $konsumsi);
        }

        if (! isset($data['status_stok']) && isset($data['ketahanan_hari'])) {
            $data['status_stok'] = $this->deriveStatusStok((int) $data['ketahanan_hari']);
        }

        $item->update($data);

        return response()->json($item->fresh()->load('updater:id,name,role'));
    }

    /**
     * Endpoint khusus Petugas Logistik & Admin: update volume stok fisik gudang penyangga (UC-07).
     */
    public function updateStok(Request $request, int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);

        $validated = $request->validate([
            'nama_gudang' => ['sometimes', 'required', 'string', 'max:120'],
            'kapasitas_gudang_ton' => ['sometimes', 'required', 'numeric', 'min:1'],
            'konsumsi_harian_ton' => ['sometimes', 'required', 'numeric', 'min:0.1'],
            'stok_ton' => ['required', 'numeric', 'min:0'],
        ], [
            'stok_ton.required' => 'Volume stok fisik wajib diisi.',
            'stok_ton.min' => 'Volume stok fisik tidak boleh negatif.',
        ]);

        $kapasitas = (float) ($validated['kapasitas_gudang_ton'] ?? $item->kapasitas_gudang_ton);
        $stok = (float) $validated['stok_ton'];
        $konsumsi = max((float) ($validated['konsumsi_harian_ton'] ?? $item->konsumsi_harian_ton ?: 6.0), 0.1);

        if ($stok > $kapasitas) {
            return response()->json([
                'message' => "Angka stok tidak valid atau melebihi kapasitas maksimal gudang ({$kapasitas} ton).",
                'errors' => [
                    'stok_ton' => ["Melebihi kapasitas maksimal gudang ({$kapasitas} ton)."],
                ],
            ], 422);
        }

        $ketahananHari = (int) floor($stok / $konsumsi);

        $item->update([
            'nama_gudang' => $validated['nama_gudang'] ?? $item->nama_gudang,
            'kapasitas_gudang_ton' => $kapasitas,
            'konsumsi_harian_ton' => $konsumsi,
            'stok_ton' => $stok,
            'ketahanan_hari' => $ketahananHari,
            'status_stok' => $this->deriveStatusStok($ketahananHari),
            'updated_by' => $request->user()->id,
        ]);

        return response()->json($item->fresh()->load('updater:id,name,role'));
    }

    public function destroy(int|string $id): JsonResponse
    {
        $item = $this->findKomoditas($id);
        $item->delete();

        return response()->json([
            'message' => 'Data komoditas berhasil dihapus.',
        ]);
    }

    private function findKomoditas(int|string $id): KomoditasHarga
    {
        $item = KomoditasHarga::find($id);

        if (! $item) {
            abort(404, 'Data komoditas tidak ditemukan.');
        }

        return $item;
    }

    private function deriveStatusStok(int $ketahananHari): string
    {
        if ($ketahananHari < 4) {
            return 'Kritis';
        }
        if ($ketahananHari <= 7) {
            return 'Waspada';
        }

        return 'Aman';
    }
}
