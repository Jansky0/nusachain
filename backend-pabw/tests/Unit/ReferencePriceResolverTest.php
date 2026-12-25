<?php

namespace Tests\Unit;

use App\Services\ReferencePriceResolver;
use Carbon\Carbon;
use Modules\Komoditas\Models\KomoditasHarga;
use Tests\TestCase;

class ReferencePriceResolverTest extends TestCase
{
    public function test_reported_at_validation_rules(): void
    {
        $resolver = new ReferencePriceResolver;
        $now = Carbon::parse('2026-12-25T10:00:00Z');

        $valid = $resolver->evaluateReportedAt('2026-12-24T08:00:00Z', $now);
        $this->assertFalse($valid['clock_untrusted']);
        $this->assertSame('2026-12-24', $valid['effective_at']->toDateString());

        $future = $resolver->evaluateReportedAt('2026-12-25T12:00:00Z', $now);
        $this->assertTrue($future['clock_untrusted']);
        $this->assertSame('2026-12-25', $future['effective_at']->toDateString());

        $tooOld = $resolver->evaluateReportedAt('2026-10-01T00:00:00Z', $now);
        $this->assertTrue($tooOld['clock_untrusted']);
        $this->assertSame('2026-12-25', $tooOld['effective_at']->toDateString());
    }

    public function test_select_from_candidates_handles_expired_ambiguous_and_period_switch(): void
    {
        $resolver = new ReferencePriceResolver;
        $timeEval = $resolver->evaluateReportedAt('2026-12-10T00:00:00Z', Carbon::parse('2026-12-20T00:00:00Z'));

        $period1 = new KomoditasHarga([
            'het_resmi' => 12500,
            'jenis_harga_acuan' => 'HET',
            'sumber_harga' => 'Bapanas',
            'nomor_sk_bapanas' => 'SK-1',
            'tanggal_berlaku_acuan' => '2026-12-01',
            'tanggal_berakhir_acuan' => '2026-12-15',
            'versi_acuan' => 'v2026.1',
        ]);
        $period1->id = 1;

        $period2 = new KomoditasHarga([
            'het_resmi' => 13500,
            'jenis_harga_acuan' => 'HET',
            'sumber_harga' => 'Bapanas',
            'nomor_sk_bapanas' => 'SK-2',
            'tanggal_berlaku_acuan' => '2026-12-16',
            'tanggal_berakhir_acuan' => '2026-12-31',
            'versi_acuan' => 'v2026.2',
        ]);
        $period2->id = 2;

        // Picks period 1 for 2026-12-10
        $res1 = $resolver->selectFromCandidates(collect([$period1, $period2]), '2026-12-10', $timeEval);
        $this->assertSame(ReferencePriceResolver::STATUS_TERSEDIA, $res1['status']);
        $this->assertSame(12500, $res1['het_acuan']);
        $this->assertSame('v2026.1', $res1['versi_acuan']);

        // Expired after 2026-12-31
        $expired = $resolver->selectFromCandidates(collect([$period1, $period2]), '2027-01-05', $timeEval);
        $this->assertSame(ReferencePriceResolver::STATUS_BELUM_TERSEDIA, $expired['status']);
        $this->assertNull($expired['het_acuan']);

        // Overlapping active references -> Ambigu
        $overlap = new KomoditasHarga([
            'het_resmi' => 12900,
            'jenis_harga_acuan' => 'HET',
            'tanggal_berlaku_acuan' => '2026-12-05',
            'tanggal_berakhir_acuan' => '2026-12-20',
        ]);
        $overlap->id = 3;
        $ambiguous = $resolver->selectFromCandidates(collect([$period1, $overlap]), '2026-12-10', $timeEval);
        $this->assertSame(ReferencePriceResolver::STATUS_AMBIGU, $ambiguous['status']);
        $this->assertNull($ambiguous['het_acuan']);
    }

    public function test_select_from_candidates_preserves_hap_distinct_from_het(): void
    {
        $resolver = new ReferencePriceResolver;
        $timeEval = $resolver->evaluateReportedAt('2026-12-20T00:00:00Z', Carbon::parse('2026-12-20T00:00:00Z'));

        $hap = new KomoditasHarga([
            'het_resmi' => 17500,
            'jenis_harga_acuan' => 'HAP',
            'sumber_harga' => 'Panel Harga Bapanas',
            'nomor_sk_bapanas' => 'Perbadan No. 11/2023',
            'tanggal_berlaku_acuan' => '2026-01-01',
        ]);
        $hap->id = 9;

        $res = $resolver->selectFromCandidates(collect([$hap]), '2026-12-20', $timeEval);
        $this->assertSame(ReferencePriceResolver::STATUS_TERSEDIA, $res['status']);
        $this->assertSame('HAP', $res['jenis_harga_acuan']);
        $this->assertSame(17500, $res['het_acuan']);
    }
}
