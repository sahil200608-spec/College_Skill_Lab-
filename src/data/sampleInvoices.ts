import type { InvoiceExtraction } from "../lib/invoiceSchema.ts";

export interface SampleInvoice {
  id: string;
  title: string;
  layoutType: string;
  category: "valid" | "erroneous_total" | "edge_case";
  description: string;
  rawText: string;
  groundTruth: InvoiceExtraction;
  expectedMismatch: boolean;
}

export const SAMPLE_INVOICES: SampleInvoice[] = [
  {
    id: "sample-01",
    title: "ACME Supplies",
    layoutType: "Simple Text Statement",
    category: "erroneous_total",
    description: "Reference layout with deliberate $1.50 total mismatch (60.50 computed vs 62.00 printed).",
    expectedMismatch: true,
    rawText: `ACME Supplies
Invoice INV-2041
Date 2026-11-18

Widgets x 4            40.00
Cables x 2             15.00
Tax                     5.50

Total                  62.00`,
    groundTruth: {
      vendor: "ACME Supplies",
      invoice_number: "INV-2041",
      date: "2026-11-18",
      currency: "USD",
      line_items: [
        { description: "Widgets", quantity: 4, unit_price: 10.0, amount: 40.0 },
        { description: "Cables", quantity: 2, unit_price: 7.5, amount: 15.0 },
      ],
      subtotal: null,
      tax: 5.5,
      total: 62.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-02",
    title: "Northstar Logistics",
    layoutType: "Classic Corporate Table",
    category: "valid",
    description: "Multi-column B2B freight invoice with PO reference and net terms.",
    expectedMismatch: false,
    rawText: `NORTHSTAR LOGISTICS INC.
800 Harbor Blvd, Seattle, WA 98101
============================================================
INVOICE NO: NSL-88412          INVOICE DATE: Nov 04, 2026
BILL TO: Apex Manufacturing    TERMS: Net 30
------------------------------------------------------------
QTY   DESCRIPTION                  UNIT PRICE    LINE TOTAL
  3   Pallet Freight (Zone 4)          240.00        720.00
  1   Cold-Chain Handling Fee           85.00         85.00
 12   Protective Crating Units          14.50        174.00
------------------------------------------------------------
                                   SUBTOTAL:         979.00
                                   TAX (8.0%):        78.32
                                   AMOUNT DUE:     $1057.32`,
    groundTruth: {
      vendor: "Northstar Logistics Inc.",
      invoice_number: "NSL-88412",
      date: "2026-11-04",
      currency: "USD",
      line_items: [
        { description: "Pallet Freight (Zone 4)", quantity: 3, unit_price: 240.0, amount: 720.0 },
        { description: "Cold-Chain Handling Fee", quantity: 1, unit_price: 85.0, amount: 85.0 },
        { description: "Protective Crating Units", quantity: 12, unit_price: 14.5, amount: 174.0 },
      ],
      subtotal: 979.0,
      tax: 78.32,
      total: 1057.32,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-03",
    title: "Summit Hardware & Supply",
    layoutType: "Thermal POS Receipt",
    category: "valid",
    description: "Narrow 32-column thermal register receipt with abbreviated SKUs.",
    expectedMismatch: false,
    rawText: `   SUMMIT HARDWARE & SUPPLY
      412 Oak St, Denver CO
   RCPT #SH-99201  10/12/2026
--------------------------------
2 x HEX BOLT 1/4IN @ 4.50   9.00
1 x DRILL BIT SET          28.00
3 x WORK GLOVES LRG @ 6.00 18.00
--------------------------------
SUBTOTAL                   55.00
SALES TAX                   4.40
TOTAL                     $59.40
CARD ****4821 APPROVED`,
    groundTruth: {
      vendor: "Summit Hardware & Supply",
      invoice_number: "SH-99201",
      date: "2026-10-12",
      currency: "USD",
      line_items: [
        { description: "HEX BOLT 1/4IN", quantity: 2, unit_price: 4.5, amount: 9.0 },
        { description: "DRILL BIT SET", quantity: 1, unit_price: 28.0, amount: 28.0 },
        { description: "WORK GLOVES LRG", quantity: 3, unit_price: 6.0, amount: 18.0 },
      ],
      subtotal: 55.0,
      tax: 4.4,
      total: 59.4,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-04",
    title: "Elena Vance Design Studio",
    layoutType: "Freelance Timesheet",
    category: "erroneous_total",
    description: "Consultant hours invoice with deliberate $150.00 addition error on total.",
    expectedMismatch: true,
    rawText: `ELENA VANCE DESIGN STUDIO
Independent Brand & UI Consultancy
Invoice #EV-2026-19
Issued: December 1, 2026

Services Rendered:
- Discovery & Wireframing: 14 hrs @ $125.00/hr = $1,750.00
- Design System Tokens: 8 hrs @ $125.00/hr = $1,000.00
- Interactive Prototype Handoff: 6 hrs @ $125.00/hr = $750.00

Subtotal: $3,500.00
Tax: $0.00
Total Payable: $3,650.00

Please remit via ACH within 14 days.`,
    groundTruth: {
      vendor: "Elena Vance Design Studio",
      invoice_number: "EV-2026-19",
      date: "2026-12-01",
      currency: "USD",
      line_items: [
        { description: "Discovery & Wireframing", quantity: 14, unit_price: 125.0, amount: 1750.0 },
        { description: "Design System Tokens", quantity: 8, unit_price: 125.0, amount: 1000.0 },
        { description: "Interactive Prototype Handoff", quantity: 6, unit_price: 125.0, amount: 750.0 },
      ],
      subtotal: 3500.0,
      tax: 0.0,
      total: 3650.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-05",
    title: "CloudScale Systems",
    layoutType: "SaaS Usage Statement",
    category: "valid",
    description: "Cloud infrastructure bill including metered compute and promotional credit.",
    expectedMismatch: false,
    rawText: `CloudScale Systems Inc.
Statement Period: Nov 2026 | Billing Date: 2026-11-30
Reference: CS-2026-11094

Line Item                         Qty        Unit       Total
Kubernetes Worker Nodes (c6i)       4     $120.00     $480.00
Managed Postgres Cluster            1     $210.00     $210.00
Egress Bandwidth (TB)               3      $18.00      $54.00
Startup Credit Applied              1     -$50.00     -$50.00

Subtotal: $694.00
Estimated Tax (0%): $0.00
Total Charged: $694.00`,
    groundTruth: {
      vendor: "CloudScale Systems Inc.",
      invoice_number: "CS-2026-11094",
      date: "2026-11-30",
      currency: "USD",
      line_items: [
        { description: "Kubernetes Worker Nodes (c6i)", quantity: 4, unit_price: 120.0, amount: 480.0 },
        { description: "Managed Postgres Cluster", quantity: 1, unit_price: 210.0, amount: 210.0 },
        { description: "Egress Bandwidth (TB)", quantity: 3, unit_price: 18.0, amount: 54.0 },
        { description: "Startup Credit Applied", quantity: 1, unit_price: -50.0, amount: -50.0 },
      ],
      subtotal: 694.0,
      tax: 0.0,
      total: 694.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-06",
    title: "Atelier Braun GmbH",
    layoutType: "European VAT Format",
    category: "valid",
    description: "EUR invoice using DD.MM.YYYY European date and 19% MwSt VAT.",
    expectedMismatch: false,
    rawText: `Atelier Braun GmbH
Friedrichstrasse 114, 10117 Berlin
Rechnungsnummer: AB-2026-408
Datum: 22.10.2026

Pos  Leistung                     Menge    Einzelpreis    Gesamt (EUR)
1    Architectural Lighting Plan     1        1200.00         1200.00
2    LED Track Fixtures              6          95.00          570.00

Nettobetrag: €1770.00
MwSt 19%:    €336.30
Gesamtbetrag: €2106.30`,
    groundTruth: {
      vendor: "Atelier Braun GmbH",
      invoice_number: "AB-2026-408",
      date: "2026-10-22",
      currency: "EUR",
      line_items: [
        { description: "Architectural Lighting Plan", quantity: 1, unit_price: 1200.0, amount: 1200.0 },
        { description: "LED Track Fixtures", quantity: 6, unit_price: 95.0, amount: 570.0 },
      ],
      subtotal: 1770.0,
      tax: 336.3,
      total: 2106.3,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-07",
    title: "Pacific Rim Foods",
    layoutType: "Wholesale Packing Invoice",
    category: "erroneous_total",
    description: "6-line wholesale invoice with a quantity × unit_price line-item math error.",
    expectedMismatch: true,
    rawText: `PACIFIC RIM FOODS DISTRIBUTORS
Invoice: PRF-7740   |   Date: 2026-11-09

Item                        Qty    Rate     Amount
Jasmine Rice 50lb Bag        10   34.00     340.00
Sesame Oil 1 Gal              5   22.00     110.00
Tamari Soy Sauce Case         4   42.50     190.00
Nori Sheets 100ct             8   12.00      96.00
Bamboo Skewers Box            6    8.50      51.00
Chilled Delivery Fee          1   35.00      35.00

Subtotal: $822.00
Tax: $0.00
Grand Total: $802.00`,
    groundTruth: {
      vendor: "Pacific Rim Foods Distributors",
      invoice_number: "PRF-7740",
      date: "2026-11-09",
      currency: "USD",
      line_items: [
        { description: "Jasmine Rice 50lb Bag", quantity: 10, unit_price: 34.0, amount: 340.0 },
        { description: "Sesame Oil 1 Gal", quantity: 5, unit_price: 22.0, amount: 110.0 },
        { description: "Tamari Soy Sauce Case", quantity: 4, unit_price: 42.5, amount: 190.0 },
        { description: "Nori Sheets 100ct", quantity: 8, unit_price: 12.0, amount: 96.0 },
        { description: "Bamboo Skewers Box", quantity: 6, unit_price: 8.5, amount: 51.0 },
        { description: "Chilled Delivery Fee", quantity: 1, unit_price: 35.0, amount: 35.0 },
      ],
      subtotal: 822.0,
      tax: 0.0,
      total: 802.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-08",
    title: "Harborview Dental Care",
    layoutType: "Medical Clinic Statement",
    category: "valid",
    description: "Healthcare statement with CDT procedure codes and zero tax.",
    expectedMismatch: false,
    rawText: `HARBORVIEW DENTAL CARE
Patient Billing Statement
Ref No: HDC-5519
Service Date: 2026-10-29

Code    Procedure                        Fee
D0150   Comprehensive Oral Exam        95.00
D1110   Adult Prophylaxis Cleaning    135.00
D0274   Bitewing Radiographs (4)       75.00

Tax: $0.00
Patient Balance Due: $305.00`,
    groundTruth: {
      vendor: "Harborview Dental Care",
      invoice_number: "HDC-5519",
      date: "2026-10-29",
      currency: "USD",
      line_items: [
        { description: "D0150 Comprehensive Oral Exam", quantity: 1, unit_price: 95.0, amount: 95.0 },
        { description: "D1110 Adult Prophylaxis Cleaning", quantity: 1, unit_price: 135.0, amount: 135.0 },
        { description: "D0274 Bitewing Radiographs (4)", quantity: 1, unit_price: 75.0, amount: 75.0 },
      ],
      subtotal: null,
      tax: 0.0,
      total: 305.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-09",
    title: "Atlas Cargo Express",
    layoutType: "Freight Waybill",
    category: "valid",
    description: "GBP international air freight bill with fuel surcharge and customs clearance.",
    expectedMismatch: false,
    rawText: `ATLAS CARGO EXPRESS LTD (London)
Waybill / Invoice: ACE-GB-3302
Date of Issue: 03 Nov 2026

Charges Breakdown (GBP):
Air Freight LHR -> JFK (420 kg @ £2.10/kg) ...... £882.00
Fuel Surcharge ................................... £64.50
Customs Brokerage Clearance ...................... £45.00

Subtotal: £991.50
VAT (20%): £198.30
Total Invoice Amount: £1189.80`,
    groundTruth: {
      vendor: "Atlas Cargo Express Ltd",
      invoice_number: "ACE-GB-3302",
      date: "2026-11-03",
      currency: "GBP",
      line_items: [
        { description: "Air Freight LHR -> JFK (420 kg)", quantity: 420, unit_price: 2.1, amount: 882.0 },
        { description: "Fuel Surcharge", quantity: 1, unit_price: 64.5, amount: 64.5 },
        { description: "Customs Brokerage Clearance", quantity: 1, unit_price: 45.0, amount: 45.0 },
      ],
      subtotal: 991.5,
      tax: 198.3,
      total: 1189.8,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-10",
    title: "Bistro Lumiere Catering",
    layoutType: "Hospitality Receipt",
    category: "erroneous_total",
    description: "Team lunch receipt with deliberate $10.00 overcharge on printed total.",
    expectedMismatch: true,
    rawText: `BISTRO LUMIERE
215 Market St, San Francisco
Check #BL-1084 | Date: 2026-11-14

4 Sandwich Platters @ 28.00      112.00
2 Seasonal Salad Bowls @ 22.00    44.00
1 Artisan Coffee Urn              36.00

Subtotal                         192.00
Tax (8.625%)                      16.56
TOTAL                            218.56`,
    groundTruth: {
      vendor: "Bistro Lumiere",
      invoice_number: "BL-1084",
      date: "2026-11-14",
      currency: "USD",
      line_items: [
        { description: "Sandwich Platters", quantity: 4, unit_price: 28.0, amount: 112.0 },
        { description: "Seasonal Salad Bowls", quantity: 2, unit_price: 22.0, amount: 44.0 },
        { description: "Artisan Coffee Urn", quantity: 1, unit_price: 36.0, amount: 36.0 },
      ],
      subtotal: 192.0,
      tax: 16.56,
      total: 218.56,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-11",
    title: "Ironwood Builders LLC",
    layoutType: "Missing Field Edge Case",
    category: "edge_case",
    description: "Contractor progress bill missing an invoice number and containing an invalid calendar date.",
    expectedMismatch: true,
    rawText: `Ironwood Builders LLC
Progress Billing — Warehouse Mezzanine Repair
Date: 2026-02-30

Materials: Steel Angle Brackets (10 pcs @ $18.00)   $180.00
Labor: Structural Welding (5 hrs @ $90.00)          $450.00

Tax: $0.00
Total Due: $630.00`,
    groundTruth: {
      vendor: "Ironwood Builders LLC",
      invoice_number: null,
      date: "2026-02-30",
      currency: "USD",
      line_items: [
        { description: "Materials: Steel Angle Brackets", quantity: 10, unit_price: 18.0, amount: 180.0 },
        { description: "Labor: Structural Welding", quantity: 5, unit_price: 90.0, amount: 450.0 },
      ],
      subtotal: null,
      tax: 0.0,
      total: 630.0,
      model_confidence: "medium",
      extraction_notes: null,
    },
  },
  {
    id: "sample-12",
    title: "Metro Fiber & Power",
    layoutType: "Utility Billing Statement",
    category: "valid",
    description: "Monthly commercial telecom and internet bill with regulatory tax.",
    expectedMismatch: false,
    rawText: `METRO FIBER & POWER
Account Statement #MFP-904118
Billing Date: 2026-11-01

1x Dedicated 10G Fiber Circuit       450.00
1x Static IPv4 /28 Block              45.00
1x Managed Failover LTE               35.00

Subtotal:                            530.00
Municipal Telecom Tax:                37.10
Total Amount Due:                   $567.10`,
    groundTruth: {
      vendor: "Metro Fiber & Power",
      invoice_number: "MFP-904118",
      date: "2026-11-01",
      currency: "USD",
      line_items: [
        { description: "Dedicated 10G Fiber Circuit", quantity: 1, unit_price: 450.0, amount: 450.0 },
        { description: "Static IPv4 /28 Block", quantity: 1, unit_price: 45.0, amount: 45.0 },
        { description: "Managed Failover LTE", quantity: 1, unit_price: 35.0, amount: 35.0 },
      ],
      subtotal: 530.0,
      tax: 37.1,
      total: 567.1,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-13",
    title: "QuickFix IT Support",
    layoutType: "Unstructured Email Prose",
    category: "valid",
    description: "Informal plain-text email invoice written in paragraph sentences.",
    expectedMismatch: false,
    rawText: `Hi Finance Team,

Sending over QuickFix IT Support invoice QF-2026-77 dated November 21, 2026.
This covers 3 workstation SSD upgrades at $110.00 each ($330.00) plus 2 hours of on-site network troubleshooting at $85.00/hr ($170.00).
Sales tax comes to $40.00, bringing the grand total to $540.00.

Thanks,
Marcus @ QuickFix IT Support`,
    groundTruth: {
      vendor: "QuickFix IT Support",
      invoice_number: "QF-2026-77",
      date: "2026-11-21",
      currency: "USD",
      line_items: [
        { description: "Workstation SSD upgrades", quantity: 3, unit_price: 110.0, amount: 330.0 },
        { description: "On-site network troubleshooting", quantity: 2, unit_price: 85.0, amount: 170.0 },
      ],
      subtotal: null,
      tax: 40.0,
      total: 540.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-14",
    title: "Sterling & Cole LLP",
    layoutType: "Legal Retainer Statement",
    category: "erroneous_total",
    description: "Law firm fee bill where disbursements were omitted from the printed total.",
    expectedMismatch: true,
    rawText: `STERLING & COLE LLP — ATTORNEYS AT LAW
Invoice Number: SC-2026-312
Date: 2026-11-15

Professional Services:
2.5 hrs Contract Review @ $320.00/hr        800.00
1.0 hrs Trademark Filing Prep @ $320.00/hr  320.00

Disbursements:
USPTO Filing Fee (1 @ $350.00)              350.00

Tax:                                          0.00
TOTAL DUE:                                $1120.00`,
    groundTruth: {
      vendor: "Sterling & Cole LLP",
      invoice_number: "SC-2026-312",
      date: "2026-11-15",
      currency: "USD",
      line_items: [
        { description: "Contract Review", quantity: 2.5, unit_price: 320.0, amount: 800.0 },
        { description: "Trademark Filing Prep", quantity: 1.0, unit_price: 320.0, amount: 320.0 },
        { description: "USPTO Filing Fee", quantity: 1, unit_price: 350.0, amount: 350.0 },
      ],
      subtotal: null,
      tax: 0.0,
      total: 1120.0,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
  {
    id: "sample-15",
    title: "Nordic Home Goods",
    layoutType: "E-Commerce Packing Slip",
    category: "valid",
    description: "Online order receipt with SKU codes, shipping charge, and tax.",
    expectedMismatch: false,
    rawText: `NORDIC HOME GOODS
Order / Invoice #NHG-64019
Order Date: 2026-11-25

SKU-104  Ceramic Desk Lamp        x2   $48.00   $96.00
SKU-219  Wool Felt Desk Mat       x3   $24.00   $72.00
SHIP-01  Express Courier          x1   $14.00   $14.00

Items Subtotal: $182.00
Tax: $14.56
Order Total: $196.56`,
    groundTruth: {
      vendor: "Nordic Home Goods",
      invoice_number: "NHG-64019",
      date: "2026-11-25",
      currency: "USD",
      line_items: [
        { description: "SKU-104 Ceramic Desk Lamp", quantity: 2, unit_price: 48.0, amount: 96.0 },
        { description: "SKU-219 Wool Felt Desk Mat", quantity: 3, unit_price: 24.0, amount: 72.0 },
        { description: "SHIP-01 Express Courier", quantity: 1, unit_price: 14.0, amount: 14.0 },
      ],
      subtotal: 182.0,
      tax: 14.56,
      total: 196.56,
      model_confidence: "high",
      extraction_notes: null,
    },
  },
];
