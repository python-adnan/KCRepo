# CarbonFlow | live judging walkthrough

**Core pitch: 2–3 minutes.** If judges allow more time, expand on the screens below rather than showing slides.

## Before opening the app

- Start a fresh isolated EcoHarvest demo workspace. Keep the CSV, November report and calibration PDF in an easy-to-reach folder. Do not upload the calibration certificate before the demo.
- If running live OpenAI extraction, first confirm OpenAI is configured. If not, say so and show the manual review path. Never present manual or seeded fields as live AI.
- If demonstrating Make.com, verify the callback and use only a recipient who has agreed to receive the test message. If Make.com is not configured or hasn’t completed, leave the task visible and be explicit about its actual status.

## Talk track

1. **Introduce the customer and problem.** “Carbon project developers are forecasting sales and making commitments before credits are issued. A missing document can delay independent verification and create a delivery problem. CarbonFlow shows which evidence gaps are commercially important and helps the team act.”
2. **Show the baseline and import.** “EcoHarvest is fictional. It forecasts 10,000 units, or $150,000 in gross sales at an assumed $15 a unit. Only 8,000 forecast units are evidence-complete. Watch us import the monitoring CSV: the preview and import preserve existing batch references, so the 10,000 isn’t counted twice.”
3. **Open the November report and finding.** “This monitoring report records 2,000 estimated tonnes and references a calibration certificate, but that’s not the same as supplying the certificate.” Show OpenAI extraction and the source excerpt if live; otherwise manually record and confirm the supported fields. Open the finding for EH-2026-11. “Those 2,000 forecast units represent $30,000 in projected sales tied to this specific blocker. Across 9,000 contracted units the evidence-constrained model shows a potential 1,000-unit shortfall—not a confirmed default.”
4. **Create and, if configured, dispatch the corrective task.** “Instead of leaving the risk in a dashboard, we assign one action: obtain and upload the applicable calibration certificate.” If Make.com is authorized and enabled, trigger it and show the callback status. Webhook acceptance alone is not proof an email completed.
5. **Resolve and recalculate.** Upload the calibration PDF against the November batch and equipment calibration requirement. Its coverage is 2026-10-15 through 2026-12-31. Show it pending; explicitly accept it as an authorized reviewer. “Now all 10,000 forecast units are evidence-complete. The flagged $30,000 and potential 1,000-unit shortfall drop to zero. Gross sales are still projected at $150,000. No credits were issued and no payments were recorded.”
6. **Export the report and close.** Download the readiness report and show the review or activity trail. “We help project developers prove what they know, identify what’s missing and see which delivery commitments depend on it. CarbonFlow does not issue or independently verify credits.”

## Expected figures

| Metric | Before calibration acceptance | After calibration acceptance |
|---|---:|---:|
| Projected gross sales | $150,000 | $150,000 |
| Evidence-complete forecast units | 8,000 | 10,000 |
| Projected gross sales associated with unresolved evidence | $30,000 | $0 |
| Contracted units | 9,000 | 9,000 |
| Modeled evidence-constrained delivery shortfall | 1,000 | 0 |
| Actual issued credits | 0 | 0 |
| Actual payments | $0 | $0 |

## If the judge wants to explore

- Show the March and April fictional buyer commitments. The same forecast unit is allocated only once.
- Change the project’s assumed sale price and show that the result changes because it is computed from records, not entered as a dashboard headline.
- Show exactly what an evidence review records and emphasize that a referenced certificate and an uploaded, accepted certificate are different states.

All supplied PDFs are labeled **FICTIONAL DEMONSTRATION DOCUMENT — NOT OFFICIAL CERTIFICATION**. Demo pricing and outcomes are assumptions, not verified claims.
