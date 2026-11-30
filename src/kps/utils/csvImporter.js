// Reusable CSV Parser, Schema Validator, Normalizer & Duplicate Detector
// Supports all uploaded KPS Logistics Excel-to-CSV worksheets.

export function parseCsvText(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function isFormulaValue(val) {
  const s = String(val ?? '').trim();
  return s.startsWith('=') || s.startsWith('<openpyxl');
}

export function cleanText(val) {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  if (isFormulaValue(s)) return '';
  return s.replace(/\s+/g, ' ');
}

export function cleanIdentifier(val) {
  const s = cleanText(val);
  if (!s) return '';
  // pandas / openpyxl exports integer IDs like 1187.0 or 7602950.0
  if (/^\d+\.0$/.test(s)) {
    return s.slice(0, -2);
  }
  return s;
}

const MONTH_MAP = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

export function normalizeDate(val) {
  const raw = cleanText(val);
  if (!raw) return { iso: '', raw: '', valid: true };

  // YYYY-MM-DD or YYYY-MM-DD HH:MM:SS
  let m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+\d{2}:\d{2}:\d{2})?$/);
  if (m) {
    const iso = `${m[1]}-${m[2]}-${m[3]}`;
    return { iso, raw, valid: isValidIsoDate(iso) };
  }

  // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY
  m = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    const yyyy = m[3];
    const iso = `${yyyy}-${mm}-${dd}`;
    return { iso, raw, valid: isValidIsoDate(iso) };
  }

  // DD-MMM-YYYY or DD-MMM-YY
  m = raw.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ](\d{2,4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = MONTH_MAP[m[2].toLowerCase()];
    const yyyy = m[3].length === 2 ? `20${m[3]}` : m[3];
    if (mm) {
      const iso = `${yyyy}-${mm}-${dd}`;
      return { iso, raw, valid: isValidIsoDate(iso) };
    }
  }

  return { iso: '', raw, valid: false };
}

function isValidIsoDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function normalizeNumber(val) {
  const s = cleanText(val);
  if (!s) return null;
  const cleaned = s.replace(/[₹,\s]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function normalizeExecutiveName(name) {
  const s = cleanText(name);
  if (!s) return '';
  if (s.toLowerCase() === 'sulochana') return 'Sulochana';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function detectCsvModule(rows, filename = '') {
  const flatTop = rows
    .slice(0, 6)
    .map((r) => r.map((c) => cleanText(c).toLowerCase()).join(' | '))
    .join('\n');
  const fname = String(filename || '').toLowerCase();

  if (flatTop.includes('import department') || (flatTop.includes('boe no') && flatTop.includes('customer name (consignee)'))) {
    return 'import_sheet1';
  }
  if (flatTop.includes('export department') || (flatTop.includes('sb no') && flatTop.includes('leo date'))) {
    return 'export_sheet1';
  }
  if (flatTop.includes('job no (as per tally / register') || flatTop.includes('shipper / importer (customer)')) {
    return 'ff_master_data';
  }
  if (flatTop.includes('type (purchase / sale)') || flatTop.includes('charge head')) {
    return 'ff_purchase_sales';
  }
  if (flatTop.includes('inquiry / quote ref') || flatTop.includes('quote status')) {
    return 'ff_pricing_kpi';
  }
  if (flatTop.includes('indirect expenses') || (flatTop.includes('expense head') && flatTop.includes('fy total'))) {
    return 'ff_indirect_expenses';
  }
  if (flatTop.includes('kpi settings') || (flatTop.includes('measurement method') && flatTop.includes('weight'))) {
    return 'ff_kpi_settings';
  }
  if (flatTop.includes('master column') && flatTop.includes('import dsr (y/n)')) {
    return flatTop.includes('export master') || fname.includes('b45051ca') ? 'dsr_columns_export' : 'dsr_columns_import';
  }
  if (flatTop.includes('kpi_hradmin') || flatTop.includes('hr admin')) {
    return 'hr_admin';
  }
  if (flatTop.includes('transport') || flatTop.includes('vehicle') || flatTop.includes('tyre stock')) {
    return 'transport_kpi';
  }
  return 'unknown';
}

export function importImportSheet1(rows, existingJobNos = new Set()) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]) === 'User Name' && cleanText(r[4]) === 'Job No');
  if (headerRowIdx === -1) {
    return {
      module: 'import_sheet1',
      records: [],
      duplicates: [],
      warnings: [],
      errors: ['Missing expected Import Sheet1 header ("User Name", ..., "Job No").'],
      stats: { totalRowsScanned: rows.length, imported: 0, skippedDuplicates: 0, warnings: 0 },
    };
  }

  const seenJobNos = new Set(existingJobNos);
  const recordByJobNo = new Map();
  const records = [];
  const duplicates = [];
  const warnings = [];

  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const excelRow = idx + 1;
    // Literal data exists in columns 0..20
    const hasLiteral = r.slice(0, 21).some((c) => cleanText(c) !== '');
    if (!hasLiteral) continue;

    const jobNo = cleanIdentifier(r[4]);
    const executive = normalizeExecutiveName(r[0]);
    const customerName = cleanText(r[2]);
    const billingParty = cleanText(r[3]) || customerName;

    const docRecDate = normalizeDate(r[1]);
    const jobDate = normalizeDate(r[5]);
    const arrivalDate = normalizeDate(r[6]);
    const boeDate = normalizeDate(r[8]);
    const oocDate = normalizeDate(r[9]);
    const deliveryDate = normalizeDate(r[10]);
    const docsToAccountsDate = normalizeDate(r[11]);
    const serviceInvoiceDate = normalizeDate(r[18]);
    const docDispatchDate = normalizeDate(r[20]);

    const blankSig = !jobNo ? `BLANK|${excelRow}|${customerName}|${executive}` : '';
    const dedupKey = jobNo || blankSig;

    if (dedupKey && seenJobNos.has(dedupKey)) {
      const existingRec = recordByJobNo.get(jobNo);
      let merged = false;
      if (existingRec) {
        const candidate = {
          userName: executive,
          docRecDate: docRecDate.iso,
          customerName,
          billingParty,
          jobDate: jobDate.iso,
          arrivalDate: arrivalDate.iso,
          boeNo: cleanIdentifier(r[7]),
          boeDate: boeDate.iso,
          oocDate: oocDate.iso,
          deliveryDate: deliveryDate.iso,
          docsToAccountsDate: docsToAccountsDate.iso,
          buy: normalizeNumber(r[12]),
          sell: normalizeNumber(r[13]),
          remarks: cleanText(r[15]),
          serviceInvoiceNo: cleanText(r[17]),
          serviceInvoiceDate: serviceInvoiceDate.iso,
          invoiceAmount: normalizeNumber(r[19]),
          docDispatchDate: docDispatchDate.iso,
        };
        Object.keys(candidate).forEach((k) => {
          if ((existingRec[k] === '' || existingRec[k] === null) && candidate[k] !== '' && candidate[k] !== null) {
            existingRec[k] = candidate[k];
            merged = true;
          }
        });
      }
      duplicates.push({
        excelRow,
        jobNo,
        customerName,
        executive,
        mergedEmptyFields: merged,
        reason: `Duplicate Import Job No "${jobNo}"${merged ? ' (empty fields merged into primary row)' : ''}`,
      });
      continue;
    }
    if (dedupKey) seenJobNos.add(dedupKey);

    const rowIssues = [];
    if (!jobNo) rowIssues.push('Missing Job No');
    if (!customerName) rowIssues.push('Missing Customer Name');
    if (!boeDate.valid) rowIssues.push(`Non-date BOE Date: "${boeDate.raw}"`);
    if (!jobDate.valid) rowIssues.push(`Non-date Job Date: "${jobDate.raw}"`);
    if (!arrivalDate.valid) rowIssues.push(`Non-date Arrival Date: "${arrivalDate.raw}"`);
    if (!oocDate.valid) rowIssues.push(`Non-date OOC Date: "${oocDate.raw}"`);
    if (!deliveryDate.valid) rowIssues.push(`Non-date Delivery Date: "${deliveryDate.raw}"`);
    if (!docsToAccountsDate.valid) rowIssues.push(`Non-date Docs-to-Accounts Date: "${docsToAccountsDate.raw}"`);
    if (!serviceInvoiceDate.valid) rowIssues.push(`Non-date Invoice Date: "${serviceInvoiceDate.raw}"`);

    if (rowIssues.length > 0) {
      warnings.push({ excelRow, jobNo: jobNo || '(blank)', issues: rowIssues });
    }

    const id = jobNo ? `IMP-${jobNo}` : `IMP-ROW-${excelRow}`;

    const rec = {
      id,
      sourceRow: excelRow,
      jobType: 'Import',
      userName: executive,
      docRecDate: docRecDate.iso,
      customerName,
      billingParty,
      jobNo,
      jobDate: jobDate.iso,
      arrivalDate: arrivalDate.iso,
      boeNo: cleanIdentifier(r[7]),
      boeDate: boeDate.iso,
      boeDateNote: !boeDate.valid ? boeDate.raw : '',
      oocDate: oocDate.iso,
      deliveryDate: deliveryDate.iso,
      docsToAccountsDate: docsToAccountsDate.iso,
      buy: normalizeNumber(r[12]),
      sell: normalizeNumber(r[13]),
      remarks: cleanText(r[15]),
      serviceInvoiceNo: cleanText(r[17]),
      serviceInvoiceDate: serviceInvoiceDate.iso,
      invoiceAmount: normalizeNumber(r[19]),
      docDispatchDate: docDispatchDate.iso,
      ...(rowIssues.length > 0 ? { dataIssues: rowIssues } : {}),
    };
    if (jobNo) recordByJobNo.set(jobNo, rec);
    records.push(rec);
  }

  return {
    module: 'import_sheet1',
    records,
    duplicates,
    warnings,
    errors: [],
    stats: {
      totalRowsScanned: rows.length - headerRowIdx - 1,
      imported: records.length,
      skippedDuplicates: duplicates.length,
      warnings: warnings.length,
    },
  };
}

