<?php

namespace App\Services;

use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Modules\Komoditas\Models\KomoditasHarga;

class ReferencePriceResolver
{
    public const STATUS_TERSEDIA = 'Tersedia';

    public const STATUS_BELUM_TERSEDIA = 'Belum Tersedia';

    public const STATUS_AMBIGU = 'Ambigu';

    public const STATUS_INVALID_KOMODITAS = 'InvalidKomoditasId';

    public const MAX_OFFLINE_DAYS = 30;

    public const MAX_FUTURE_MINUTES = 5;

    /**
     * Validate offline reported_at against server clock.
     *
     * Accepts timestamps within [now - 30 days, now + 5 minutes].
     * Untrusted timestamps fall back to server now() and flag clock_untrusted = true.
     *
     * @return array{effective_at: CarbonInterface, reported_at: ?CarbonInterface, clock_untrusted: bool, note: ?string}
     */
    public function evaluateReportedAt(?string $reportedAtRaw, ?CarbonInterface $now = null): array
    {
        $serverNow = $now ? Carbon::instance($now) : now();

        if ($reportedAtRaw === null || trim($reportedAtRaw) === '') {
            return [
                'effective_at' => $serverNow,
                'reported_at' => null,
                'clock_untrusted' => false,
                'note' => null,
            ];
        }

        try {
            $parsed = Carbon::parse($reportedAtRaw);
        } catch (\Throwable) {
            return [
                'effective_at' => $serverNow,
                'reported_at' => null,
                'clock_untrusted' => true,
                'note' => 'Format waktu perangkat tidak valid; acuan dievaluasi berdasarkan waktu terima server.',
            ];
        }

        if ($parsed->greaterThan($serverNow->copy()->addMinutes(self::MAX_FUTURE_MINUTES))) {
            return [
                'effective_at' => $serverNow,
                'reported_at' => null,
                'clock_untrusted' => true,
                'note' => 'Waktu perangkat di masa depan (tidak tepercaya); acuan dievaluasi berdasarkan waktu terima server.',
            ];
        }

        if ($parsed->lessThan($serverNow->copy()->subDays(self::MAX_OFFLINE_DAYS))) {
            return [
                'effective_at' => $serverNow,
                'reported_at' => $parsed,
                'clock_untrusted' => true,
                'note' => 'Waktu perangkat lebih dari 30 hari lalu; acuan dievaluasi berdasarkan waktu terima server.',
            ];
        }

        return [
            'effective_at' => $parsed,
            'reported_at' => $parsed,
            'clock_untrusted' => false,
            'note' => null,
        ];
    }

    /**
     * Resolve authoritative reference price strictly from backend data.
     * Never falls back across commodities or regions. Never uses client het_acuan.
     *
     * @return array{
     *   status: string,
     *   komoditas: ?KomoditasHarga,
     *   komoditas_id: ?int,
     *   het_acuan: ?int,
     *   jenis_harga_acuan: ?string,
     *   sumber_harga_acuan: ?string,
     *   dasar_regulasi_acuan: ?string,
     *   versi_acuan: ?string,
     *   effective_at: CarbonInterface,
     *   reported_at: ?CarbonInterface,
     *   clock_untrusted: bool,
     *   clock_note: ?string,
     *   error_message: ?string
     * }
     */
    public function resolve(
        ?int $komoditasId,
        string $wilayah,
        string $namaKomoditas,
        ?string $satuan = null,
        ?string $jenisAcuan = null,
        ?string $reportedAtRaw = null,
        ?CarbonInterface $now = null,
    ): array {
        $timeEval = $this->evaluateReportedAt($reportedAtRaw, $now);
        $effectiveAt = $timeEval['effective_at'];
        $effectiveDate = $effectiveAt->toDateString();

        $normWilayah = mb_strtolower(trim($wilayah));
        $normKomoditas = mb_strtolower(trim($namaKomoditas));
        $normSatuan = $satuan !== null && trim($satuan) !== '' ? mb_strtolower(trim($satuan)) : 'kg';
        $normJenis = $jenisAcuan !== null && trim($jenisAcuan) !== '' ? mb_strtoupper(trim($jenisAcuan)) : null;

        if ($komoditasId !== null) {
            $candidate = KomoditasHarga::find($komoditasId);
            if (! $candidate) {
                return $this->emptyResult(self::STATUS_INVALID_KOMODITAS, $timeEval, 'ID komoditas acuan tidak ditemukan.');
            }

            $matchesWilayah = mb_strtolower(trim((string) $candidate->wilayah)) === $normWilayah;
            $matchesName = mb_strtolower(trim((string) $candidate->nama_komoditas)) === $normKomoditas;
            $matchesSatuan = $satuan === null || trim($satuan) === ''
                || mb_strtolower(trim((string) ($candidate->satuan ?: 'kg'))) === $normSatuan;
            $matchesJenis = $normJenis === null
                || mb_strtoupper(trim((string) ($candidate->jenis_harga_acuan ?: 'HET'))) === $normJenis;

            if (! $matchesWilayah || ! $matchesName || ! $matchesSatuan || ! $matchesJenis) {
                return $this->emptyResult(
                    self::STATUS_INVALID_KOMODITAS,
                    $timeEval,
                    'komoditas_id tidak cocok dengan nama komoditas, wilayah, satuan, atau jenis harga acuan yang dilaporkan.',
                );
            }

            $candidates = collect([$candidate]);
        } else {
            $candidates = KomoditasHarga::query()
                ->whereRaw('LOWER(TRIM(wilayah)) = ?', [$normWilayah])
                ->whereRaw('LOWER(TRIM(nama_komoditas)) = ?', [$normKomoditas])
                ->whereRaw('LOWER(TRIM(COALESCE(satuan, \'kg\'))) = ?', [$normSatuan])
                ->when($normJenis !== null, function ($q) use ($normJenis) {
                    $q->whereRaw('UPPER(TRIM(COALESCE(jenis_harga_acuan, \'HET\'))) = ?', [$normJenis]);
                })
                ->get();
        }

        return $this->selectFromCandidates($candidates, $effectiveDate, $timeEval);
    }

