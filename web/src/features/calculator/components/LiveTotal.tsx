/**
 * Preview total berjalan (lib/preview.ts, computeSubmission yang sama dengan /api/submit) --
 * murni informatif, BUKAN angka yang dikirim ke server. Sembunyi total kalau belum ada apa-apa
 * supaya tidak menampilkan "0 kg" yang cuma bising di awal alur.
 */
export function LiveTotal({ totalKg }: { totalKg: number }) {
  if (totalKg <= 0) return null;
  return (
    <p className="text-xs text-muted">
      ≈ {totalKg.toFixed(1)} kg CO2e so far
    </p>
  );
}
