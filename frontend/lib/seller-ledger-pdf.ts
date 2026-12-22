import type { SellerLedgerEntry, SellerLedgerReport } from '@/services/admin';

const MOVEMENT_LABELS: Record<SellerLedgerEntry['type'], string> = {
  OPENING_FUND: 'Fondo de caja asignado',
  FUND_RETURN: 'Devolución de fondo',
  CASH_SALE: 'Venta POS (Efectivo)',
  SINPE_COMMISSION: 'Comisión venta SINPE QR',
  COLLECTION: 'Cobro al vendedor',
  PAYOUT: 'Pago / giro de comisión',
  ORDER_REVERSAL: 'Reversión de pedido',
  ADJUSTMENT: 'Ajuste manual',
};

function formatPdfNumber(amount: number): string {
  return Math.abs(Math.round(amount))
    .toLocaleString('es-CR')
    .replace(/[\u00a0\u202f]/g, ' ');
}

function formatPdfCRC(amount: number): string {
  const num = formatPdfNumber(amount);
  return amount < 0 ? `-CRC ${num}` : `CRC ${num}`;
}

function formatPdfSignedCRC(amount: number): string {
  const num = formatPdfNumber(amount);
  if (amount < 0) return `-CRC ${num}`;
  if (amount > 0) return `+CRC ${num}`;
  return 'CRC 0';
}

function formatPdfDateTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export interface DownloadSellerLedgerPdfParams {
  ledger: SellerLedgerReport;
  campaignTitle?: string;
  fromDate?: string;
  toDate?: string;
}

