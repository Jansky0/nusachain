<?php

namespace Modules\Komoditas\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Komoditas\Models\KomoditasHarga;

class KomoditasRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $isUpdate = $this->isMethod('PATCH') || $this->isMethod('PUT');
        $req = $isUpdate ? ['sometimes', 'required'] : ['required'];

        return [
            'nama_komoditas' => [...$req, 'string', 'max:120'],
            'satuan' => [...$req, 'string', 'max:20'],
            'kawasan' => ['sometimes', 'nullable', Rule::in(KomoditasHarga::KAWASAN_LIST)],
            'provinsi' => ['sometimes', 'nullable', 'string', 'max:80'],
            'wilayah' => [...$req, 'string', 'max:100'],
            'nama_gudang' => ['sometimes', 'nullable', 'string', 'max:120'],
            'het_resmi' => [...$req, 'integer', 'min:100'],
            'jenis_harga_acuan' => ['sometimes', 'nullable', Rule::in(KomoditasHarga::JENIS_HARGA_ACUAN_LIST)],
            'zona_het' => ['sometimes', 'nullable', Rule::in(KomoditasHarga::ZONA_HET_LIST)],
            'nomor_sk_bapanas' => ['sometimes', 'nullable', 'string', 'max:120'],
            'sumber_harga' => ['sometimes', 'nullable', 'string', 'max:150'],
            'tanggal_berlaku_acuan' => ['sometimes', 'nullable', 'date'],
            'sumber_data' => ['sometimes', 'nullable', 'string', 'max:40'],
            'harga_pasar' => [...$req, 'integer', 'min:100'],
            'stok_ton' => [...$req, 'numeric', 'min:0'],
            'kapasitas_gudang_ton' => ['sometimes', 'nullable', 'numeric', 'min:1'],
            'konsumsi_harian_ton' => ['sometimes', 'nullable', 'numeric', 'min:0.1'],
            'ketahanan_hari' => ['sometimes', 'integer', 'min:0', 'max:365'],
            'status_stok' => ['sometimes', Rule::in(KomoditasHarga::STATUS_LIST)],
            'publikasikan_berita_het' => ['sometimes', 'boolean'],
            'alasan_perubahan_het' => ['required_if:publikasikan_berita_het,true,1', 'nullable', 'string', 'max:500'],
            'judul_berita_het' => ['sometimes', 'nullable', 'string', 'max:200'],
            'ringkasan_berita_het' => ['sometimes', 'nullable', 'string', 'max:500'],
            'isi_berita_het' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ];
    }

    public function messages(): array
    {
        return [
            'alasan_perubahan_het.required_if' => 'Alasan penyesuaian HET wajib diisi jika menerbitkan berita.',
        ];
    }
}
