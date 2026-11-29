# Syrian pronunciation for Mark’s quantity fields

The release uses a Damascus-area pronunciation for 13. The standalone form is **تْلَطَعْش** (*tlaṭaʿš*). Before a counted noun, the form is **تْلَطَعْشَر** (*tlaṭaʿšar*), as in **تْلَطَعْشَر مِتْر**. The initial consonant cluster, the emphatic ط, and the counted ending are intentional cues for the speech engine. A date such as the thirteenth of a month and a standalone count use the independent numeral. A quantity of thirteen dollars or thirteen metres takes the counted form.

Andreas Hallberg’s Damascus-area grammar lists both forms in its numerals table and explains when they are used. His PDF spells the word with a short vowel after the ل, matching the transcribed *tlaṭaʿš*. Syrian teaching materials also document regional variants, including تلتعش. The prior spelling alone cannot establish the accent of the previous recording. A Syrian listener should assess each generated take in its sentence. [Hallberg, *Syrian Arabic grammatical summary*, Numerals 1–100](https://andreasmhallberg.github.io/syrian-arabic-grammatical-summary/) · [Author’s printable table](https://andreasmhallberg.github.io/documents/2020-11-08-syrian-arabic-grammatical-summary.md.pdf) · [Syrian Cooking’s practical language guide, p. 4](https://www.syriancooking.com/wp-content/uploads/2019/04/096_essential-phrases.pdf)

## Semantic inputs

Use `WFArabicReportSpeech.quantityWords(field,{dialect:'sy'})` when preparing approved spoken text from known number fields. The default for this typed teaching API is Syrian. It returns text only. Source fields supply the unit or currency. Names, barcodes, invoice references and product IDs stay on their identifier paths. The helper rejects unknown kinds, units, currency codes and extra fields.

| Field | Example input | Spoken interpretation |
| --- | --- | --- |
| Count | `{kind:'count',value:'13'}` | Independent cardinal |
| Measurement | `{kind:'measure',value:'13',unit:'m'}` | Counted numeral and metres |
| Area | `{kind:'measure',value:'0.05',unit:'m²'}` | Zero point zero five square metres |
| Money | `{kind:'money',value:'0.05',currency:'USD'}` | Five US cents |
| Money | `{kind:'money',value:'0.005',currency:'KWD'}` | Zero point zero zero five Kuwaiti dinars |

Canonical physical tokens are `pc`, `m`, `m²`, `m³`, `kg` and `L`. Explicit aliases such as `متر`, `كغ` and `ليتر` work in the unit field only. An alias never converts the numerical value. Supported currency codes come from the existing report vocabulary. Decimal inputs should be exact strings. ASCII digits and Arabic digit forms, including the Arabic decimal separator, are supported. Whole inputs may also be safe integers. The helper accepts up to 48 whole and six fractional digits. For unusually large quantities beyond the named report scales it speaks the actual digits in order.

Existing report narration continues to match the saved display to its published currency precision. Typed measurement narration retains exact fractional digits. Both use the same Syrian cardinal forms. The help transcript gives the counted example, and its unit test checks the released script and original recording against the catalog. Human review is a separate check of accent, intelligibility and phrasing.