export function importExportSheet1(rows, existingJobNos = new Set()) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]) === 'User Name' && cleanText(r[3]) === 'Job No');
  if (headerRowIdx === -1) {
    return {
      module: 'export_sheet1',
      records: [],
      duplicates: [],
      warnings: [],
      errors: ['Missing expected Export Sheet1 header ("User Name", "Customer Name", "Doc Rec Date", "Job No").'],
      stats: { totalRowsScanned: rows.length, imported: 0, skippedDuplicates: 0, warnings: 0 },
    };
  }

  // First pass: collect rows by Job No so if duplicate exists we enrich empty fields on primary row and log duplicate
  const seenMap = new Map();
  const seenSet = new Set(existingJobNos);
  const records = [];
  const duplicates = [];
  const warnings = [];

  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const excelRow = idx + 1;
    const hasLiteral = r.slice(0, 21).some((c) => cleanText(c) !== '');
    if (!hasLiteral) continue;

    const jobNo = cleanIdentifier(r[3]);
    const executive = normalizeExecutiveName(r[0]);
    const customerName = cleanText(r[1]);

    const docRecDate = normalizeDate(r[2]);
    const jobDate = normalizeDate(r[4]);
    const sbDate = normalizeDate(r[6]);
    const leoDate = normalizeDate(r[7]);
    const docsToAccountsDate = normalizeDate(r[8]);
    const egmDate = normalizeDate(r[10]);
    const serviceInvoiceDate = normalizeDate(r[18]);
    const docDispatchDate = normalizeDate(r[20]);

    const blankSig = !jobNo ? `BLANK|${excelRow}|${customerName}|${executive}` : '';
    const dedupKey = jobNo || blankSig;

    if (dedupKey && seenSet.has(dedupKey)) {
      const existingRec = seenMap.get(jobNo);
      let merged = false;
      if (existingRec) {
        const candidate = {
          userName: executive,
          customerName,
          billingParty: customerName,
          docRecDate: docRecDate.iso,
          jobDate: jobDate.iso,
          sbNo: cleanIdentifier(r[5]),
          sbDate: sbDate.iso,
          leoDate: leoDate.iso,
          docsToAccountsDate: docsToAccountsDate.iso,
          egmNo: cleanIdentifier(r[9]),
          egmDate: egmDate.iso,
          egmStatus: cleanText(r[11]),
          buy: normalizeNumber(r[12]),
          sell: normalizeNumber(r[13]),
          remarks: cleanText(r[15]),
          serviceInvoiceNo: cleanText(r[17]),
          serviceInvoiceDate: serviceInvoiceDate.iso,
          invoiceAmount: normalizeNumber(r[19]),
          docDispatchDate: docDispatchDate.iso,
        };
        Object.keys(candidate).forEach((k) => {
          if ((existingRec[k] === '' || existingRec[k] === null) && candidate[k] !== '' && candidate[k] !== null) {
            existingRec[k] = candidate[k];
            merged = true;
          }
        });
      }
      duplicates.push({
        excelRow,
        jobNo,
        customerName,
        executive,
        sbNo: cleanIdentifier(r[5]),
        serviceInvoiceNo: cleanText(r[17]),
        mergedEmptyFields: merged,
        reason: `Duplicate Export Job No "${jobNo}"${merged ? ' (empty fields merged into primary row)' : ''}`,
      });
      continue;
    }
    if (dedupKey) seenSet.add(dedupKey);

    const rowIssues = [];
    if (!jobNo) rowIssues.push('Missing Job No');
    if (!customerName) rowIssues.push('Missing Customer Name');
    if (!docRecDate.valid) rowIssues.push(`Non-date Doc Rec Date: "${docRecDate.raw}"`);
    if (!egmDate.valid) rowIssues.push(`Non-date EGM Date: "${egmDate.raw}"`);
    if (!docsToAccountsDate.valid) rowIssues.push(`Non-date Docs-to-Accounts Date: "${docsToAccountsDate.raw}"`);
    if (!serviceInvoiceDate.valid) rowIssues.push(`Non-date Invoice Date: "${serviceInvoiceDate.raw}"`);
    if (!docDispatchDate.valid) rowIssues.push(`Non-date Dispatch Date: "${docDispatchDate.raw}"`);

    if (rowIssues.length > 0) {
      warnings.push({ excelRow, jobNo: jobNo || '(blank)', issues: rowIssues });
    }

    const rec = {
      id: jobNo ? `EXP-${jobNo}` : `EXP-ROW-${excelRow}`,
      sourceRow: excelRow,
      jobType: 'Export',
      userName: executive,
      customerName,
      billingParty: customerName, // Per HOME_c266f387 rule 7: Export Master has no separate Billing Party column
      docRecDate: docRecDate.iso,
      jobNo,
      jobDate: jobDate.iso,
      sbNo: cleanIdentifier(r[5]),
      sbDate: sbDate.iso,
      leoDate: leoDate.iso,
      docsToAccountsDate: docsToAccountsDate.iso,
      egmNo: cleanIdentifier(r[9]),
      egmDate: egmDate.iso,
      egmDateNote: !egmDate.valid ? egmDate.raw : '',
      egmStatus: cleanText(r[11]),
      buy: normalizeNumber(r[12]),
      sell: normalizeNumber(r[13]),
      remarks: cleanText(r[15]),
      serviceInvoiceNo: cleanText(r[17]),
      serviceInvoiceDate: serviceInvoiceDate.iso,
      invoiceAmount: normalizeNumber(r[19]),
      docDispatchDate: docDispatchDate.iso,
      ...(rowIssues.length > 0 ? { dataIssues: rowIssues } : {}),
    };

    if (jobNo) seenMap.set(jobNo, rec);
    records.push(rec);
  }

  return {
    module: 'export_sheet1',
    records,
    duplicates,
    warnings,
    errors: [],
    stats: {
      totalRowsScanned: rows.length - headerRowIdx - 1,
      imported: records.length,
      skippedDuplicates: duplicates.length,
      warnings: warnings.length,
    },
  };
}

