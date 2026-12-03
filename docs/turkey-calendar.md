# Türkiye public holiday calendar

Mark uses the Gregorian civil date and time in `Europe/Istanbul`. A half-day starts at 13:00 local time. The countdown counts local calendar dates, including across New Year. The calendar distinguishes public holidays from individual business schedules and administrative leave.

The seven fixed full-day holidays, the Republic Day half-day on 28 October, the length and start of each religious holiday, and the full Saturday following a holiday that ends on Friday evening come from Articles 1 and 2 of [Law 2429](https://vakithesaplama.diyanet.gov.tr/2429_kanun.php). For a multi-day holiday the Saturday rule applies to its final day. Two occasions on the same date share one calendar entry, each with its own name and duration.

| Year | First full day of Eid al-Fitr | First full day of Eid al-Adha | Annual public holiday table |
| --- | --- | --- | --- |
| 2026 | 20 March | 27 May | [Diyanet 2026](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=158) |
| 2027 | 9 March | 16 May | [Diyanet 2027](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=159) |
| 2028 | 26 February | 5 May | [Diyanet 2028](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=193) |

Each entry is the first full holiday day. The preceding eve starts at 13:00. Eid al-Fitr lasts three full days and Eid al-Adha lasts four. Diyanet’s [2028 religious calendar](https://vakithesaplama.diyanet.gov.tr/icerik.php?icerik=185) and its public holiday table both give 26–28 February for Eid al-Fitr. The [DHMİ aviation publication](https://dhmi.gov.tr/AIPDocuments/LT_GEN_2_1_en.pdf) lists 27–29 February. Mark follows the two Diyanet calendars.

Outside 2026–2028 the interface labels its fixed-date-only coverage. To extend it, verify the next year against the corresponding Diyanet publications and add the two civil dates in `turkey-calendar.js` along with a date regression.

## Other countries

The holiday card on Mark Home continues to show the Istanbul countdown. Its full calendar opens as a regular Mark page. Calendar settings offer ISO country selection or the device region, derived locally from a known civil timezone or an explicit region in the browser language. The app does not access GPS. Only the calendar choice is saved locally.

| Calendar | Source and scope |
| --- | --- |
| United Kingdom | [GOV.UK bank holidays](https://www.gov.uk/bank-holidays). Government Digital Service [API](https://www.api.gov.uk/gds/bank-holidays/) with separate England and Wales, Scotland, and Northern Ireland entries. Contains public sector information licensed under the Open Government Licence v3.0. |
| France | [French government open data](https://www.data.gouv.fr/datasets/jours-feries-en-france), Licence Ouverte 2.0. The integrated [government feed](https://calendrier.api.gouv.fr/jours-feries/) covers metropolitan France. Regional and overseas calendars are listed on the source site. |
| Other selectable countries | [Holibase](https://holibase.org/docs/) community API. Public holidays © python-holidays contributors (MIT), displayed with source credit under the [provider's commercial reuse terms](https://holibase.org/licence/). Only nationwide public events are displayed. Estimated dates and substitute dates carry the provider's flags. An empty response means the source has no dates for that selection. Community data is separate from official announcements. |

Non-Türkiye feeds are requested only on the calendar page for the selected country and year. The requests do not send Mark account credentials, coordinates or application referrers; source hosts receive ordinary network metadata. The app cancels obsolete requests and caches at most 24 selections in memory for up to one day.
