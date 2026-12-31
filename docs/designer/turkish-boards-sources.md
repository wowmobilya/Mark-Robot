# Turkish boards: sources

Checked 2026-12-31. Data: `mark-designer/web/turkish-boards.json`.

Read on the maker's own page or PDF: 20 of 24 boards and 9 of 12 fittings. The rest are marked
`search_excerpt` and need a person to open the link. Unknown values are `null` or an empty list, never estimated.

## Drilling sets
| id | Panel | Cam bore | Bolt axis | Cam to edge | Edge bore | Hole in other panel | Complete |
|---|---|---|---|---|---|---|---|
| `samet-18-euro` | 18 | Ø15 x 13.5 | 9 | 34 | Ø8 | Ø5 x 12 | yes |
| `samet-18-m6-dowel` | 18 | Ø15 x 13.5 | 9 | 34 | Ø8 | Ø10 x 13 | yes |
| `samet-18-m6-zamak` | 18 | Ø15 x 13.5 | 9 | 34 | Ø8 | Ø8 x 13 | yes |
| `mesan-16` | 16 | Ø15 x 12.5 | 8 | 34 | Ø8 | not published | no |

All in mm. Samet: [2020 catalogue, p. 116](https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf); the codes are still in the [2022 price catalogue](https://www.samet.com.tr/uploads/katalog/files/16491564186bfe.pdf).
Samet draws the cam for 18 mm only. For 16 mm, no single maker was found that publishes every bore.

`samet-18-m6-zamak` feeds the `insert_m6` system: cam 1080019, bolt 10800211 and zamak insert 108401 (hole table row
"Zamac Dowel" on p. 116, code on p. 117; still in the 2022 price catalogue, p. 150). The photo shows a flange, but Samet
gives no size for it. Mesan's similar insert [102-04-04](https://www.mesan.com.tr/upload/product/pdf/product_pdf_8x13m6metaldubel02122025014936.pdf)
has a Ø12 flange and publishes no hole, so it is not used.

## Boards
| id | Manufacturer | Product | Read on | Links |
|---|---|---|---|---|
| `yildiz-mdf` | Yıldız Entegre | Trend MDF (ham) | page | [source](https://www.yildizentegre.com/uploads/products/documents/mdf-teknik-dokuman.pdf) |
| `yildiz-mdflam` | Yıldız Entegre | Trend MDFlam | page | [source](https://www.yildizentegre.com/urunler/mdflam-suntalam/izola-yt-z42), [density](https://www.yildizentegre.com/uploads/products/documents/mdflam-teknik-dokuman.pdf) |
| `yildiz-smartlam` | Yıldız Entegre | Trend Smartlam | page | [source](https://www.yildizentegre.com/uploads/products/documents/mdflam-teknik-dokuman.pdf) |
| `yildiz-airlam` | Yıldız Entegre | Trend Airlam | page | [source](https://www.yildizentegre.com/uploads/products/documents/mdflam-teknik-dokuman.pdf) |
| `yildiz-jetlam` | Yıldız Entegre | Trend Jetlam | page | [source](https://www.yildizentegre.com/uploads/products/documents/mdflam-teknik-dokuman.pdf) |
| `yildiz-suntalam` | Yıldız Entegre | Trend Suntalam Platinum | page | [source](https://www.yildizentegre.com/urunler/mdflam-suntalam/izola-yt-z42), [density](https://www.yildizentegre.com/uploads/products/documents/suntalam-teknik-dokuman.pdf) |
| `yildiz-suntalam-gold` | Yıldız Entegre | Trend Suntalam Gold | page | [source](https://www.yildizentegre.com/urunler/mdflam-suntalam/izola-yt-z42), [density](https://www.yildizentegre.com/uploads/products/documents/suntalam-teknik-dokuman.pdf) |
| `camsan-entegre-mdf` | Çamsan Entegre | MDF | excerpt | [source](https://www.camsanentegre.com/en/page/mdf-technical-specifications) |
| `camsan-ordu-mdf` | Çamsan Ordu | MDF (ham) | page | [source](https://camsanordu.com/products/mdf-en/mdf-3) |
| `camsan-ordu-mdflam` | Çamsan Ordu | MDFLAM | page | [source](https://camsanordu.com/urunlerimiz/mdflam/beyaz), [density](https://camsanordu.com/uploads//MDFLAM%20TEKN%C4%B0K%20%C3%96ZELL%C4%B0KLER.pdf) |
| `agt-mdf` | AGT | MDF (ham) | page | [source](https://cdn.agt.com.tr/assets/files/AGT-urun-katalog-2024-GV36OgqXXL1726211097180.pdf), [density](https://cdn.agt.com.tr/assets/files/AGT-ilovepdf-merged-bNylapGbdT1656318903189.pdf) |
| `agt-mdflam` | AGT | MDF-Lam (AGT Lam) | page | [source](https://cdn.agt.com.tr/assets/files/AGT-urun-katalog-2024-GV36OgqXXL1726211097180.pdf), [density](https://cdn.agt.com.tr/assets/files/AGT-ilovepdf-merged-bNylapGbdT1656318903189.pdf) |
| `starwood-mdf` | Starwood | MDF (ham) | page | [source](https://www.starwood.com.tr/detay.php?PageName=urunler&sayfa=mdf), [density](https://www.starwood.com.tr/wp-content/uploads/2021/10/levha-kullanim-kilavuzu.pdf) |
| `starwood-hdf` | Starwood | HDF | page | [source](https://www.starwood.com.tr/detay.php?PageName=urunler&sayfa=mdf) |
| `starwood-mdflam` | Starwood | Melaminli MDF | page | [source](https://www.starwood.com.tr/detay.php?PageName=urunler&sayfa=melaminlilevha) |
| `starwood-suntalam` | Starwood | Melaminli yonga levha | page | [source](https://www.starwood.com.tr/detay.php?PageName=urunler&sayfa=melaminlilevha) |
| `kastamonu-medepan` | Kastamonu Entegre | Medepan PYS (ham MDF) | page | [source](https://www.kastamonuentegre.com/uploads/2022/12/urun-katalogu-1.pdf) |
| `kastamonu-medelam` | Kastamonu Entegre | Medelam (MDFLAM) | page | [source](https://www.kastamonuentegre.com/uploads/2022/12/urun-katalogu-1.pdf) |
| `kastamonu-yongalam` | Kastamonu Entegre | Teknolam / Yongalam (suntalam) | page | [source](https://www.kastamonuentegre.com/uploads/2022/12/urun-katalogu-1.pdf) |
| `teverpan-mdf-thick` | Teverpan | MDF 6-30 mm | excerpt | [source](http://www.teverpan.com.tr/mdf-6-30-mm) |
| `teverpan-mdf-thin` | Teverpan | MDF 2-6 mm | excerpt | [source](http://www.teverpan.com.tr/mdf-2-6-mm) |
| `teverpan-mdflam` | Teverpan | MDFLAM | excerpt | [source](http://www.teverpan.com.tr/mdflam) |
| `vemo-birch-plywood` | Vemo | Huş kontrplak | page | [source](https://www.vemo.com.tr/en/hus-kontrplak) |
| `vemo-beech-plywood` | Vemo | Kayın kontrplak | page | [source](https://www.vemo.com.tr/en/kay%C4%B1n-kontrplak) |

## Fittings
| id | Manufacturer | Product | Read on | Links |
|---|---|---|---|---|
| `samet-1080019` | Samet | Samfix Cam Ø15x13 (13.2 mm) | page | [source](https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf) |
| `samet-10800231` | Samet | Samfix Bolt Euro Screw 6.3x34 | page | [source](https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf) |
| `samet-10800211` | Samet | Samfix Bolt M6x34 with dowel 1080034 (Ø10x12) | page | [source](https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf) |
| `samet-108401` | Samet | Samfix Dowel, zamak, M6 Ø8x13 | page | [source](https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf) |
| `mesan-102-01-15` | Mesan | Msfix Gövde 16 Plus | page | [source](https://www.mesan.com.tr/upload/product/pdf/product_pdf_msfixgovde16plus02122025015551.pdf) |
| `mesan-102-01-14` | Mesan | Msfix Gövde 18 Plus 18 mm | page | [source](https://www.mesan.com.tr/upload/product/pdf/product_pdf_msfixgovde18plus18mm02122025015757.pdf) |
| `mesan-102-01-20` | Mesan | Msfix Gövde Faturalı 18 mm | page | [source](https://www.mesan.com.tr/upload/product/pdf/product_pdf_msfixgovdefaturali18mm02122025020205.pdf) |
| `mesan-102-02-01` | Mesan | Msfix mili M6 9,5x34 | page | [source](https://www.mesan.com.tr/upload/product/pdf/product_pdf_msfixmilim695x34mm02122025013745.pdf) |
| `mesan-102-02-04` | Mesan | Msfix mili (sunta dişli) Ø6 11x34 | page | [source](https://www.mesan.com.tr/upload/product/pdf/product_pdf_msfixmilisuntadisli611x34mm02122025021026.pdf) |
| `hafele-262-26-033` | Häfele | Minifix 15 bağlantı gövdesi | excerpt | [source](https://www.hafele.com.tr/tr/product/ba-lant-goevdesi-haefele-minifix-15-zamak-suerguesuez/P-00861333/) |
| `hafele-262-26-034` | Häfele | Minifix 15 bağlantı gövdesi | excerpt | [source](https://www.hafele.com.tr/tr/product/ba-lant-goevdesi-haefele-minifix-15-zamak-suerguesuez/P-00861333/) |
| `hafele-262-28-919` | Häfele | Minifix S100 çektirme mili | excerpt | [source](https://www.hafele.com.tr/tr/product/-ektirme-mili-haefele-minifix-s100-3-mm-matkap-deli-i-i-in-oezel-di-li/P-00861783/) |

## Workshop rules
Each `status: "sourced"` rule in `web/workshop-skills.json` carries its link and printed page.

| Rule | Source |
|---|---|
| `samfix-m6`, `samfix-order` | [Samet 2020](https://www.samet.com.tr/uploads/katalog/files/1599208994418c.pdf), p. 116 |
| `measure-board`, `true-the-sheet`, `mirror-air`, `edge-band-glue`, `back-board-4` | [Starwood board guide](https://www.starwood.com.tr/wp-content/uploads/2021/10/levha-kullanim-kilavuzu.pdf), p. 6, 7-8, 19, 20-21, 22 |
| `sheet-cutting-loss`, `grain-waste` | [Emek Orman sheet calculator](https://www.emekormanurunleri.com/hesaplama-araclari/plaka-metrekare-ihtiyac-hesaplama) |
| `edge-band-choice` | [Emek Orman edging calculator](https://www.emekormanurunleri.com/hesaplama-araclari/kenar-bandi-metraj-hesaplama) |
| `back-panel-bind` | [Mesan BIND 108-21-04 / 05](https://www.mesan.com.tr/upload/product/pdf/product_pdf_bindarkaliksabitlemeuzun03122025023011.pdf) |

Emek Orman is a dealer describing its own cutting line, not a standard.
Not found: a Turkish maker's limit for shelf span against thickness, and a rule for taking the edging off the cut size.
Neither was added.

## Prices
All from Emek Orman, VAT included, pages updated 2026-10-12: [MDF](https://www.emekormanurunleri.com/mdf), [MDFLAM](https://www.emekormanurunleri.com/mdflam), [suntalam](https://www.emekormanurunleri.com/suntalam).
Airlam and Jetlam are tied to Yıldız because its data sheet uses those product names; the retailer does not name the maker.
Everything else is in `market_prices` with no maker.

## Not readable
- Häfele Türkiye: a Cloudflare browser check blocks automated reading. It was not bypassed.
- Teverpan: the server resets the connection, over http and https.
- Çamsan Entegre: the specification page redirects to the home page.

## Left out
- Yıldız Suntalam Silver, Smart/Air/Jet MDF and MR/FR boards: published, but not added.
- Yıldız Suntalam Platinum above 40 mm (540 kg/m3): the band has no upper limit.
- Kastamonu HDF: only "2.2 to 50 mm" and "at least 800 kg/m3" for the whole class.
- Raw chipboard: the schema has no kind for it.
- SFC: not researched.