export function importFfMasterData(rows, existingJobNos = new Set()) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]).startsWith('Job No') && cleanText(r[1]) === 'Segment');
  if (headerRowIdx === -1) {
    return {
      module: 'ff_master_data',
      records: [],
      duplicates: [],
      warnings: [],
      errors: ['Missing expected FF Master Data header ("Job No...", "Segment").'],
      stats: { totalRowsScanned: rows.length, imported: 0, skippedDuplicates: 0, warnings: 0 },
    };
  }

  const seen = new Set(existingJobNos);
  const records = [];
  const duplicates = [];
  const warnings = [];

  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const excelRow = idx + 1;
    const jobNo = cleanText(r[0]);
    if (!jobNo) continue;

    if (seen.has(jobNo)) {
      duplicates.push({
        excelRow,
        jobNo,
        customerName: cleanText(r[6]),
        reason: `Duplicate FF Master Job No "${jobNo}"`,
      });
      continue;
    }
    seen.add(jobNo);

    const jobDate = normalizeDate(r[2]);
    const etd = normalizeDate(r[18]);
    const eta = normalizeDate(r[19]);
    const rowIssues = [];
    if (!jobDate.valid) rowIssues.push(`Invalid Job Date "${jobDate.raw}"`);
    if (rowIssues.length) warnings.push({ excelRow, jobNo, issues: rowIssues });

    records.push({
      id: `FF-${jobNo}`,
      sourceRow: excelRow,
      jobNo,
      segment: cleanText(r[1]),
      jobDate: jobDate.iso,
      jobStatus: cleanText(r[5]) || 'Open',
      customerName: cleanText(r[6]),
      consigneeSupplier: cleanText(r[7]),
      billingParty: cleanText(r[8]) || cleanText(r[6]),
      oldDsrJobNo: cleanText(r[9]),
      leadJobNo: cleanText(r[10]),
      commercialInvoiceNo: cleanText(r[11]),
      description: cleanText(r[12]),
      pol: cleanText(r[13]),
      pod: cleanText(r[14]),
      hblNo: cleanText(r[15]),
      mblNo: cleanIdentifier(r[16]),
      linerAirline: cleanText(r[17]),
      etd: etd.iso,
      eta: eta.iso,
      vesselVoyage: cleanText(r[20]),
      pkg: cleanText(r[21]),
      weightKg: normalizeNumber(r[22]),
      containerType: cleanText(r[23]),
      containerNo: cleanText(r[24]),
      jobRemarks: cleanText(r[25]),
      billingRemarks: cleanText(r[37]),
      // CS / Ops milestone timestamps (cols 42..64) if populated
      bookingRecAt: cleanText(r[42]),
      bookingConfAt: cleanText(r[43]),
      carrierBookingNo: cleanText(r[44]),
      milestoneUpdatesDue: normalizeNumber(r[45]),
      updatesSentOnTime: normalizeNumber(r[46]),
      queryRaisedAt: cleanText(r[47]),
      queryResolvedAt: cleanText(r[48]),
      cargoReadyDate: normalizeDate(r[49]).iso,
      cargoCutOffAt: cleanText(r[50]),
      siSubmittedAt: cleanText(r[51]),
      actualGateInAt: cleanText(r[52]),
      rolledOver: cleanText(r[53]),
      atd: normalizeDate(r[54]).iso,
      draftHblReleasedAt: cleanText(r[55]),
      hblErrors: normalizeNumber(r[56]),
      ata: normalizeDate(r[57]).iso,
      deliveryDate: normalizeDate(r[58]).iso,
      podReceivedDate: normalizeDate(r[61]).iso,
      invoiceIssuedAt: cleanText(r[62]),
      fileClosedDate: normalizeDate(r[63]).iso,
      kpiRemarks: cleanText(r[64]),
    });
  }

  return {
    module: 'ff_master_data',
    records,
    duplicates,
    warnings,
    errors: [],
    stats: {
      totalRowsScanned: rows.length - headerRowIdx - 1,
      imported: records.length,
      skippedDuplicates: duplicates.length,
      warnings: warnings.length,
    },
  };
}

