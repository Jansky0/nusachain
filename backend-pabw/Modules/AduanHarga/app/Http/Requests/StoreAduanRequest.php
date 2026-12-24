<?php

namespace Modules\AduanHarga\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Logistik\Models\KapalLogistik;

class StoreAduanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nama_pelapor' => ['sometimes', 'nullable', 'string', 'max:100'],
            'no_telepon_pelapor' => ['sometimes', 'nullable', 'string', 'max:25'],
            'kawasan' => ['sometimes', 'nullable', Rule::in(KapalLogistik::KAWASAN_LIST)],
            'provinsi' => ['sometimes', 'nullable', 'string', 'max:80'],
            'wilayah' => ['required', 'string', 'max:100'],
            'lokasi_pasar' => ['required', 'string', 'max:150'],
            'nama_komoditas' => ['required', 'string', 'max:120'],
            'satuan' => ['nullable', 'string', 'max:20'],
            'jenis_harga_acuan' => ['nullable', Rule::in(\Modules\Komoditas\Models\KomoditasHarga::JENIS_HARGA_ACUAN_LIST)],
            'komoditas_id' => ['nullable', 'integer', 'exists:komoditas_hargas,id'],
            'reported_at' => ['nullable', 'date'],
            'kategori_penyebab' => ['nullable', Rule::in(AduanHarga::KATEGORI_PENYEBAB_LIST)],
            'harga_dilaporkan' => ['required', 'integer', 'min:100'],
            'het_acuan' => ['nullable', 'integer', 'min:100'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'status_verifikasi' => ['nullable', Rule::in(AduanHarga::STATUS_LIST)],
            'catatan_disposisi' => ['nullable', 'string', 'max:1000'],
            'catatan_investigasi' => ['nullable', 'string', 'max:2000'],
            'ringkasan_publik' => ['nullable', 'string', 'max:500'],
            'assigned_to' => ['nullable', 'integer', 'exists:users,id'],
            'foto_bukti' => ['nullable', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf'],
        ];
    }

    public function messages(): array
    {
        return [
            'wilayah.required' => 'Wilayah wajib diisi.',
            'lokasi_pasar.required' => 'Lokasi pasar atau toko wajib diisi.',
            'nama_komoditas.required' => 'Nama komoditas wajib diisi.',
            'harga_dilaporkan.required' => 'Harga yang dilaporkan wajib diisi.',
            'harga_dilaporkan.integer' => 'Harga yang dilaporkan harus berupa angka.',
            'het_acuan.integer' => 'HET acuan harus berupa angka.',
            'foto_bukti.max' => 'Ukuran file bukti maksimal 5 MB.',
            'foto_bukti.mimes' => 'Format file bukti harus JPG, JPEG, PNG, WEBP, atau PDF.',
            'foto_bukti.uploaded' => 'File bukti gagal diunggah, periksa ukuran file.',
        ];
    }
}
