<?php

namespace Modules\Logistik\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Modules\Logistik\Models\KapalLogistik;

class LogistikRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $routeParam = $this->route('id') ?? $this->route('logistik');
        $kapalId = is_object($routeParam) ? $routeParam->id : $routeParam;
        $isUpdate = $this->isMethod('PATCH') || $this->isMethod('PUT');
        $req = $isUpdate ? ['sometimes', 'required'] : ['required'];

        return [
            'kode_kapal' => [
                ...$req,
                'string',
                'max:30',
                Rule::unique('kapal_logistiks', 'kode_kapal')->ignore($kapalId),
            ],
            'mmsi' => ['sometimes', 'nullable', 'string', 'max:30'],
            'kawasan' => ['sometimes', 'nullable', Rule::in(KapalLogistik::KAWASAN_LIST)],
            'nama_kapal' => [...$req, 'string', 'max:120'],
            'koridor_trayek' => ['sometimes', 'nullable', 'string', 'max:80'],
            'rute_asal' => [...$req, 'string', 'max:100'],
            'pelabuhan_transit' => ['sometimes', 'nullable', 'string', 'max:100'],
            'rute_tujuan' => [...$req, 'string', 'max:100'],
            'lokasi_perairan' => ['sometimes', 'nullable', 'string', 'max:100'],
            'muatan_utama' => [...$req, 'string', 'max:150'],
            'kapasitas_ton' => [...$req, 'integer', 'min:1', 'max:100000'],
            'eta_tiba' => [...$req, 'date'],
            'tinggi_gelombang_m' => [...$req, 'numeric', 'min:0', 'max:20'],
            'kecepatan_knot' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:40'],
            'haluan_derajat' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:359'],
            'status_pelayaran' => [...$req, Rule::in(KapalLogistik::STATUS_LIST)],
            'persentase_progres' => [...$req, 'integer', 'min:0', 'max:100'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'catatan' => ['sometimes', 'nullable', 'string', 'max:500'],
            'sumber_data' => ['sometimes', 'nullable', 'string', 'max:40'],
        ];
    }
}