export function importPurchaseSales(rows, existingKeys = new Set()) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]) === 'Line No' && cleanText(r[1]).includes('Type'));
  if (headerRowIdx === -1) {
    return {
      module: 'ff_purchase_sales',
      records: [],
      duplicates: [],
      warnings: [],
      errors: ['Missing expected Purchase & Sales header ("Line No", "Type (Purchase / Sale)").'],
      stats: { totalRowsScanned: rows.length, imported: 0, skippedDuplicates: 0, warnings: 0 },
    };
  }

  const seen = new Set(existingKeys);
  const records = [];
  const duplicates = [];
  const warnings = [];

  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const excelRow = idx + 1;
    const jobNo = cleanText(r[2]);
    const type = cleanText(r[1]);
    if (!jobNo && !cleanText(r[5])) continue;

    const billNo = cleanText(r[5]);
    const billDateNorm = normalizeDate(r[6]);
    const vendorCustomer = cleanText(r[7]);
    const book = cleanText(r[8]) || 'KPS Worldwide';
    const chargeHead = cleanText(r[9]);
    const netAmount = normalizeNumber(r[10]) ?? 0;
    const gstPct = normalizeNumber(r[11]);
    const gstActual = normalizeNumber(r[12]);

    const dedupKey = `${type}|${jobNo}|${billNo}|${chargeHead}|${netAmount}`;
    if (seen.has(dedupKey)) {
      duplicates.push({
        excelRow,
        jobNo,
        billNo,
        chargeHead,
        reason: `Duplicate Purchase/Sales line (${type} · ${jobNo} · ${billNo} · ${chargeHead})`,
      });
      continue;
    }
    seen.add(dedupKey);

    const rowIssues = [];
    if (!billDateNorm.valid) {
      rowIssues.push(`Non-date Bill/Invoice Date: "${billDateNorm.raw}"`);
      warnings.push({ excelRow, jobNo, issues: rowIssues });
    }

    records.push({
      id: `PS-${excelRow}`,
      sourceRow: excelRow,
      lineNo: records.length + 1,
      type,
      jobNo,
      billNo,
      billDate: billDateNorm.iso,
      billDateRaw: billDateNorm.raw,
      vendorCustomer,
      book,
      chargeHead,
      netAmount,
      gstPct,
      gstActual,
      remarks: cleanText(r[16]),
      oldDsrJobNo: cleanText(r[18]),
    });
  }

  return {
    module: 'ff_purchase_sales',
    records,
    duplicates,
    warnings,
    errors: [],
    stats: {
      totalRowsScanned: rows.length - headerRowIdx - 1,
      imported: records.length,
      skippedDuplicates: duplicates.length,
      warnings: warnings.length,
    },
  };
}

