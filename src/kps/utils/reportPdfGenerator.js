import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function pdfSafeText(val) {
  if (val === null || val === undefined || val === '') return '-';
  return String(val)
    .replace(/₹/g, 'Rs. ')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/→/g, '->')
    .replace(/–|—/g, '-');
}

function hexToRgb(hex) {
  const clean = String(hex || '#2563EB').replace('#', '');
  if (clean.length !== 6) return [37, 99, 235];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function generateReportPdf({
  title,
  categoryLabel = 'Analytical Report',
  filename,
  reportingPeriod = 'All Periods',
  filtersSummary = 'None',
  kpiCards = [],
  chartTitle = '',
  chartBars = [],
  tableHeaders = [],
  tableRows = [],
  orientation = 'landscape',
}) {
  if (!Array.isArray(tableRows) || tableRows.length === 0) {
    return {
      ok: false,
      error: 'No data available for the selected report and active filters. Adjust filters before downloading PDF.',
    };
  }

  const doc = new jsPDF({
    orientation: orientation === 'portrait' ? 'portrait' : 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentW = pageW - margin * 2;
  const generatedAt = new Date().toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Top Header Banner
  doc.setFillColor(11, 27, 59); // #0B1B3B
  doc.rect(0, 0, pageW, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pdfSafeText(`KPS OIS - ${title}`), margin, 10.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(pdfSafeText(`KPS Logistics Operations & Intelligence System | ${categoryLabel}`), margin, 16.5);
  doc.text(pdfSafeText(`Generated: ${generatedAt}`), pageW - margin, 10.5, { align: 'right' });
  doc.text(pdfSafeText(`Period: ${reportingPeriod}`), pageW - margin, 16.5, { align: 'right' });

  // Applied Filters Strip
  let y = 29;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, 8.5, 1.5, 1.5, 'FD');
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Applied Filters:', margin + 2.5, y + 5.5);
  doc.setFont('helvetica', 'normal');
  const filterText = doc.splitTextToSize(pdfSafeText(filtersSummary || 'None'), contentW - 28)[0] || 'None';
  doc.text(filterText, margin + 25, y + 5.5);
  y += 12;

  // Structured KPI Summary Cards
  if (kpiCards.length > 0) {
    const cols = Math.min(4, kpiCards.length);
    const gap = 3;
    const cardW = (contentW - gap * (cols - 1)) / cols;
    const cardH = 16.5;

    kpiCards.slice(0, 8).forEach((card, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = margin + col * (cardW + gap);
      const cy = y + row * (cardH + gap);

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(cx, cy, cardW, cardH, 1.5, 1.5, 'FD');

      const [r, g, b] = hexToRgb(card.color || '#2563EB');
      doc.setFillColor(r, g, b);
      doc.rect(cx, cy, cardW, 1.4, 'F');

      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(pdfSafeText(card.label).slice(0, 32), cx + 2.5, cy + 5.5);

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(pdfSafeText(card.value).slice(0, 24), cx + 2.5, cy + 11.2);

      if (card.sub) {
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.text(pdfSafeText(card.sub).slice(0, 36), cx + 2.5, cy + 14.8);
      }
    });

    const totalRows = Math.ceil(Math.min(8, kpiCards.length) / cols);
    y += totalRows * (cardH + gap) + 2;
  }

  // Embedded Vector Bar Chart Summary
  if (chartBars.length > 0) {
    const visibleBars = chartBars.slice(0, 6);
    const boxH = 10 + visibleBars.length * 6.5;
    if (y + boxH > pageH - 25) {
      doc.addPage();
      y = 16;
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentW, boxH, 1.5, 1.5, 'FD');

    doc.setTextColor(11, 27, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(pdfSafeText(chartTitle || 'Graphical Summary'), margin + 3, y + 5.5);

    const maxVal = Math.max(...visibleBars.map((b) => Math.max(0, Number(b.value) || 0)), 1);
    const labelW = 55;
    const valW = 36;
    const trackW = contentW - labelW - valW - 10;

    visibleBars.forEach((bar, i) => {
      const by = y + 9 + i * 6.2;
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(pdfSafeText(bar.label).slice(0, 30), margin + 3, by + 3.2);

      doc.setFillColor(226, 232, 240);
      doc.roundedRect(margin + labelW, by + 0.5, trackW, 3.2, 0.8, 0.8, 'F');

      const fillW = Math.max(1.5, (Math.max(0, Number(bar.value) || 0) / maxVal) * trackW);
      const [r, g, b] = hexToRgb(bar.color || '#2563EB');
      doc.setFillColor(r, g, b);
      doc.roundedRect(margin + labelW, by + 0.5, fillW, 3.2, 0.8, 0.8, 'F');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.text(pdfSafeText(bar.displayValue ?? bar.value), pageW - margin - 3, by + 3.2, { align: 'right' });
    });

    y += boxH + 4;
  }

  // Multi-page AutoTable with repeating headers
  const cleanHeaders = tableHeaders.map((h) => pdfSafeText(h));
  const cleanBody = tableRows.map((row) => row.map((cell) => pdfSafeText(cell)));

  autoTable(doc, {
    startY: y,
    head: [cleanHeaders],
    body: cleanBody,
    theme: 'grid',
    margin: { left: margin, right: margin, bottom: 14 },
    styles: {
      fontSize: cleanHeaders.length > 10 ? 6.6 : 7.4,
      cellPadding: 2,
      overflow: 'linebreak',
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [11, 27, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: cleanHeaders.length > 10 ? 6.8 : 7.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    showHead: 'everyPage',
    didDrawPage: (hookData) => {
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(
        pdfSafeText(`KPS OIS | ${title} | Confidential`),
        margin,
        pageH - 6
      );
      doc.text(
        `Page ${hookData.pageNumber} of ${pageCount}`,
        pageW - margin,
        pageH - 6,
        { align: 'right' }
      );
    },
  });

  const safeName = filename || `${title.replace(/[^a-zA-Z0-9]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(safeName);
  return { ok: true, filename: safeName };
}