export async function downloadSellerLedgerPdf({
  ledger,
  campaignTitle,
  fromDate,
  toDate,
}: DownloadSellerLedgerPdfParams): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Banda superior formal
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Premiático', margin, 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Estado de Cuenta de Vendedor (Kardex)', margin, 18);

  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text(`Emitido: ${formatPdfDateTime(new Date())}`, pageWidth - margin, 11, {
    align: 'right',
  });
  const periodLabel =
    fromDate || toDate
      ? `Período: ${fromDate || 'Inicio'} al ${toDate || 'Hoy'}`
      : 'Período: Histórico completo';
  doc.text(periodLabel, pageWidth - margin, 16.5, { align: 'right' });
  doc.text(`Campaña: ${campaignTitle || 'Todas las campañas'}`, pageWidth - margin, 21.5, {
    align: 'right',
  });

  // Caja de datos del vendedor
  let y = 32;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(ledger.seller.name, margin + 4, y + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(ledger.seller.email, margin + 4, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Comisión base: ${(ledger.seller.defaultCommissionBps / 100).toFixed(2)}%`,
    pageWidth - margin - 4,
    y + 6.5,
    { align: 'right' },
  );
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Movimientos en reporte: ${ledger.entries.length}`,
    pageWidth - margin - 4,
    y + 12,
    { align: 'right' },
  );

  // 4 tarjetas resumen
  y += 21;
  const gap = 3;
  const boxW = (contentWidth - gap * 3) / 4;
  const boxH = 21;

  const initialValue = ledger.isCampaignFiltered
    ? ledger.seller.globalCurrentBalance
    : ledger.openingBalance;
  const finalValue = ledger.isCampaignFiltered
    ? ledger.summary.netPeriodImpact
    : ledger.closingBalance;
  const finalStatus =
    finalValue < 0
      ? 'A favor del vendedor'
      : finalValue > 0
        ? 'Por recoger al vendedor'
        : 'Saldo al día';

  const boxes = [
    {
      title: ledger.isCampaignFiltered ? 'SALDO GLOBAL ACTUAL' : 'SALDO INICIAL',
      value: formatPdfSignedCRC(initialValue),
      sub: ledger.isCampaignFiltered ? 'Todas las campañas' : 'Antes del período',
      color: initialValue < 0 ? ([220, 38, 38] as const) : initialValue > 0 ? ([29, 78, 216] as const) : ([15, 23, 42] as const),
    },
    {
      title: 'VENTAS POS',
      value: formatPdfCRC(ledger.summary.totalCashSales + ledger.summary.totalSinpeSales),
      sub: `Efec: ${formatPdfNumber(ledger.summary.totalCashSales)} | SINPE: ${formatPdfNumber(ledger.summary.totalSinpeSales)}`,
      color: [15, 23, 42] as const,
    },
    {
      title: 'COMIS. / LIQUIDAC.',
      value: formatPdfCRC(ledger.summary.totalCommission),
      sub: `Cob: ${formatPdfNumber(ledger.summary.totalCollections)} | Pag: ${formatPdfNumber(ledger.summary.totalPayouts)}`,
      color: [4, 120, 87] as const,
    },
    {
      title: ledger.isCampaignFiltered ? 'IMPACTO NETO' : 'SALDO FINAL',
      value: formatPdfSignedCRC(finalValue),
      sub: finalStatus,
      color: finalValue < 0 ? ([220, 38, 38] as const) : finalValue > 0 ? ([29, 78, 216] as const) : ([15, 23, 42] as const),
    },
  ];

  boxes.forEach((box, idx) => {
    const bx = margin + idx * (boxW + gap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(bx, y, boxW, boxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(box.title, bx + 2.5, y + 5);

    doc.setFontSize(9.5);
    doc.setTextColor(box.color[0], box.color[1], box.color[2]);
    doc.text(box.value, bx + 2.5, y + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(box.sub, bx + 2.5, y + 17.5, { maxWidth: boxW - 5 });
  });

  // Tabla de movimientos
  y += boxH + 6;
  const tableRows = ledger.entries.map((e) => {
    const movLabel = MOVEMENT_LABELS[e.type] ?? e.type;
    const movDetail = e.notes ? `${movLabel}\n${e.notes}` : movLabel;
    const orderDetail = e.orderReference
      ? e.campaignTitle
        ? `${e.orderReference}\n${e.campaignTitle}`
        : e.orderReference
      : '—';
    const saleDetail =
      e.orderTotalAmount != null
        ? e.commissionAmount != null
          ? `${formatPdfCRC(e.orderTotalAmount)}\nCom: ${formatPdfCRC(e.commissionAmount)}`
          : formatPdfCRC(e.orderTotalAmount)
        : '—';

    return [
      formatPdfDateTime(e.createdAt),
      movDetail,
      orderDetail,
      saleDetail,
      formatPdfSignedCRC(e.amount),
      formatPdfSignedCRC(e.balanceAfter),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 22 },
    head: [['Fecha', 'Movimiento / Notas', 'Pedido / Campaña', 'Venta / Com.', 'Impacto', 'Saldo Acumulado']],
    body:
      tableRows.length > 0
        ? tableRows
        : [['—', 'Sin movimientos registrados en el período', '—', '—', 'CRC 0', 'CRC 0']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [51, 65, 85],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 33 },
      3: { cellWidth: 27, halign: 'right' },
      4: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (hookData) => {
      if (hookData.section !== 'body') return;
      if (hookData.column.index === 4 || hookData.column.index === 5) {
        const raw = String(hookData.cell.raw ?? '');
        if (raw.startsWith('-')) {
          hookData.cell.styles.textColor = [220, 38, 38];
        } else if (raw.startsWith('+')) {
          hookData.cell.styles.textColor = [29, 78, 216];
        }
      }
    },
  });

  // Firmas al final si hay espacio (o nueva página si no cabe)
  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;
  let sigY = finalY + 18;
  if (sigY + 16 > pageHeight - 16) {
    doc.addPage();
    sigY = 30;
  }

  doc.setDrawColor(148, 163, 184);
  doc.line(margin + 8, sigY, margin + 72, sigY);
  doc.line(pageWidth - margin - 72, sigY, pageWidth - margin - 8, sigY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Firma Administración', margin + 40, sigY + 5, { align: 'center' });
  doc.text(`Firma Vendedor (${ledger.seller.name})`, pageWidth - margin - 40, sigY + 5, {
    align: 'center',
  });

  // Numeración de páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Premiático · Documento generado automáticamente', margin, pageHeight - 8);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  const slugName = ledger.seller.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`estado-cuenta-${slugName}-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export interface DownloadSettlementCertificatePdfParams {
  campaignTitle: string;
  sellerName: string;
  sellerEmail?: string;
  status: 'SETTLED' | 'DEFAULTED' | 'REVERSED';
  settledAt: string;
  settledByName?: string | null;
  grossSales: number;
  cashSales: number;
  sinpeSales: number;
  commissionEarned: number;
  netCashToCollect: number;
  priorCollections: number;
  priorPayouts: number;
  settledAmount: number;
  unpaidAmount: number;
  heldFundAmount: number;
  fundReturnedAmount: number;
  notes?: string | null;
}

export async function downloadSettlementCertificatePdf(
  params: DownloadSettlementCertificatePdfParams,
): Promise<void> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const isDefaulted = params.status === 'DEFAULTED';
  const isReversed = params.status === 'REVERSED';

  // Cabecera
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('PREMIÁTICO', margin, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Acta Contable de Liquidación de Campaña', margin, 17.5);
  doc.setFontSize(8.5);
  doc.text(`Emitido: ${formatPdfDateTime(new Date())}`, pageWidth - margin, 11, {
    align: 'right',
  });

  const statusLabel = isDefaulted
    ? 'IMPAGO / BLOQUEADO'
    : isReversed
      ? 'REVERSADA'
      : 'LIQUIDADA';

  // Datos principales
  let y = 34;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 26, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(params.campaignTitle, margin + 4, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Vendedor: ${params.sellerName}${params.sellerEmail ? ` (${params.sellerEmail})` : ''}`,
    margin + 4,
    y + 13.5,
  );
  doc.text(
    `Fecha liquidación: ${formatPdfDateTime(params.settledAt)}${
      params.settledByName ? ` · Responsable: ${params.settledByName}` : ''
    }`,
    margin + 4,
    y + 19.5,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  if (isDefaulted) doc.setTextColor(185, 28, 28);
  else if (isReversed) doc.setTextColor(100, 116, 139);
  else doc.setTextColor(4, 120, 87);
  doc.text(statusLabel, pageWidth - margin - 4, y + 7, { align: 'right' });

  y += 32;

  const closureLabel = isDefaulted
    ? 'Deuda documentada (Impago)'
    : params.settledAmount > 0
      ? 'Cobro final al vendedor (COLLECTION)'
      : params.settledAmount < 0
        ? 'Pago / giro final al vendedor (PAYOUT)'
        : 'Cierre en ₡0 (sin movimiento final)';
  const closureValue = isDefaulted
    ? formatPdfCRC(params.unpaidAmount)
    : params.settledAmount !== 0
      ? formatPdfCRC(Math.abs(params.settledAmount))
      : formatPdfCRC(0);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Concepto contable', 'Monto']],
    body: [
      ['Ventas brutas confirmadas', formatPdfCRC(params.grossSales)],
      ['  • Ventas en efectivo', formatPdfCRC(params.cashSales)],
      ['  • Ventas SINPE Móvil', formatPdfCRC(params.sinpeSales)],
      ['Comisión total ganada por vendedor', formatPdfCRC(params.commissionEarned)],
      ['Efectivo neto a entregar a Premiático', formatPdfCRC(params.netCashToCollect)],
      ['Abonos / cobros previos en campaña', formatPdfCRC(params.priorCollections)],
      ['Pagos / giros previos en campaña', formatPdfCRC(params.priorPayouts)],
      [closureLabel, closureValue],
      ...(params.fundReturnedAmount > 0
        ? [['Devolución de fondo de caja', formatPdfCRC(params.fundReturnedAmount)]]
        : []),
      ...(params.heldFundAmount > 0
        ? [['Fondo de caja retenido', formatPdfCRC(params.heldFundAmount)]]
        : []),
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      0: { cellWidth: 'auto' },
      1: { cellWidth: 46, halign: 'right', fontStyle: 'bold' },
    },
  });

  const afterTableY =
    ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 60) +
    6;

  if (params.notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text('Observaciones:', margin, afterTableY);
    doc.setFont('helvetica', 'normal');
    doc.text(doc.splitTextToSize(params.notes, pageWidth - margin * 2), margin, afterTableY + 4.5);
  }

  const sigY = Math.min(pageHeight - 28, afterTableY + (params.notes ? 22 : 12));
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, sigY, margin + 78, sigY);
  doc.line(pageWidth - margin - 78, sigY, pageWidth - margin, sigY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Firma Administración', margin + 39, sigY + 5, { align: 'center' });
  doc.text(`Firma Vendedor (${params.sellerName})`, pageWidth - margin - 39, sigY + 5, {
    align: 'center',
  });

  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Premiático · Documento contable generado automáticamente', margin, pageHeight - 8);

  const slugName = params.sellerName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const slugCamp = params.campaignTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`liquidacion-${slugCamp}-${slugName}.pdf`);
}
