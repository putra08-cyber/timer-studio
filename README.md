# Timer Studio

**Create. Customize. Control.**

Timer Studio is a free-to-use minimalist real-time timer platform for events, presentations, seminars, and stage sessions. The product has no paid tiers, subscription plans, or feature locks.

## Free product model

- All core timer features are intended to be available at no cost.
- No Premium/Pro tier, subscription billing, or payment flow.
- The browser demo remains available without an account; account registration is free for workspace features.

## Frontend preview

The first frontend milestone includes:
- Responsive landing page with a premium dark visual style
- Interactive local demo timer (start, pause, resume, reset)
- Duration presets and custom duration input
- Fullscreen mode for the demo
- Feature overview and product flow sections
- Supabase login and free registration entry points

## Run locally

Open `index.html` in a browser. No build step is required.

## Roadmap

1. Frontend design and experience
2. Separate Supabase project and authentication
3. Timer rooms, operator controls, and realtime display links
4. Themes, audio cues, and advanced timer customization

This repository is independent from the FLS3N-Wonotirto website.


## Prinsip Layout Responsif

TIMER STUDIO hanya memiliki dua mode layout utama: **Portrait** dan **Landscape**.

- Setiap orientasi menggunakan satu desain yang konsisten pada seluruh perangkat dengan orientasi yang sama.
- Struktur, urutan elemen, posisi relatif, dan karakter visual tidak boleh berubah hanya karena perbedaan lebar atau tinggi layar.
- Perbedaan viewport hanya boleh ditangani melalui penyesuaian skala dan dimensi, seperti ukuran font, padding, gap, serta ukuran komponen, untuk menjaga proporsi, keterbacaan, dan mencegah overflow.
- Media query berdasarkan ukuran layar tidak boleh menciptakan mode layout ketiga atau variasi struktur baru. Gunakan orientasi sebagai dasar pemilihan layout.
- Pengecualian hanya untuk perlindungan teknis seperti overflow, tabrakan elemen, area sentuh minimum, dan aksesibilitas; pengecualian tidak boleh mengubah desain utama.
- Perubahan CSS wajib mempertahankan perilaku JavaScript dan fitur yang telah disetujui. Sinkronisasi dan countdown lokal Remote adalah fitur inti dan tidak boleh diubah saat pekerjaan layout.