export function importPricingKpi(rows, existingRefs = new Set()) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]) === 'Inquiry / Quote Ref');
  if (headerRowIdx === -1) {
    return {
      module: 'ff_pricing_kpi',
      records: [],
      duplicates: [],
      warnings: [],
      errors: ['Missing expected Pricing KPI header ("Inquiry / Quote Ref").'],
      stats: { totalRowsScanned: rows.length, imported: 0, skippedDuplicates: 0, warnings: 0 },
    };
  }

  const seen = new Set(existingRefs);
  const records = [];
  const duplicates = [];
  const warnings = [];

  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const excelRow = idx + 1;
    const hasLit = r.slice(0, 22).some((c) => cleanText(c) !== '');
    if (!hasLit) continue;

    const ref = cleanIdentifier(r[0]);
    if (ref && seen.has(ref)) {
      duplicates.push({
        excelRow,
        ref,
        customer: cleanText(r[4]),
        reason: `Duplicate Inquiry/Quote Ref "${ref}"`,
      });
      continue;
    }
    if (ref) seen.add(ref);

    const inquiryDate = normalizeDate(r[2]);
    const rowIssues = [];
    if (!inquiryDate.valid) {
      rowIssues.push(`Unparsed Inquiry Date "${inquiryDate.raw}"`);
      warnings.push({ excelRow, ref, issues: rowIssues });
    }

    records.push({
      id: ref ? `PRQ-${ref}` : `PRQ-ROW-${excelRow}`,
      sourceRow: excelRow,
      ref,
      linkedJobNo: cleanText(r[1]),
      inquiryDate: inquiryDate.iso,
      inquiryDateRaw: inquiryDate.raw,
      segment: cleanText(r[3]),
      customer: cleanText(r[4]),
      mode: cleanText(r[5]),
      role: cleanText(r[6]),
      containerType: cleanText(r[7]),
      inquiryRecAt: cleanText(r[8]),
      quoteType: cleanText(r[9]),
      quoteSentAt: cleanText(r[10]),
      quoteStatus: cleanText(r[11]) || 'Pending',
      buyRate: normalizeNumber(r[14]),
      sellRate: normalizeNumber(r[15]),
      teuUnits: normalizeNumber(r[17]),
      remarks: cleanText(r[21]),
    });
  }

  return {
    module: 'ff_pricing_kpi',
    records,
    duplicates,
    warnings,
    errors: [],
    stats: {
      totalRowsScanned: rows.length - headerRowIdx - 1,
      imported: records.length,
      skippedDuplicates: duplicates.length,
      warnings: warnings.length,
    },
  };
}

export function importDsrColumns(rows) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]) === 'Master column');
  if (headerRowIdx === -1) return [];
  const cols = [];
  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const masterColumn = cleanText(r[0]);
    if (!masterColumn) continue;
    cols.push({
      order: cols.length + 1,
      masterColumn,
      importVisible: cleanText(r[1]).toUpperCase() === 'Y',
      importCaption: cleanText(r[2]) || masterColumn,
      exportVisible: cleanText(r[3]).toUpperCase() === 'Y',
      exportCaption: cleanText(r[4]) || masterColumn,
    });
  }
  return cols;
}

