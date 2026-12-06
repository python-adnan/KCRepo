#!/usr/bin/env python3
"""Regenerate the seven fictional EcoHarvest demo files (requires reportlab)."""

import csv
from pathlib import Path

import reportlab
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase.pdfmetrics import registerFont, stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

FONTS = Path(reportlab.__file__).resolve().parent / 'fonts'
FONT = 'CarbonFlowVera'
BOLD = 'CarbonFlowVeraBold'
registerFont(TTFont(FONT, str(FONTS / 'Vera.ttf')))
registerFont(TTFont(BOLD, str(FONTS / 'VeraBd.ttf')))

OUT = Path(__file__).resolve().parent.parent / 'demo'
OUT.mkdir(parents=True, exist_ok=True)
PROJECT = 'EcoHarvest Methane Recovery'
BATCH = 'EH-2026-11'
PERIOD = '2026-11-01 to 2026-11-30'
WARNING = 'FICTIONAL DEMONSTRATION DOCUMENT — NOT OFFICIAL CERTIFICATION'
W = 210 * mm
H = 297 * mm
M = 17 * mm
COLORS = {
    'forest': '#172E23', 'mint': '#D9EBCB', 'ink': '#13291E',
    'muted': '#425B4B', 'rule': '#D6E1D8', 'pale': '#F2F7F2',
    'amber': '#F7E8D6', 'brown': '#603A16',
}

def color(name):
    return HexColor(COLORS[name])

def cleaned(text):
    return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def paragraph(pdf, text, x, y, width, *, size=10, leading=15, tone='ink', bold=False):
    style = ParagraphStyle('body', fontName=BOLD if bold else FONT,
                           fontSize=size, leading=leading, alignment=TA_LEFT, textColor=color(tone))
    p = Paragraph(cleaned(text), style)
    _, h = p.wrap(width, 400)
    p.drawOn(pdf, x, y-h)
    return y-h

def make(filename, doc_type, title, doc_id, subtitle, fields, sections):
    pdf = canvas.Canvas(str(OUT / filename), pagesize=(W,H), invariant=1,
                        pageCompression=1, pdfVersion=(1,4), initialFontName=FONT)
    pdf.setTitle(f'{title} | Fictional demonstration')
    pdf.setAuthor('CarbonFlow demonstration dataset')
    pdf.setSubject('Synthetic EcoHarvest sample; not official certification')
    cw = W - 2*M
    pdf.setFillColor(color('forest'))
    pdf.rect(0, H-73, W, 73, fill=1, stroke=0)
    pdf.setFillColor(color('mint'))
    pdf.setFont(BOLD, 17)
    pdf.drawString(M, H-41, 'EcoHarvest Energy')
    pdf.setFont(FONT, 9)
    pdf.drawRightString(W-M, H-41, 'CARBONFLOW  /  DEMO DATASET')

    pdf.setFillColor(color('amber'))
    pdf.roundRect(M, H-112, cw, 23, 4, fill=1, stroke=0)
    pdf.setFillColor(color('brown'))
    pdf.setFont(BOLD, 8.4)
    assert stringWidth(WARNING, BOLD, 8.4) <= cw-20
    pdf.drawString(M+10, H-103.5, WARNING)

    y = paragraph(pdf, doc_type, M, H-134, cw, size=9.5, leading=13, tone='muted', bold=True)
    y = paragraph(pdf, title, M, y-8, cw, size=24, leading=29, bold=True)
    y = paragraph(pdf, subtitle, M, y-9, cw, size=10.5, leading=15, tone='muted') - 17

    for label, value in [('Document identifier', doc_id), *fields]:
        width_label = 199
        cells = [
            (label, M+8, width_label-16, 9, 'muted', BOLD),
            (value, M+width_label, cw-width_label-9, 9.5, 'ink', FONT),
        ]
        laid_out = []
        for content, x, width, size, tone, face in cells:
            style = ParagraphStyle('cell', fontName=face, fontSize=size, leading=12,
                                   textColor=color(tone))
            p = Paragraph(cleaned(content), style)
            _, h = p.wrap(width, 400)
            laid_out.append((p, x, h))
        height = max(h for _, _, h in laid_out) + 10
        pdf.setFillColor(color('pale'))
        pdf.rect(M, y-height, cw, height, fill=1, stroke=0)
        pdf.setStrokeColor(color('rule'))
        pdf.line(M, y-height, W-M, y-height)
        for p, x, h in laid_out:
            p.drawOn(pdf, x, y-5-h)
        y -= height

    y -= 20
    for heading, bodies in sections:
        y = paragraph(pdf, heading, M, y, cw, size=11.5, leading=15, bold=True)-6
        for body in bodies:
            y = paragraph(pdf, body, M, y, cw) - 6
        y -= 11
    assert y > 66, (filename, 'content overflowing footer', y)

    pdf.setStrokeColor(color('rule'))
    pdf.line(M, 56, W-M, 56)
    pdf.setFillColor(color('muted'))
    pdf.setFont(FONT, 8.5)
    pdf.drawString(M, 40, 'Workshop sample only. No accreditation, registry, signatures or verification claim.')
    pdf.drawRightString(W-M, 26, f'{doc_id}  /  1 of 1')
    pdf.showPage()
    pdf.save()

