<?php

namespace Modules\AduanHarga\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Logistik\Models\KapalLogistik;

class UpdateAduanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nama_pelapor' => ['sometimes', 'required', 'string', 'max:100'],
            'no_telepon_pelapor' => ['sometimes', 'nullable', 'string', 'max:25'],
            'kawasan' => ['sometimes', 'nullable', Rule::in(KapalLogistik::KAWASAN_LIST)],
            'provinsi' => ['sometimes', 'nullable', 'string', 'max:80'],
            'wilayah' => ['sometimes', 'required', 'string', 'max:100'],
            'lokasi_pasar' => ['sometimes', 'required', 'string', 'max:150'],
            'nama_komoditas' => ['sometimes', 'required', 'string', 'max:120'],
            'komoditas_id' => ['sometimes', 'nullable', 'integer', 'exists:komoditas_hargas,id'],
            'kategori_penyebab' => ['sometimes', 'nullable', Rule::in(AduanHarga::KATEGORI_PENYEBAB_LIST)],
            'harga_dilaporkan' => ['sometimes', 'required', 'integer', 'min:100'],
            'het_acuan' => ['sometimes', 'required', 'integer', 'min:100'],
            'keterangan' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'status_verifikasi' => ['sometimes', 'nullable', Rule::in(AduanHarga::STATUS_LIST)],
            'catatan_disposisi' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'catatan_investigasi' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'alasan_penolakan' => ['required_if:status_verifikasi,Ditolak', 'nullable', 'string', 'max:1000'],
            'ringkasan_publik' => ['sometimes', 'nullable', 'string', 'max:500'],
            'assigned_to' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'publikasikan_berita' => ['sometimes', 'boolean'],
            'foto_bukti' => ['nullable', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf'],
            'bukti_tindak_lanjut' => ['nullable', 'file', 'max:5120', 'mimes:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf'],
            'remove_foto' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'harga_dilaporkan.integer' => 'Harga yang dilaporkan harus berupa angka.',
            'het_acuan.integer' => 'HET acuan harus berupa angka.',
            'alasan_penolakan.required_if' => 'Alasan penolakan wajib diisi ketika menolak laporan.',
            'foto_bukti.max' => 'Ukuran file bukti maksimal 5 MB.',
            'foto_bukti.mimes' => 'Format file bukti harus JPG, JPEG, PNG, WEBP, atau PDF.',
            'bukti_tindak_lanjut.max' => 'Ukuran bukti tindak lanjut maksimal 5 MB.',
            'bukti_tindak_lanjut.mimes' => 'Format bukti tindak lanjut harus JPG, JPEG, PNG, WEBP, atau PDF.',
        ];
    }
}
