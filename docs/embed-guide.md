# Panduan Embed Iframe — Event Carbon Calculator

Kalkulator ini sudah mendukung penyematan (*embed*) melalui `<iframe>` pada website induk (misalnya landing page acara atau website CarbonEthics).

## 1. Snippet HTML Siap Pakai

Gunakan route khusus `/embed` (atau tambahkan `?embed=1` pada URL root).
- **Standalone (`/`):** default tetap memakai tampilan **Mobile (portrait 430px)** seperti desain Figma awal, dengan tombol toggle **Mobile / Landscape** di kanan atas saat layar melewati threshold landscape.
- **Embed (`/embed` atau di dalam `<iframe>`):** tombol toggle **otomatis disembunyikan**, dan layout otomatis memilih **Landscape** jika ukuran iframe melewati threshold (lebar **≥ 768px** landscape, atau HP diputar landscape **≥ 640px** & tinggi **≤ 500px**), atau **Mobile** jika iframe sempit/portrait.
- **Query parameter opsional:**
  - `?view=mobile` atau `?view=landscape` untuk menentukan tampilan awal secara eksplisit.
  - `?toggle=0` untuk menyembunyikan tombol toggle **Mobile / Landscape** pada mode standalone (`/`).

### Opsi A — Landscape / Responsif (rekomendasi untuk web desktop & mobile)

```html
<iframe
  src="https://DOMAIN-CALCULATOR-ANDA.vercel.app/embed?event=Carbon%20Digital%20Conference%202026"
  title="Carbon Footprint Calculator"
  width="960"
  height="600"
  style="width: 100%; max-width: 960px; height: 600px; max-height: 90vh; border: 0; border-radius: 16px; overflow: hidden;"
  loading="lazy"
  allow="clipboard-write"
></iframe>
```

### Opsi B — Portrait (widget sempit / mobile)

```html
<iframe
  src="https://DOMAIN-CALCULATOR-ANDA.vercel.app/embed?event=Carbon%20Digital%20Conference%202026"
  title="Carbon Footprint Calculator"
  width="430"
  height="800"
  style="width: 100%; max-width: 430px; height: 800px; max-height: 90vh; border: 0; border-radius: 16px; overflow: hidden;"
  loading="lazy"
  allow="clipboard-write"
></iframe>
```

### Perilaku otomatis saat di-embed
- **Tanpa mencemari tombol Back browser induk:** manipulasi `window.history.pushState` / `popstate` otomatis dimatikan saat berjalan di dalam iframe.
- **Tanpa garis tepi ganda:** border desktop (`md:border-x`) otomatis dihilangkan agar menyatu rapi dengan wadah iframe website induk.
- **Modal aman di iframe pendek:** popup `Choose category` dan `Choose location` (peta) menyesuaikan tinggi viewport iframe (`dvh`) dan bisa di-scroll jika tinggi iframe terbatas.

---

## 2. Opsional: Mendengarkan Event dari Calculator (`postMessage`)

Saat berjalan di dalam iframe, kalkulator mengirim event ke halaman induk lewat `window.parent.postMessage`:

| `type` | Payload | Kapan dikirim |
| --- | --- | --- |
| `ready` | `{ source, type: "ready" }` | Saat kalkulator selesai dimuat di iframe |
| `step` | `{ source, type: "step", step }` | Setiap perpindahan step (`intro`, `about`, `modes`, `ground`, `flight`, `hotel`, `review`, `result`) |
| `complete` | `{ source, type: "complete", result }` | Saat submit berhasil (`result`: `{ groundKg, flightKg, hotelKg, totalKg }`) |
| `restart` | `{ source, type: "restart" }` | Saat pengguna klik **Start over** |

Contoh listener di website induk:

```js
window.addEventListener("message", (event) => {
  // Ganti dengan origin deployment kalkulator di production
  if (event.origin !== "https://DOMAIN-CALCULATOR-ANDA.vercel.app") return;
  if (event.data?.source !== "carbonethics-calculator") return;

  if (event.data.type === "complete") {
    console.log("Total carbon footprint (kg CO2e):", event.data.result.totalKg);
  }
});
```

---

## 3. Environment Variables untuk Keamanan Embed (Vercel)

Atur di Vercel Project Settings jika ingin mengunci domain yang diizinkan meng-embed:

| Env Var | Default (kosong) | Contoh Production |
| --- | --- | --- |
| `EMBED_ALLOWED_ORIGINS` | Tanpa pembatasan (semua domain & `file://` lokal diizinkan) | `https://carbonethics.org https://*.carbonethics.co` |
| `NEXT_PUBLIC_EMBED_PARENT_ORIGIN` | `*` | `https://carbonethics.org` |

Header `Content-Security-Policy: frame-ancestors ...` otomatis dikirim dari `web/next.config.ts` jika `EMBED_ALLOWED_ORIGINS` diisi.
