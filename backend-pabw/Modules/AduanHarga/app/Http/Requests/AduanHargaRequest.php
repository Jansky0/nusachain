<?php

namespace Modules\AduanHarga\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\AduanHarga\Models\AduanHarga;

class AduanHargaRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nama_pelapor' => ['required', 'string', 'max:100'],
            'wilayah' => ['required', 'string', 'max:100'],
            'lokasi_pasar' => ['required', 'string', 'max:150'],
            'nama_komoditas' => ['required', 'string', 'max:120'],
            'harga_dilaporkan' => ['required', 'integer', 'min:100'],
            'het_acuan' => ['required', 'integer', 'min:100'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
            'status_verifikasi' => ['nullable', Rule::in(AduanHarga::STATUS_LIST)],
            'foto_bukti' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:2048'],
        ];
    }
}