common = [('Project', PROJECT), ('Batch reference', BATCH), ('Monitoring period', PERIOD)]

make('EcoHarvest_November_Monitoring_Report.pdf', 'MONITORING REPORT',
     'November monitoring report', 'EH-DEMO-MON-2026-11',
     'Internal monitoring summary for a fictional organic waste methane recovery project in Pakistan.',
     [*common, ('Reported estimated net reductions', '2,000 tCO2e'),
      ('Forecast credit units (assumption)', '2,000 forecast units'), ('Expected issuance (assumption)', '2027-03-15')],
     [('1. Monitoring and estimate', [
         'For batch EH-2026-11, from 2026-11-01 to 2026-11-30, the reported estimated net emissions reductions were 2,000 tCO2e. The accompanying forecast of 2,000 units is a planning assumption, not an issuance or verification record.']),
      ('2. Referenced evidence', [
         'Gas measurement record: EH-DEMO-GAS-2026-11; operational log: EH-DEMO-OPS-2026-11; emissions worksheet: EH-DEMO-CALC-2026-11.',
         'Equipment calibration certificate: EH-DEMO-CAL-2026-Q4 (gas flowmeter EH-DEMO-FM-01). This is a reference only. The calibration certificate is not attached to this report and must be uploaded and reviewed separately.'])])

make('EcoHarvest_Gas_Measurement_Record.pdf', 'INSTRUMENT MEASUREMENT RECORD',
     'Gas measurement record', 'EH-DEMO-GAS-2026-11',
     'Synthetic monitoring inputs used to demonstrate evidence traceability, not measurement quality.',
     [*common, ('Flowmeter identifier', 'EH-DEMO-FM-01'), ('Total metered biogas (synthetic)', '162,000 standard m3'),
      ('Average methane share (synthetic)', '54.0% by volume')],
     [('1. Collection summary', [
         'This fictional monthly total summarizes monitoring on the demonstration gas collection line. A monthly sample is attached to the fictional project record for internal reconciliation.']),
      ('2. Traceability', [
         'Related operational log: EH-DEMO-OPS-2026-11. Related emissions worksheet: EH-DEMO-CALC-2026-11. Meter calibration is documented separately in certificate EH-DEMO-CAL-2026-Q4.'])])

make('EcoHarvest_Operational_Log.pdf', 'OPERATIONS RECORD',
     'Monthly operational log', 'EH-DEMO-OPS-2026-11',
     'Fictional operational observations for the November monitoring batch.',
     [*common, ('2026-11-01', 'Monitoring period opened and meter identifier recorded.'),
      ('2026-11-15', 'Routine line, valve and sensor inspection logged.'),
      ('2026-11-30', 'Monthly monitoring records closed for reconciliation.')],
     [('1. Exception tracking', [
         'No fictional monitoring outage was recorded in this illustrative log. No claim about real equipment uptime or compliance is made.']),
      ('2. Related records', [
         'Meter EH-DEMO-FM-01 is referenced in gas measurement record EH-DEMO-GAS-2026-11. This log is not evidence that the meter was calibrated or that a verifier accepted the records.'])])