    /**
     * Pure selection helper for unit testing period validity & overlap rules.
     *
     * @param  Collection<int, KomoditasHarga>  $candidates
     * @param  array{effective_at: CarbonInterface, reported_at: ?CarbonInterface, clock_untrusted: bool, note: ?string}  $timeEval
     */
    public function selectFromCandidates(Collection $candidates, string $effectiveDate, array $timeEval): array
    {
        $valid = $candidates->filter(function (KomoditasHarga $item) use ($effectiveDate) {
            $start = $item->tanggal_berlaku_acuan
                ? Carbon::parse($item->tanggal_berlaku_acuan)->toDateString()
                : null;
            $end = $item->tanggal_berakhir_acuan
                ? Carbon::parse($item->tanggal_berakhir_acuan)->toDateString()
                : null;

            if ($start !== null && $start > $effectiveDate) {
                return false;
            }
            if ($end !== null && $end < $effectiveDate) {
                return false;
            }

            return true;
        })->values();

        if ($valid->isEmpty()) {
            return $this->emptyResult(self::STATUS_BELUM_TERSEDIA, $timeEval, null);
        }

        if ($valid->count() > 1) {
            return $this->emptyResult(self::STATUS_AMBIGU, $timeEval, null);
        }

        /** @var KomoditasHarga $selected */
        $selected = $valid->first();
        $jenis = trim((string) ($selected->jenis_harga_acuan ?: 'HET'));
        $versi = trim((string) ($selected->versi_acuan ?: ''));
        if ($versi === '') {
            $versi = $selected->tanggal_berlaku_acuan
                ? Carbon::parse($selected->tanggal_berlaku_acuan)->toDateString()
                : 'v1';
        }

        return [
            'status' => self::STATUS_TERSEDIA,
            'komoditas' => $selected,
            'komoditas_id' => $selected->id,
            'het_acuan' => (int) $selected->het_resmi,
            'jenis_harga_acuan' => $jenis,
            'sumber_harga_acuan' => $selected->sumber_harga ?: null,
            'dasar_regulasi_acuan' => $selected->nomor_sk_bapanas ?: null,
            'versi_acuan' => $versi,
            'effective_at' => $timeEval['effective_at'],
            'reported_at' => $timeEval['reported_at'],
            'clock_untrusted' => $timeEval['clock_untrusted'],
            'clock_note' => $timeEval['note'],
            'error_message' => null,
        ];
    }

    /**
     * @param  array{effective_at: CarbonInterface, reported_at: ?CarbonInterface, clock_untrusted: bool, note: ?string}  $timeEval
     */
    private function emptyResult(string $status, array $timeEval, ?string $errorMessage): array
    {
        return [
            'status' => $status,
            'komoditas' => null,
            'komoditas_id' => null,
            'het_acuan' => null,
            'jenis_harga_acuan' => null,
            'sumber_harga_acuan' => null,
            'dasar_regulasi_acuan' => null,
            'versi_acuan' => null,
            'effective_at' => $timeEval['effective_at'],
            'reported_at' => $timeEval['reported_at'],
            'clock_untrusted' => $timeEval['clock_untrusted'],
            'clock_note' => $timeEval['note'],
            'error_message' => $errorMessage,
        ];
    }
}
