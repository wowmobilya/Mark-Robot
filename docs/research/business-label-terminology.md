# Business label terminology in release 269

The shared resolver suggests short, editable category names in Arabic, English, Turkish, French and Russian. The profile comes from the selected workspace setting. The general and custom profiles cover companies outside the five named furniture sectors. The ordinary app and founder administration use the same lexical data.

| Selected profile | Entries in this profile | Example source | English catalog sense |
| --- | ---: | --- | --- |
| General | 15 | خدمة العملاء | Customer service |
| Furniture hardware | 14 | Çekmece rayları | Drawer slides |
| Sofa manufacturing | 13 | Döşemelik kumaş | Upholstery fabric |
| Kitchens | 11 | Évier de cuisine | Kitchen sink |
| Furniture retail | 14 | Dresuar | Console table |
| Bedroom manufacturing | 12 | Комод | Chest of drawers |
| Custom | 0 predefined sector entries | A term supplied by the tenant | The tenant supplies the translations and may use up to 32 entries |

The six curated lists contain 76 distinct concepts. The retail and bedroom lists share three concepts. The general list is available to every profile. Each concept has five authored names. The resolver also recognizes explicit aliases, including selected singulars and plurals. The output uses the catalog's canonical category name. Regional idioms, uncataloged inflections and free-form descriptions can require an operator-provided translation.

## Sense decisions

- In furniture hardware, drawer slides, furniture handles, hinges and connecting fittings denote separate product families. An English label such as “runner” alone leaves the target unresolved. The company can supply an exact local definition when its staff use the short form. [Hettich product families](https://diy.hettich.com/en-gb/products) · [Hettich drawer runners](https://diy.hettich.com/en-gb/products/drawer-runners)
- Turkish catalog terminology includes “çekmece rayları”. French catalogs distinguish “coulisses” and “charnières”. Russian technical catalogs distinguish направляющие and петли. The five-language entries are original short labels for these product families. [Hettich Türkiye drawer systems](https://shop.hettich.com/tr_TR/%C3%87ekmece-sistemleri/c/group12100825821033) · [Blum France](https://www.blum.com/fr/fr/products/) · [Blum Russian-language catalog](https://publications.blum.com/2024/catalogue/ru/III/)
- Earlier defaults for ID `dresser` combined Turkish “DRESUAR” with French “Commode”. Release 269 uses the console-table sense consistently for that ID’s default category labels and display fallbacks. Stored company labels still take precedence. The resolver distinguishes a console table (طاولة كونسول, Dresuar, table console, консольный столик) from a chest of drawers (خزانة ذات أدراج, şifonyer, commode, комод). English “dresser”, Turkish “konsol” and Arabic “مدخل” have multiple possible readings. Each stays unresolved unless the company defines it. The resolver only returns suggestions. The original stable ID and saved historical labels remain available to callers. [IKEA Saudi Arabia console tables](https://www.ikea.com/sa/ar/cat/console-tables-16246/) · [IKEA Saudi Arabia chests of drawers](https://www.ikea.com/sa/ar/cat/chests-of-drawers-drawer-units-st004/) · [IKEA Türkiye drawer chest](https://www.ikea.com.tr/p50402641)
- A sofa frame, upholstery fabric, foam, seat cushion and removable sofa cover have separate entries. Kitchen cabinet entries distinguish base and wall cabinets. Bedroom entries distinguish the bed frame, its headboard, slats, bed base and mattress. These pages informed those distinctions. The manufacturer materials do not certify the supplied translations. [IKEA Türkiye sofa construction](https://www.ikea.com.tr/urun/soderhamn-fridtuna-acik-bej-4-lu-yatakli-kose-kanepe-09616268) · [IKEA US cabinet families](https://www.ikea.com/us/en/cat/kitchen-cabinets-700292/) · [IKEA Türkiye bedroom set](https://www.ikea.com.tr/urun/slattum-beyaz-knisa-acik-gri-160x200-cm-yatak-odasi-seti-99483424)

## Matching and privacy

Normalization applies Unicode NFC, locale-aware case handling and whitespace folding. Accents and punctuation retain lexical significance unless an explicit alias exists. An exact protected literal returns the operator's original spelling. A longer label containing a protected name stays local. Partial company mappings yield only the supplied destinations. Compatible entries sharing a label can fill each other's missing slots. Conflicting target mappings fail validation even when a third entry connects two existing groups.

Only the pure function's lexical eligibility check runs in the shared module. Authorization, company opt-in, provider status and request scoping belong to the callers. The lexical check withholds embedded protected terms, tenant glossary phrases, custom domain captions, recognized ambiguous words, numeric strings, code-like tokens and common private patterns from the provider. A previously unknown alphabetic proper name can resemble an ordinary word. Operators can explicitly protect those names when configuring their workspace. The lexical function does not identify a person, company or product from a word's spelling.

## Symbols

The shared icon asset gives both apps the same fixed, accessible decorative outlines. Nine industry glyphs depict a hinge, handle, drawer slide, furniture connector, fabric roll, foam block, kitchen cabinet, worktop and wardrobe. Recognized terms select an actual local glyph. Unknown terms use a tag. General, custom and industry-profile controls expose their own names as text to assistive technology. Original Mark identity, action symbols and transaction identifiers remain independent of the term lookup.

## Verification

Run `node --test tests/label-translation-core.test.cjs` from the repository root. The suite exercises every catalog name and alias in its authored source language against all four destinations, and checks exact byte parity between the browser and Edge copies. The implementation, tests and source research contain public vocabulary and synthetic fixtures only.
