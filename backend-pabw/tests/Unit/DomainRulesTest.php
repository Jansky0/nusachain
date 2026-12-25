<?php

namespace Tests\Unit;

use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;
use PHPUnit\Framework\TestCase;

class DomainRulesTest extends TestCase
{
    public function test_complaint_lifecycle_statuses_are_explicitly_defined(): void
    {
        $this->assertContains('Menunggu Verifikasi', AduanHarga::STATUS_LIST);
        $this->assertContains('Dalam Pemeriksaan', AduanHarga::STATUS_LIST);
        $this->assertContains('Terverifikasi', AduanHarga::STATUS_LIST);
        $this->assertContains('Dalam Tindak Lanjut', AduanHarga::STATUS_LIST);
        $this->assertContains('Selesai', AduanHarga::STATUS_LIST);
        $this->assertContains('Ditolak', AduanHarga::STATUS_LIST);
    }

    public function test_reference_price_types_distinguish_het_and_hap(): void
    {
        $this->assertContains('HET', KomoditasHarga::JENIS_HARGA_ACUAN_LIST);
        $this->assertContains('HAP', KomoditasHarga::JENIS_HARGA_ACUAN_LIST);
        $this->assertNotSame(
            array_search('HET', KomoditasHarga::JENIS_HARGA_ACUAN_LIST, true),
            array_search('HAP', KomoditasHarga::JENIS_HARGA_ACUAN_LIST, true)
        );
    }

    public function test_commodity_and_logistics_share_national_region_list(): void
    {
        $this->assertSame(KapalLogistik::KAWASAN_LIST, KomoditasHarga::KAWASAN_LIST);
        $this->assertSame(['Kawasan Barat', 'Kawasan Tengah', 'Kawasan Timur'], KomoditasHarga::KAWASAN_LIST);
    }

    public function test_ticket_code_formatting_uses_four_digit_padding(): void
    {
        $aduan = new AduanHarga;
        $aduan->id = 7;

        $this->assertSame('#NC-0007', $aduan->kode_tiket);
    }
}