make('EcoHarvest_Emissions_Worksheet.pdf', 'SUPPORTING CALCULATION WORKSHEET',
     'November emissions worksheet', 'EH-DEMO-CALC-2026-11',
     'A fictional arithmetic example for testing the application. This is not an approved protocol.',
     [*common, ('Illustrative gross estimate', '2,180 tCO2e'), ('Illustrative deductions', '180 tCO2e'),
      ('Reported estimated net reductions', '2,000 tCO2e')],
     [('1. Illustration', [
         'Illustrative net estimate = 2,180 tCO2e gross estimate minus 180 tCO2e in assumed deductions = 2,000 tCO2e. Both inputs are synthetic demonstration values and are not derived by an approved methodology.']),
      ('2. Use in the application', [
         'Use the net estimate as the reported environmental value. The separate 2,000-unit forecast is a planning assumption; it is not actual issuance. See gas record EH-DEMO-GAS-2026-11 for the fictional evidence trail.'])])

make('EcoHarvest_Calibration_Certificate_DEMO.pdf', 'EQUIPMENT CALIBRATION CERTIFICATE / SAMPLE',
     'Flowmeter calibration record', 'EH-DEMO-CAL-2026-Q4',
     'Illustrative record for a fictional instrument. No real laboratory or accreditation is represented.',
     [*common, ('Equipment identifier', 'EH-DEMO-FM-01'),
      ('Calibration date', '2026-10-15'), ('Valid from', '2026-10-15'), ('Expiry date', '2026-12-31')],
     [('1. Applicability', [
         'Equipment calibration certificate EH-DEMO-CAL-2026-Q4 applies to the fictional EcoHarvest Methane Recovery gas flowmeter EH-DEMO-FM-01. Its demonstration validity covers the entire 2026-11-01 to 2026-11-30 monitoring period for batch EH-2026-11.']),
      ('2. Review status', [
         'This sample is supplied for upload and internal review in CarbonFlow. It is not an official calibration certificate. No real laboratory, auditor, accreditation number, signature, or seal is included.'])])

make('EcoHarvest_Buyer_Agreement_DEMO.pdf', 'BUYER CONTRACT SUMMARY / SAMPLE',
     'Buyer delivery commitments', 'EH-DEMO-COMM-2027',
     'Nonbinding demonstration of two fictional arrangements for future credit delivery.',
     [('Project', PROJECT), ('Buyer A', 'Meridian Climate Partners (fictional)'),
      ('Buyer A planned delivery', '5,000 units at USD 15.00 / unit; due 2027-03-31'),
      ('Buyer B', 'Northstar Sustainability Group (fictional)'),
      ('Buyer B planned delivery', '4,000 units at USD 15.00 / unit; due 2027-04-30'),
      ('Total forecast contract face value', 'USD 135,000; 9,000 contracted units')],
     [('1. Planning assumptions', [
         'The fictional buyer commitments depend on the project obtaining eligible issued units in time. This sample is not a legally binding agreement and records no actual delivery or funds received.']),
      ('2. Evidence-constrained forecast', [
         'If 8,000 evidence-complete forecast units become available as assumed and no other eligible inventory exists, the 9,000-unit combined commitment produces a modeled 1,000-unit shortfall. This is not a confirmed default.'])])

with (OUT / 'EcoHarvest_Monitoring_Data.csv').open('w', encoding='utf-8', newline='') as output:
    writer = csv.writer(output, lineterminator='\n')
    writer.writerow(['reference','start','end','reductions','units','issuance','notes'])
    for reference, start, end, units, issuance in [
        ('EH-2026-08', '2026-08-01', '2026-08-31', 2500, '2027-02-15'),
        ('EH-2026-09', '2026-09-01', '2026-09-30', 2500, '2027-02-15'),
        ('EH-2026-10', '2026-10-01', '2026-10-31', 3000, '2027-03-15'),
        ('EH-2026-11', '2026-11-01', '2026-11-30', 2000, '2027-03-15'),
    ]:
        writer.writerow([reference,start,end,units,units,issuance,'Fictional demonstration data; forecast units are not issued credits.'])
