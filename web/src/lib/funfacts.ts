/** Grid Jamali, kg CO2e per kWh. Sumber: tab Did You Know. */
const GRID = 0.8;
/** Serapan satu pohon mangrove selama 20 tahun, kg CO2e. */
const MANGROVE_KG = 110;
/** Satu kali pengisian penuh ponsel, kg CO2e. */
const PHONE_KG = 0.0124;

export interface Equivalences {
  mangroveTrees: number;
  phoneCharges: number;
  ledDays: number;
  laptopDays: number;
  acNights: number;
}

export function equivalences(totalKg: number): Equivalences {
  const up = (n: number) => Math.ceil(n);
  return {
    mangroveTrees: up(totalKg / MANGROVE_KG),
    phoneCharges: up(totalKg / PHONE_KG),
    ledDays: up(totalKg / (0.01 * 24 * GRID)),   // LED 10 W menyala 24 jam
    laptopDays: up(totalKg / (0.05 * 8 * GRID)), // laptop 50 W, 8 jam per hari kerja
    // Sheet menulis 0,08 kW. Itu keliru: AC rumah tangga sekitar 0,8 kW.
    acNights: up(totalKg / (0.8 * 8 * GRID)),
  };
}

const fmt = (n: number) => n.toLocaleString("en-US");

const mangroveSentence = (e: Equivalences) =>
  `It would take approximately ${fmt(e.mangroveTrees)} mangrove trees growing for 20 years to potentially sequester an amount comparable to your footprint.`;

const otherSentences = (e: Equivalences) => [
  `Battery check! Your footprint is comparable to fully charging a smartphone approximately ${fmt(e.phoneCharges)} times.`,
  `That's illuminating! Your footprint could keep a 10-watt LED light glowing continuously for approximately ${fmt(e.ledDays)} days.`,
  `In everyday terms, your footprint is similar to using a laptop for approximately ${fmt(e.laptopDays)} working days.`,
  `Here's a cool comparison: your footprint is similar to running an air conditioner for approximately ${fmt(e.acNights)} nights.`,
];

/** `pick` 0..3 memilih kalimat kedua. Tanpa `pick`, dipilih acak. */
export function funFactSentences(e: Equivalences, pick?: number): { mangrove: string; random: string } {
  const others = otherSentences(e);
  const i = pick ?? Math.floor(Math.random() * others.length);
  return { mangrove: mangroveSentence(e), random: others[i] };
}

/** Semua 5 kalimat perbandingan sekaligus, urutan tetap -- dipakai carousel di layar Result. */
export function allFunFactSentences(e: Equivalences): string[] {
  return [mangroveSentence(e), ...otherSentences(e)];
}