export function importIndirectExpenses(rows) {
  const headerRowIdx = rows.findIndex((r) => cleanText(r[0]) === 'Expense Head');
  if (headerRowIdx === -1) return { officeOverheads: [], jobIndirect: [] };

  const monthHeaders = rows[headerRowIdx].slice(1, 13).map((c) => normalizeDate(c).iso.slice(0, 7));
  const officeOverheads = [];

  for (let idx = headerRowIdx + 1; idx < rows.length; idx++) {
    const r = rows[idx];
    const head = cleanText(r[0]);
    if (!head || head === 'Total Office Overheads') {
      if (head === 'Total Office Overheads') break;
      continue;
    }
    const monthly = {};
    monthHeaders.forEach((mKey, mIdx) => {
      if (!mKey) return;
      const val = normalizeNumber(r[mIdx + 1]);
      if (val !== null) monthly[mKey] = val;
    });
    officeOverheads.push({
      id: `OH-${officeOverheads.length + 1}`,
      expenseHead: head,
      monthly,
    });
  }

  const jobHeaderIdx = rows.findIndex((r) => cleanText(r[0]) === 'Job No (DSR)');
  const jobIndirect = [];
  if (jobHeaderIdx !== -1) {
    for (let idx = jobHeaderIdx + 1; idx < rows.length; idx++) {
      const r = rows[idx];
      const jobNo = cleanText(r[0]);
      const head = cleanText(r[3]);
      const amount = normalizeNumber(r[4]);
      if (!jobNo && !head && amount === null) continue;
      if (head === 'Total') continue;
      jobIndirect.push({
        id: `JIE-${idx + 1}`,
        jobNo,
        expenseHead: head,
        amount: amount || 0,
        remarks: cleanText(r[5]),
      });
    }
  }

  return { officeOverheads, jobIndirect };
}

export function importGenericCsvForRuntime(csvText, filename, currentData) {
  const rows = parseCsvText(csvText);
  if (!rows || rows.length === 0) {
    return { ok: false, module: 'unknown', errors: ['The uploaded CSV file is empty.'] };
  }
  const module = detectCsvModule(rows, filename);

  if (module === 'import_sheet1') {
    const existing = new Set(
      (currentData?.importJobs || []).map((j) =>
        j.jobNo ? j.jobNo : `BLANK|${j.sourceRow}|${j.customerName}|${j.userName}`
      )
    );
    return { ok: true, ...importImportSheet1(rows, existing) };
  }
  if (module === 'export_sheet1') {
    const existing = new Set(
      (currentData?.exportJobs || []).map((j) =>
        j.jobNo ? j.jobNo : `BLANK|${j.sourceRow}|${j.customerName}|${j.userName}`
      )
    );
    return { ok: true, ...importExportSheet1(rows, existing) };
  }
  if (module === 'ff_master_data') {
    const existing = new Set((currentData?.ffJobs || []).map((j) => j.jobNo).filter(Boolean));
    return { ok: true, ...importFfMasterData(rows, existing) };
  }
  if (module === 'ff_purchase_sales') {
    const existing = new Set(
      (currentData?.purchaseSales || []).map((l) => `${l.type}|${l.jobNo}|${l.billNo}|${l.chargeHead}|${l.netAmount}`)
    );
    return { ok: true, ...importPurchaseSales(rows, existing) };
  }
  if (module === 'ff_pricing_kpi') {
    const existing = new Set((currentData?.pricingKpis || []).map((p) => p.ref).filter(Boolean));
    return { ok: true, ...importPricingKpi(rows, existing) };
  }
  if (module === 'dsr_columns_import' || module === 'dsr_columns_export') {
    const cols = importDsrColumns(rows);
    return {
      ok: cols.length > 0,
      module,
      records: cols,
      duplicates: [],
      warnings: [],
      errors: cols.length ? [] : ['Could not parse DSR_COLUMNS rows.'],
      stats: { totalRowsScanned: rows.length, imported: cols.length, skippedDuplicates: 0, warnings: 0 },
    };
  }
  if (module === 'hr_admin' || module === 'transport_kpi') {
    return {
      ok: false,
      module,
      errors: [
        `Detected "${module}" schema. Please note the standard schema mapping for this module requires the full tracker headers — contact admin or use a supported worksheet.`,
      ],
    };
  }

  return {
    ok: false,
    module: 'unknown',
    errors: [
      `Could not match "${filename}" to a supported KPS worksheet schema (Import Sheet1, Export Sheet1, FF Master Data, Purchase & Sales, Pricing KPI, or DSR_COLUMNS).`,
    ],
  };
}
