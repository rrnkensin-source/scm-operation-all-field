import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  computeInventoryStockSummaries,
  EiSortHelpers,
  formatDailyTimeRange,
  formatDisplayDate,
  formatIndonesianDate,
  formatRupiah,
  parseUnitStatusState,
  REGION_OPTIONS,
  resolveAfterPhotos,
  resolveBeforePhotos,
  resolveDailyReportPhotos,
  sanitizePersonNameOnly,
  sortInventoryCatalog,
  sortInventoryItems,
  sortInventoryTransactions,
  sortUnitStatuses,
  UnitStatusState,
  type BriefingNotice,
  type DailyWorkReport,
  type InventoryCatalogItem,
  type InventoryField,
  type InventoryItem,
  type InventoryTransaction,
  type ScmJob,
  type UnitStatusRecord,
  type WorkOrder,
} from '../models/eiModels';
import type { ExcelImportStockRow, ExcelImportTransactionRow } from '../services/inventoryService';
import type { ExcelImportUnitStatusRow } from '../services/unitStatusService';

function formatReportTimestamp(now: Date = new Date()): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const d = now.getDate();
  const m = months[now.getMonth()];
  const y = now.getFullYear();
  const h = now.getHours();
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y} ${h}:${min}`;
}

function buildReportTitle(now: Date = new Date()): string {
  return `SCM dan EII Report ${formatReportTimestamp(now)}`;
}

function buildExportFileName(extension: 'xlsx' | 'pdf', now: Date = new Date()): string {
  const safe = formatReportTimestamp(now).replace(/:/g, '.');
  return `SCM dan EII Report ${safe}.${extension}`;
}

export function exportReportsToExcel(params: {
  workOrders: WorkOrder[];
  scmJobs: ScmJob[];
  dailyWorkReports: DailyWorkReport[];
  briefings: BriefingNotice[];
  filterLabel?: string;
  now?: Date;
}): string {
  const now = params.now || new Date();
  const cleanFilter = (params.filterLabel || '').trim();
  const reportTitle = cleanFilter
    ? `${buildReportTitle(now)} (${cleanFilter})`
    : buildReportTitle(now);
  const fileName = buildExportFileName('xlsx', now);

  const sortedWorkOrders = EiSortHelpers.sortWorkOrders(params.workOrders);
  const sortedScmJobs = EiSortHelpers.sortScmJobs(params.scmJobs);
  const sortedDailyReports = EiSortHelpers.sortDailyWorkReports(params.dailyWorkReports);
  const sortedBriefings = [...params.briefings].sort((a, b) => a.sortOrder - b.sortOrder);

  const wb = XLSX.utils.book_new();

  // Sheet 1: EII Work
  const woRows: (string | number)[][] = [
    [reportTitle],
    ['ID', 'Kategori', 'Tag / Pekerjaan', 'PIC', 'Status', 'Tanggal', 'Foto Sebelum', 'Foto Sesudah', 'Keterangan'],
    ...sortedWorkOrders.map((wo) => {
      const beforeCount = resolveBeforePhotos(wo).length;
      const afterCount = resolveAfterPhotos(wo).length;
      return [
        wo.woCode,
        wo.category,
        wo.equipmentTag,
        sanitizePersonNameOnly(wo.technician),
        wo.status,
        wo.reportDate,
        beforeCount > 0 ? `Ada (${beforeCount}/4)` : '-',
        afterCount > 0 ? `Ada (${afterCount}/4)` : '-',
        wo.description,
      ];
    }),
  ];
  const wsWo = XLSX.utils.aoa_to_sheet(woRows);
  wsWo['!cols'] = [
    { wch: 12 }, { wch: 24 }, { wch: 28 }, { wch: 22 }, { wch: 15 },
    { wch: 16 }, { wch: 15 }, { wch: 15 }, { wch: 48 },
  ];
  XLSX.utils.book_append_sheet(wb, wsWo, 'EII Work');

  // Sheet 2: SCM & Logistik
  const scmRows: (string | number)[][] = [
    [reportTitle],
    ['ID', 'Kategori', 'Judul Job / Barang', 'No. Referensi', 'PIC', 'Vendor / Tujuan', 'Status', 'Tanggal', 'Foto Sebelum', 'Foto Sesudah', 'Rincian'],
    ...sortedScmJobs.map((scm) => {
      const beforeCount = resolveBeforePhotos(scm).length;
      const afterCount = resolveAfterPhotos(scm).length;
      return [
        scm.jobCode,
        scm.category,
        scm.title,
        scm.referenceNumber.trim() || '-',
        sanitizePersonNameOnly(scm.picName),
        scm.destinationOrVendor.trim() || '-',
        scm.status,
        scm.jobDate,
        beforeCount > 0 ? `Ada (${beforeCount}/4)` : '-',
        afterCount > 0 ? `Ada (${afterCount}/4)` : '-',
        scm.description,
      ];
    }),
  ];
  const wsScm = XLSX.utils.aoa_to_sheet(scmRows);
  wsScm['!cols'] = [
    { wch: 12 }, { wch: 22 }, { wch: 30 }, { wch: 18 }, { wch: 20 },
    { wch: 24 }, { wch: 14 }, { wch: 16 }, { wch: 15 }, { wch: 15 }, { wch: 44 },
  ];
  XLSX.utils.book_append_sheet(wb, wsScm, 'SCM & Logistik');

  // Sheet 3: Daily Work Report
  const dailyRows: (string | number)[][] = [
    [reportTitle],
    ['Tanggal', 'Jam Mulai', 'Jam Selesai', 'ID', 'Teknisi', 'Kategori', 'Equipment', 'Lokasi', 'Aktivitas', 'Hasil Pekerjaan', 'Status', 'Kendala', 'Spare Part / Mutasi', 'Foto'],
    ...sortedDailyReports.map((rep) => {
      const photoCount = resolveDailyReportPhotos(rep).length;
      const partInfo =
        rep.inventoryMovementType && rep.inventoryMovementType !== 'NONE' && rep.inventoryItemNumber
          ? `${rep.inventoryMovementType}: ${rep.inventoryItemNumber} - ${rep.inventoryItemName} (${rep.inventoryQty}) ${rep.inventoryDestination ? `-> ${rep.inventoryDestination}` : ''}`
          : '-';
      return [
        rep.workDate,
        rep.startTime,
        rep.endTime,
        rep.reportCode,
        sanitizePersonNameOnly(rep.technicianName),
        rep.category,
        rep.equipmentName,
        rep.workLocation,
        rep.activityDescription,
        rep.workResult.trim() || '-',
        rep.status,
        rep.issuesFound.trim() || '-',
        partInfo,
        photoCount > 0 ? `Ada (${photoCount}/4)` : '-',
      ];
    }),
  ];
  const wsDaily = XLSX.utils.aoa_to_sheet(dailyRows);
  wsDaily['!cols'] = [
    { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 20 },
    { wch: 24 }, { wch: 24 }, { wch: 20 }, { wch: 36 }, { wch: 36 },
    { wch: 12 }, { wch: 24 }, { wch: 36 }, { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDaily, 'Daily Work Report');

  // Sheet 4: Info & Briefing
  const briefingRows: (string | number)[][] = [
    [reportTitle],
    ['No', 'Badge', 'Waktu / Shift', 'Judul Briefing', 'Isi / Arahan', 'Prioritas Safety'],
    ...sortedBriefings.map((notice, idx) => [
      idx + 1,
      notice.badge,
      notice.timeTag,
      notice.title,
      notice.summary,
      notice.isSafetyAlert ? 'Safety Alert' : 'Umum',
    ]),
  ];
  const wsBriefing = XLSX.utils.aoa_to_sheet(briefingRows);
  wsBriefing['!cols'] = [
    { wch: 8 }, { wch: 22 }, { wch: 18 }, { wch: 32 }, { wch: 54 }, { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBriefing, 'Info & Briefing');

  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function exportReportsToPdf(params: {
  workOrders: WorkOrder[];
  scmJobs: ScmJob[];
  dailyWorkReports: DailyWorkReport[];
  briefings: BriefingNotice[];
  filterLabel?: string;
  now?: Date;
}): string {
  const now = params.now || new Date();
  const cleanFilter = (params.filterLabel || '').trim();
  const reportTitle = buildReportTitle(now);
  const fileName = buildExportFileName('pdf', now);

  const sortedWorkOrders = EiSortHelpers.sortWorkOrders(params.workOrders);
  const sortedScmJobs = EiSortHelpers.sortScmJobs(params.scmJobs);
  const sortedDailyReports = EiSortHelpers.sortDailyWorkReports(params.dailyWorkReports);
  const sortedBriefings = [...params.briefings].sort((a, b) => a.sortOrder - b.sortOrder);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 32;

  // Header Banner
  doc.setFillColor(21, 84, 181);
  doc.roundedRect(margin, 24, pageWidth - margin * 2, cleanFilter ? 66 : 54, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(reportTitle, margin + 14, 44);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `LAPORAN HARIAN SCM DAN EII TEAM  •  EII: ${sortedWorkOrders.length} | SCM: ${sortedScmJobs.length} | Harian: ${sortedDailyReports.length} | Briefing: ${sortedBriefings.length}`,
    margin + 14,
    62
  );
  if (cleanFilter) {
    doc.setFontSize(7.5);
    doc.text(`Filter: ${cleanFilter.slice(0, 115)}`, margin + 14, 78);
  }

  let currentY = cleanFilter ? 106 : 96;

  // Section 1: EII Work
  doc.setTextColor(22, 39, 66);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('1. REKAP AKTIVITAS ELECTRIKAL & INSTRUMENTASI', margin, currentY);

  autoTable(doc, {
    startY: currentY + 6,
    margin: { left: margin, right: margin },
    head: [['ID', 'Kategori', 'Tag / Alat', 'PIC', 'Status', 'Foto', 'Keterangan']],
    body:
      sortedWorkOrders.length === 0
        ? [['-', '-', 'Belum ada data pekerjaan EII', '-', '-', '-', '-']]
        : sortedWorkOrders.map((wo) => {
            const b = resolveBeforePhotos(wo).length;
            const a = resolveAfterPhotos(wo).length;
            const photoSummary = `Sblm: ${b > 0 ? `Ada (${b})` : '-'}\nSsdh: ${a > 0 ? `Ada (${a})` : '-'}`;
            return [
              wo.woCode,
              wo.category,
              wo.equipmentTag,
              sanitizePersonNameOnly(wo.technician),
              wo.status,
              photoSummary,
              wo.description,
            ];
          }),
    headStyles: { fillColor: [21, 84, 181], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
    alternateRowStyles: { fillColor: [241, 246, 253] },
    styles: { cellPadding: 4, overflow: 'linebreak' },
  });

  currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;

  // Section 2: SCM Jobs
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('2. REKAP AKTIVITAS SCM & LOGISTIK', margin, currentY);

  autoTable(doc, {
    startY: currentY + 6,
    margin: { left: margin, right: margin },
    head: [['ID', 'Kategori', 'Judul & Ref', 'PIC', 'Status', 'Foto', 'Rincian & Tujuan']],
    body:
      sortedScmJobs.length === 0
        ? [['-', '-', 'Belum ada aktivitas SCM', '-', '-', '-', '-']]
        : sortedScmJobs.map((scm) => {
            const b = resolveBeforePhotos(scm).length;
            const a = resolveAfterPhotos(scm).length;
            const photoSummary = `Sblm: ${b > 0 ? `Ada (${b})` : '-'}\nSsdh: ${a > 0 ? `Ada (${a})` : '-'}`;
            const titleRef = scm.referenceNumber.trim() ? `${scm.title}\nRef: ${scm.referenceNumber}` : scm.title;
            const detailDest = scm.destinationOrVendor.trim()
              ? `[${scm.destinationOrVendor}] ${scm.description}`
              : scm.description;
            return [
              scm.jobCode,
              scm.category,
              titleRef,
              sanitizePersonNameOnly(scm.picName),
              scm.status,
              photoSummary,
              detailDest,
            ];
          }),
    headStyles: { fillColor: [14, 159, 139], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
    alternateRowStyles: { fillColor: [230, 250, 246] },
    styles: { cellPadding: 4, overflow: 'linebreak' },
  });

  currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;

  // Section 3: Daily Work Report
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('3. REKAP DAILY WORK REPORT (HASIL HARIAN)', margin, currentY);

  autoTable(doc, {
    startY: currentY + 6,
    margin: { left: margin, right: margin },
    head: [['Waktu & Tgl', 'Teknisi', 'Kategori & Alat', 'Aktivitas & Hasil Pekerjaan', 'Kendala & Foto', 'Status']],
    body:
      sortedDailyReports.length === 0
        ? [['-', '-', 'Belum ada laporan harian', '-', '-', '-']]
        : sortedDailyReports.map((rep) => {
            const p = resolveDailyReportPhotos(rep).length;
            const photoLabel = p > 0 ? `Foto: ${p}/4` : 'Foto: -';
            const kendala =
              rep.issuesFound.trim() && rep.issuesFound.trim() !== '-'
                ? `${rep.issuesFound}\n${photoLabel}`
                : `-\n${photoLabel}`;
            const hasil = rep.workResult.trim() || '-';
            return [
              `${formatDailyTimeRange(rep)}\n${rep.workDate}`,
              sanitizePersonNameOnly(rep.technicianName),
              `${rep.category}\n${rep.equipmentName}\n(${rep.workLocation})`,
              `${rep.activityDescription}\nHasil: ${hasil}`,
              kendala,
              rep.status,
            ];
          }),
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
    alternateRowStyles: { fillColor: [236, 253, 245] },
    styles: { cellPadding: 4, overflow: 'linebreak' },
  });

  currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;

  // Section 4: Info & Briefing
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('4. REKAP INFO & BRIEFING TEAM', margin, currentY);

  autoTable(doc, {
    startY: currentY + 6,
    margin: { left: margin, right: margin },
    head: [['No', 'Kategori / Badge', 'Waktu', 'Judul Briefing', 'Isi & Arahan Team']],
    body:
      sortedBriefings.length === 0
        ? [['-', '-', '-', 'Belum ada info & briefing team', '-']]
        : sortedBriefings.map((notice, idx) => [
            String(idx + 1),
            notice.isSafetyAlert ? `${notice.badge}\n[SAFETY]` : notice.badge,
            notice.timeTag,
            notice.title,
            notice.summary,
          ]),
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
    alternateRowStyles: { fillColor: [238, 242, 255] },
    styles: { cellPadding: 4, overflow: 'linebreak' },
  });

  currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 28;
  if (currentY > doc.internal.pageSize.getHeight() - 70) {
    doc.addPage();
    currentY = 48;
  }
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(82, 102, 132);
  doc.text('Mengetahui / Disetujui Oleh,', pageWidth - margin - 160, currentY);

  doc.save(fileName);
  return fileName;
}

/* ==================== INVENTORY EXPORTS (EXCEL & PDF) ==================== */

function groupByFieldName<T extends { fieldName: string }>(rows: T[]): Array<[string, T[]]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = (row.fieldName || 'Umum').trim() || 'Umum';
    const existing = map.get(key);
    if (existing) {
      existing.push(row);
    } else {
      map.set(key, [row]);
    }
  }
  return Array.from(map.entries()).sort((a, b) =>
    a[0].localeCompare(b[0], 'id', { numeric: true, sensitivity: 'base' })
  );
}

export type InventoryExportScopeTab =
  | 'STOCK'
  | 'IN'
  | 'OUT'
  | 'SISA_STOCK'
  | 'CATALOG'
  | 'ALL';

const INV_TAB_LABEL: Record<InventoryExportScopeTab, string> = {
  ALL: 'Lengkap',
  STOCK: 'Stock',
  IN: 'In (Masuk)',
  OUT: 'Out (Keluar)',
  SISA_STOCK: 'Sisa Stock',
  CATALOG: 'Katalog Master',
};

export function exportInventoryToExcel(params: {
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  fieldScopeLabel?: string;
  activeTab?: InventoryExportScopeTab;
  catalogItems?: InventoryCatalogItem[];
  now?: Date;
}): string {
  const now = params.now || new Date();
  const activeTab: InventoryExportScopeTab = params.activeTab || 'ALL';
  const cleanScope = (params.fieldScopeLabel || '').trim();
  const isFilteredScope = Boolean(cleanScope && cleanScope.toLowerCase() !== 'semua field');
  const safeScopeFile = cleanScope.replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
  const tabLabel = INV_TAB_LABEL[activeTab];
  const titleScope = isFilteredScope ? cleanScope : 'Semua Field';
  const title =
    activeTab === 'ALL'
      ? `Export Inventory (${titleScope}) - ${formatReportTimestamp(now)}`
      : `Export Inventory ${tabLabel} (${titleScope}) - ${formatReportTimestamp(now)}`;
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const filePrefix =
    activeTab === 'ALL' ? 'Export Inventory' : `Export Inventory ${tabLabel.replace(/[()]/g, '').trim()}`;
  const fileName = isFilteredScope
    ? `${filePrefix} - ${safeScopeFile} ${safeStamp}.xlsx`
    : `${filePrefix} ${safeStamp}.xlsx`;
  const grandScopeCol = isFilteredScope ? cleanScope.toUpperCase() : 'SEMUA FIELD';
  const grandSuffix = isFilteredScope ? cleanScope.toUpperCase() : 'KESELURUHAN';

  const sortedItems = sortInventoryItems(params.items);
  const sortedTxs = sortInventoryTransactions(params.transactions);
  const summaries = computeInventoryStockSummaries(sortedItems, sortedTxs);
  const inTxs = sortedTxs.filter((t) => t.txType === 'IN');
  const outTxs = sortedTxs.filter((t) => t.txType === 'OUT');

  const wb = XLSX.utils.book_new();
  const shouldInclude = (tab: Exclude<InventoryExportScopeTab, 'ALL'>) =>
    activeTab === 'ALL' ? tab !== 'CATALOG' : activeTab === tab;

  // Sheet: Sisa Stock (Stock + In - Out = Sisa Stock) grouped by Field
  if (shouldInclude('SISA_STOCK')) {
    const sisaRows: (string | number)[][] = [
      [title],
      ['Rumus: Stock + In - Out = Sisa Stock (Urut per Field -> Nomor Barang -> Nama Barang)'],
      ['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah (Sisa Stock)', 'Harga Satuan', 'Total Harga', 'Stock', 'In (+)', 'Out (-)'],
    ];
    let grandTotalSisa = 0;
    for (const [fieldName, group] of groupByFieldName(summaries)) {
      let fieldSubtotal = 0;
      for (const s of group) {
        const unit = s.item.unit || 'ea';
        fieldSubtotal += s.sisaTotalValue;
        sisaRows.push([
          s.fieldName,
          s.itemNumber,
          s.itemName,
          `${s.sisaStock} ${unit}`,
          s.unitPrice,
          s.sisaTotalValue,
          s.stockAwal,
          s.totalIn,
          s.totalOut,
        ]);
      }
      grandTotalSisa += fieldSubtotal;
      sisaRows.push([fieldName, '', `TOTAL FIELD ${fieldName.toUpperCase()}`, '', '', fieldSubtotal, '', '', '']);
    }
    sisaRows.push([grandScopeCol, '', `TOTAL HARGA ${grandSuffix} (SISA STOCK)`, '', '', grandTotalSisa, '', '', '']);
    const wsSisa = XLSX.utils.aoa_to_sheet(sisaRows);
    wsSisa['!cols'] = [
      { wch: 20 }, { wch: 18 }, { wch: 32 }, { wch: 18 },
      { wch: 18 }, { wch: 20 }, { wch: 10 }, { wch: 10 }, { wch: 10 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSisa, 'Sisa Stock');
  }

  // Sheet: Stock Awal grouped by Field
  if (shouldInclude('STOCK')) {
    const stockRows: (string | number)[][] = [
      [title],
      ['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Harga Satuan', 'Total Harga', 'Kode QR'],
    ];
    let grandTotalStock = 0;
    for (const [fieldName, group] of groupByFieldName(sortedItems)) {
      let fieldSubtotal = 0;
      for (const it of group) {
        const rowTotal = it.totalPrice || it.initialStock * it.unitPrice;
        fieldSubtotal += rowTotal;
        stockRows.push([
          it.fieldName,
          it.itemNumber,
          it.itemName,
          `${it.initialStock} ${it.unit || 'ea'}`,
          it.unitPrice,
          rowTotal,
          it.qrCode || it.itemNumber,
        ]);
      }
      grandTotalStock += fieldSubtotal;
      stockRows.push([fieldName, '', `TOTAL FIELD ${fieldName.toUpperCase()}`, '', '', fieldSubtotal, '']);
    }
    stockRows.push([grandScopeCol, '', `TOTAL HARGA ${grandSuffix} (STOCK)`, '', '', grandTotalStock, '']);
    const wsStock = XLSX.utils.aoa_to_sheet(stockRows);
    wsStock['!cols'] = [
      { wch: 20 }, { wch: 18 }, { wch: 32 }, { wch: 14 },
      { wch: 18 }, { wch: 20 }, { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, wsStock, 'Stock');
  }

  // Sheet: Barang Masuk (In) grouped by Field — WITHOUT Satuan, Harga Satuan, Total Harga
  if (shouldInclude('IN')) {
    const inRows: (string | number)[][] = [
      [title],
      ['Catatan: Kolom Satuan, Harga Satuan, dan Total Harga tidak disertakan agar file tetap terbaca baik.'],
      ['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Sumber Barang Masuk', 'Tanggal', 'PIC', 'Ref Laporan', 'Catatan'],
    ];
    for (const [fieldName, group] of groupByFieldName(inTxs)) {
      let totalQty = 0;
      for (const tx of group) {
        totalQty += tx.quantity;
        inRows.push([
          tx.fieldName,
          tx.itemNumber,
          tx.itemName,
          tx.quantity,
          tx.destination || '-',
          formatDisplayDate(tx.txDate),
          tx.picName,
          tx.dailyReportCode || '-',
          tx.notes || '',
        ]);
      }
      inRows.push([fieldName, '', `TOTAL QTY FIELD ${fieldName.toUpperCase()}`, totalQty, '', '', '', '', '']);
    }
    const wsIn = XLSX.utils.aoa_to_sheet(inRows);
    wsIn['!cols'] = [
      { wch: 20 }, { wch: 18 }, { wch: 32 }, { wch: 12 },
      { wch: 24 }, { wch: 15 }, { wch: 18 }, { wch: 14 }, { wch: 26 },
    ];
    XLSX.utils.book_append_sheet(wb, wsIn, 'In (Masuk)');
  }

  // Sheet: Barang Keluar (Out) grouped by Field — WITHOUT Satuan, Harga Satuan, Total Harga
  if (shouldInclude('OUT')) {
    const outRows: (string | number)[][] = [
      [title],
      ['Catatan: Kolom Satuan, Harga Satuan, dan Total Harga tidak disertakan agar file tetap terbaca baik.'],
      ['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Tujuan Pemakaian (MP)', 'Tanggal', 'PIC', 'Ref Laporan', 'Catatan'],
    ];
    for (const [fieldName, group] of groupByFieldName(outTxs)) {
      let totalQty = 0;
      for (const tx of group) {
        totalQty += tx.quantity;
        outRows.push([
          tx.fieldName,
          tx.itemNumber,
          tx.itemName,
          tx.quantity,
          tx.destination || '-',
          formatDisplayDate(tx.txDate),
          tx.picName,
          tx.dailyReportCode || '-',
          tx.notes || '',
        ]);
      }
      outRows.push([fieldName, '', `TOTAL QTY FIELD ${fieldName.toUpperCase()}`, totalQty, '', '', '', '', '']);
    }
    const wsOut = XLSX.utils.aoa_to_sheet(outRows);
    wsOut['!cols'] = [
      { wch: 20 }, { wch: 18 }, { wch: 32 }, { wch: 12 },
      { wch: 26 }, { wch: 15 }, { wch: 18 }, { wch: 14 }, { wch: 26 },
    ];
    XLSX.utils.book_append_sheet(wb, wsOut, 'Out (Keluar)');
  }

  // Sheet: Katalog Master
  if (shouldInclude('CATALOG')) {
    const sortedCat = sortInventoryCatalog(params.catalogItems || []);
    const catRows: (string | number)[][] = [
      [title],
      ['Nomor Barang', 'Nama Barang', 'Satuan', 'Harga Satuan', 'Kode QR'],
      ...sortedCat.map((c) => [
        c.itemNumber,
        c.itemName,
        c.unit || 'ea',
        c.unitPrice,
        c.qrCode || c.itemNumber,
      ]),
    ];
    const wsCat = XLSX.utils.aoa_to_sheet(catRows);
    wsCat['!cols'] = [{ wch: 18 }, { wch: 34 }, { wch: 12 }, { wch: 18 }, { wch: 22 }];
    XLSX.utils.book_append_sheet(wb, wsCat, 'Katalog Master');
  }

  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function exportInventoryToPdf(params: {
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  fieldScopeLabel?: string;
  activeTab?: InventoryExportScopeTab;
  catalogItems?: InventoryCatalogItem[];
  now?: Date;
}): string {
  const now = params.now || new Date();
  const activeTab: InventoryExportScopeTab = params.activeTab || 'ALL';
  const cleanScope = (params.fieldScopeLabel || '').trim();
  const isFilteredScope = Boolean(cleanScope && cleanScope.toLowerCase() !== 'semua field');
  const safeScopeFile = cleanScope.replace(/[\\/:*?"<>|]/g, '-').slice(0, 60);
  const tabLabel = INV_TAB_LABEL[activeTab];
  const scopeText = isFilteredScope ? cleanScope.toUpperCase() : 'SEMUA FIELD';
  const title =
    activeTab === 'ALL'
      ? `EXPORT INVENTORY — ${scopeText}`
      : `EXPORT INVENTORY ${tabLabel.toUpperCase()} — ${scopeText}`;
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const filePrefix =
    activeTab === 'ALL' ? 'Export Inventory' : `Export Inventory ${tabLabel.replace(/[()]/g, '').trim()}`;
  const fileName = isFilteredScope
    ? `${filePrefix} - ${safeScopeFile} ${safeStamp}.pdf`
    : `${filePrefix} ${safeStamp}.pdf`;
  const grandScopeCol = isFilteredScope ? cleanScope.toUpperCase() : 'SEMUA FIELD';
  const grandSuffix = isFilteredScope ? cleanScope.toUpperCase() : 'KESELURUHAN';

  const sortedItems = sortInventoryItems(params.items);
  const sortedTxs = sortInventoryTransactions(params.transactions);
  const summaries = computeInventoryStockSummaries(sortedItems, sortedTxs);
  const inTxs = sortedTxs.filter((t) => t.txType === 'IN');
  const outTxs = sortedTxs.filter((t) => t.txType === 'OUT');
  const sortedCat = sortInventoryCatalog(params.catalogItems || []);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 28;

  doc.setFillColor(21, 84, 181);
  doc.roundedRect(margin, 20, pageWidth - margin * 2, 50, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, margin + 14, 41);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Rumus: Stock + In - Out = Sisa Stock  •  Tanggal Cetak: ${formatReportTimestamp(now)}  •  Tab: ${tabLabel}`,
    margin + 14,
    58
  );

  let currentY = 88;
  const shouldInclude = (tab: Exclude<InventoryExportScopeTab, 'ALL'>) =>
    activeTab === 'ALL' ? tab !== 'CATALOG' : activeTab === tab;

  // Section 1: Stock Awal per Field
  if (shouldInclude('STOCK')) {
    doc.setTextColor(22, 39, 66);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('DATA STOCK AWAL INVENTORY (PER FIELD)', margin, currentY);

    const stockBody: (string | number)[][] = [];
    let grandTotalStock = 0;
    for (const [fieldName, group] of groupByFieldName(sortedItems)) {
      let fieldSubtotal = 0;
      for (const it of group) {
        const rowTotal = it.totalPrice || it.initialStock * it.unitPrice;
        fieldSubtotal += rowTotal;
        stockBody.push([
          it.fieldName,
          it.itemNumber,
          it.itemName,
          `${it.initialStock} ${it.unit || 'ea'}`,
          formatRupiah(it.unitPrice),
          formatRupiah(rowTotal),
        ]);
      }
      grandTotalStock += fieldSubtotal;
      stockBody.push([fieldName, '', `TOTAL FIELD ${fieldName.toUpperCase()}`, '', '', formatRupiah(fieldSubtotal)]);
    }
    if (stockBody.length > 0) {
      stockBody.push([grandScopeCol, '', `TOTAL HARGA ${grandSuffix} (STOCK)`, '', '', formatRupiah(grandTotalStock)]);
    }

    autoTable(doc, {
      startY: currentY + 6,
      margin: { left: margin, right: margin },
      head: [['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Harga Satuan', 'Total Harga']],
      body:
        stockBody.length === 0
          ? [['-', '-', 'Belum ada data stock', '0', 'Rp 0', 'Rp 0']]
          : stockBody,
      headStyles: { fillColor: [21, 84, 181], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
      alternateRowStyles: { fillColor: [241, 246, 253] },
      styles: { cellPadding: 4, overflow: 'linebreak' },
    });

    currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;
  }

  // Section 2: Barang Masuk (IN) — WITHOUT Satuan, Harga Satuan, Total Harga
  if (shouldInclude('IN')) {
    doc.setTextColor(22, 39, 66);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('RIWAYAT BARANG MASUK (IN)', margin, currentY);

    const inBody: (string | number)[][] = [];
    for (const [fieldName, group] of groupByFieldName(inTxs)) {
      let totalQty = 0;
      for (const tx of group) {
        totalQty += tx.quantity;
        inBody.push([
          tx.fieldName,
          tx.itemNumber,
          tx.itemName,
          `+${tx.quantity}`,
          tx.destination || '-',
          formatDisplayDate(tx.txDate),
          tx.picName,
          tx.notes || '-',
        ]);
      }
      inBody.push([fieldName, '', `TOTAL QTY ${fieldName.toUpperCase()}`, `+${totalQty}`, '', '', '', '']);
    }

    autoTable(doc, {
      startY: currentY + 6,
      margin: { left: margin, right: margin },
      head: [['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Sumber Masuk', 'Tanggal', 'PIC', 'Catatan']],
      body:
        inBody.length === 0
          ? [['-', '-', 'Belum ada transaksi barang masuk', '0', '-', '-', '-', '-']]
          : inBody,
      headStyles: { fillColor: [5, 150, 105], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
      alternateRowStyles: { fillColor: [236, 253, 245] },
      styles: { cellPadding: 4, overflow: 'linebreak' },
    });

    currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;
  }

  // Section 3: Barang Keluar (OUT) — WITHOUT Satuan, Harga Satuan, Total Harga
  if (shouldInclude('OUT')) {
    doc.setTextColor(22, 39, 66);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('RIWAYAT BARANG KELUAR / PEMAKAIAN (OUT)', margin, currentY);

    const outBody: (string | number)[][] = [];
    for (const [fieldName, group] of groupByFieldName(outTxs)) {
      let totalQty = 0;
      for (const tx of group) {
        totalQty += tx.quantity;
        outBody.push([
          tx.fieldName,
          tx.itemNumber,
          tx.itemName,
          `-${tx.quantity}`,
          tx.destination || '-',
          formatDisplayDate(tx.txDate),
          tx.picName,
          tx.notes || '-',
        ]);
      }
      outBody.push([fieldName, '', `TOTAL QTY ${fieldName.toUpperCase()}`, `-${totalQty}`, '', '', '', '']);
    }

    autoTable(doc, {
      startY: currentY + 6,
      margin: { left: margin, right: margin },
      head: [['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Tujuan Pemakaian (MP)', 'Tanggal', 'PIC', 'Catatan']],
      body:
        outBody.length === 0
          ? [['-', '-', 'Belum ada transaksi barang keluar', '0', '-', '-', '-', '-']]
          : outBody,
      headStyles: { fillColor: [217, 119, 6], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
      alternateRowStyles: { fillColor: [255, 251, 235] },
      styles: { cellPadding: 4, overflow: 'linebreak' },
    });

    currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;
  }

  // Section 4: Sisa Stock Summary (Stock + In - Out)
  if (shouldInclude('SISA_STOCK')) {
    doc.setTextColor(22, 39, 66);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('REKAP SISA STOCK AKHIR (STOCK + IN - OUT = SISA STOCK)', margin, currentY);

    const sisaBody: (string | number)[][] = [];
    let grandTotalSisa = 0;
    for (const [fieldName, group] of groupByFieldName(summaries)) {
      let fieldSubtotal = 0;
      for (const s of group) {
        const unit = s.item.unit || 'ea';
        fieldSubtotal += s.sisaTotalValue;
        sisaBody.push([
          s.fieldName,
          s.itemNumber,
          s.itemName,
          `${s.sisaStock} ${unit}`,
          formatRupiah(s.unitPrice),
          formatRupiah(s.sisaTotalValue),
          String(s.stockAwal),
          `+${s.totalIn}`,
          `-${s.totalOut}`,
        ]);
      }
      grandTotalSisa += fieldSubtotal;
      sisaBody.push([fieldName, '', `TOTAL FIELD ${fieldName.toUpperCase()}`, '', '', formatRupiah(fieldSubtotal), '', '', '']);
    }
    if (sisaBody.length > 0) {
      sisaBody.push([grandScopeCol, '', `TOTAL HARGA ${grandSuffix} (SISA STOCK)`, '', '', formatRupiah(grandTotalSisa), '', '', '']);
    }

    autoTable(doc, {
      startY: currentY + 6,
      margin: { left: margin, right: margin },
      head: [['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah (Sisa)', 'Harga Satuan', 'Total Harga', 'Stock', 'In (+)', 'Out (-)']],
      body:
        sisaBody.length === 0
          ? [['-', '-', 'Belum ada data inventory', '0', 'Rp 0', 'Rp 0', '0', '0', '0']]
          : sisaBody,
      headStyles: { fillColor: [15, 44, 89], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
      alternateRowStyles: { fillColor: [241, 246, 253] },
      styles: { cellPadding: 4, overflow: 'linebreak' },
    });

    currentY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? currentY) + 18;
  }

  // Section 5: Katalog Master
  if (shouldInclude('CATALOG')) {
    doc.setTextColor(22, 39, 66);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('KATALOG MASTER BARANG INVENTORY', margin, currentY);

    autoTable(doc, {
      startY: currentY + 6,
      margin: { left: margin, right: margin },
      head: [['Nomor Barang', 'Nama Barang', 'Satuan', 'Harga Satuan', 'Kode QR']],
      body:
        sortedCat.length === 0
          ? [['-', 'Belum ada data katalog master', '-', 'Rp 0', '-']]
          : sortedCat.map((c) => [
              c.itemNumber,
              c.itemName,
              c.unit || 'ea',
              formatRupiah(c.unitPrice),
              c.qrCode || c.itemNumber,
            ]),
      headStyles: { fillColor: [21, 84, 181], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [22, 39, 66] },
      alternateRowStyles: { fillColor: [241, 246, 253] },
      styles: { cellPadding: 4, overflow: 'linebreak' },
    });
  }

  doc.save(fileName);
  return fileName;
}

/* ==================== INVENTORY DATABASE TEMPLATE & EXCEL IMPORT ==================== */

export function exportInventoryDatabaseTemplate(params: {
  fields: InventoryField[];
  items: InventoryItem[];
  fieldFilters?: string[];
  restrictedPlacement?: string | null;
  now?: Date;
}): string {
  const now = params.now || new Date();
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const explicitFilters = params.restrictedPlacement?.trim()
    ? [params.restrictedPlacement.trim()]
    : (params.fieldFilters || []).map((f) => f.trim()).filter(Boolean);
  const filterSet = new Set(explicitFilters.map((f) => f.toLowerCase()));
  const filteredFields =
    filterSet.size > 0
      ? params.fields.filter((f) => filterSet.has(f.name.trim().toLowerCase()))
      : params.fields;
  const filteredItems =
    filterSet.size > 0
      ? params.items.filter((it) => filterSet.has(it.fieldName.trim().toLowerCase()))
      : params.items;

  const safeScope =
    explicitFilters.length > 0
      ? ` - ${explicitFilters.join(', ').replace(/[\\/:*?"<>|]/g, '-').slice(0, 50)}`
      : '';
  const fileName = `Database Inventory Stock${safeScope} ${safeStamp}.xlsx`;
  const sortedItems = sortInventoryItems(filteredItems);

  const wb = XLSX.utils.book_new();
  const rows: (string | number)[][] = [
    ['Field', 'Nomor Barang', 'Nama Barang', 'Jumlah', 'Harga Satuan', 'Total Harga', 'Satuan', 'Kode QR'],
  ];

  if (sortedItems.length > 0) {
    for (const it of sortedItems) {
      rows.push([
        it.fieldName,
        it.itemNumber,
        it.itemName,
        it.initialStock,
        it.unitPrice,
        it.totalPrice || it.initialStock * it.unitPrice,
        it.unit || 'ea',
        it.qrCode || it.itemNumber,
      ]);
    }
  } else {
    const f1 = explicitFilters[0] || filteredFields[0]?.name || 'Medco Fariz';
    const f2 = explicitFilters[1] || filteredFields[1]?.name || 'Medco Soka';
    rows.push([f1, 'SNR-001', 'Pressure Transmitter PT-101', 16, 450000, 7200000, 'ea', 'SNR-001']);
    if (explicitFilters.length !== 1) {
      rows.push([f2, 'SNR-001', 'Pressure Transmitter PT-101', 0, 450000, 0, 'ea', 'SNR-001']);
    }
  }

  const wsDb = XLSX.utils.aoa_to_sheet(rows);
  wsDb['!cols'] = [
    { wch: 20 },
    { wch: 18 },
    { wch: 34 },
    { wch: 12 },
    { wch: 16 },
    { wch: 18 },
    { wch: 12 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDb, 'Database Stock');

  const guideRows: string[][] = [
    ['PANDUAN PENGISIAN & IMPORT DATABASE INVENTORY STOCK'],
    ['Kolom', 'Wajib', 'Keterangan'],
    ['Field', 'Ya', 'Nama Field (contoh: Medco Fariz, Medco Soka). Field baru otomatis dibuat jika belum ada.'],
    ['Nomor Barang', 'Ya', 'Kode / Nomor unik barang (contoh: SNR-001).'],
    ['Nama Barang', 'Ya', 'Nama lengkap barang / spare part.'],
    ['Jumlah', 'Ya', 'Angka stock awal barang pada Field tersebut (isi 0 jika belum ada stock fisik).'],
    ['Harga Satuan', 'Ya', 'Angka harga per unit dalam Rupiah tanpa titik/huruf (contoh: 450000).'],
    ['Total Harga', 'Opsional', 'Dihitung otomatis (Jumlah x Harga Satuan) saat di-import.'],
    ['Satuan', 'Opsional', 'Satuan barang (default: ea).'],
    ['Kode QR', 'Opsional', 'Jika dikosongkan otomatis mengikuti Nomor Barang.'],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 76 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Import');

  XLSX.writeFile(wb, fileName);
  return fileName;
}

function parseExcelNumericValue(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, raw);
  const text = String(raw ?? '').trim();
  if (!text) return 0;
  // Remove currency prefix, unit suffixes like 'ea', 'pcs', spaces
  let cleaned = text.replace(/rp/gi, '').replace(/[^0-9.,-]/g, '');
  if (!cleaned) return 0;
  // Handle Indonesian thousand separator (e.g. 450.000 or 7.200.000)
  if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '');
  } else if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else {
    cleaned = cleaned.replace(/,/g, '.');
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export async function parseInventoryDatabaseExcel(file: File): Promise<ExcelImportStockRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const preferredSheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === 'database stock') ??
    wb.SheetNames.find((n) => n.toLowerCase() === 'stock') ??
    wb.SheetNames[0];

  if (!preferredSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const ws = wb.Sheets[preferredSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

  let headerRowIdx = -1;
  let colMap = {
    field: 0,
    itemNumber: 1,
    itemName: 2,
    initialStock: 3,
    unitPrice: 4,
    unit: 6,
    qrCode: 7,
  };

  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const row = (matrix[i] || []).map((cell) => String(cell ?? '').trim().toLowerCase());
    const idxNum = row.findIndex((h) => h.includes('nomor barang') || h === 'no barang' || h === 'kode barang');
    const idxName = row.findIndex((h) => h.includes('nama barang') || h === 'item');
    if (idxNum !== -1 && idxName !== -1) {
      headerRowIdx = i;
      const idxField = row.findIndex((h) => h === 'field' || h.includes('nama field') || h === 'area');
      const idxQty = row.findIndex((h) => h.includes('jumlah') || h === 'stock' || h === 'qty' || h === 'stok');
      const idxPrice = row.findIndex((h) => h.includes('harga satuan') || h.includes('harga per unit') || h === 'harga');
      const idxUnit = row.findIndex((h) => h === 'satuan' || h === 'unit');
      const idxQr = row.findIndex((h) => h.includes('kode qr') || h === 'qr' || h === 'qr code');
      colMap = {
        field: idxField >= 0 ? idxField : 0,
        itemNumber: idxNum,
        itemName: idxName,
        initialStock: idxQty >= 0 ? idxQty : 3,
        unitPrice: idxPrice >= 0 ? idxPrice : 4,
        unit: idxUnit >= 0 ? idxUnit : -1,
        qrCode: idxQr >= 0 ? idxQr : -1,
      };
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Header kolom tidak dikenali. Gunakan tombol "Download Database" agar kolom sesuai (Field, Nomor Barang, Nama Barang, Jumlah, Harga Satuan).'
    );
  }

  const parsedRows: ExcelImportStockRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const fieldName = String(row[colMap.field] ?? '').trim();
    const itemNumber = String(row[colMap.itemNumber] ?? '').trim();
    const itemName = String(row[colMap.itemName] ?? '').trim();

    if (!itemNumber || !itemName) continue;
    if (
      itemName.toUpperCase().startsWith('TOTAL FIELD') ||
      itemName.toUpperCase().startsWith('TOTAL HARGA') ||
      fieldName.toUpperCase() === 'SEMUA FIELD'
    ) {
      continue;
    }

    const rawQty = row[colMap.initialStock];
    const initialStock = parseExcelNumericValue(rawQty);
    const unitPrice = parseExcelNumericValue(row[colMap.unitPrice]);
    let unit = colMap.unit >= 0 ? String(row[colMap.unit] ?? '').trim() : '';
    if (!unit && typeof rawQty === 'string') {
      const unitMatch = rawQty.trim().match(/[a-zA-Z]+$/);
      if (unitMatch) unit = unitMatch[0];
    }
    const qrCode = colMap.qrCode >= 0 ? String(row[colMap.qrCode] ?? '').trim() : '';

    parsedRows.push({
      fieldName: fieldName || 'Medco Fariz',
      itemNumber,
      itemName,
      initialStock,
      unitPrice,
      unit: unit || 'ea',
      qrCode: qrCode || itemNumber,
    });
  }

  return parsedRows;
}

/* ==================== INVENTORY IN / OUT DATABASE EXPORT & EXCEL IMPORT ==================== */

function formatExcelDateValue(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000 && raw < 100000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return formatDisplayDate(new Date(parsed.y, parsed.m - 1, parsed.d));
    }
  }
  return formatDisplayDate(String(raw ?? '').trim());
}

export function exportInventoryTransactionsDatabase(params: {
  txType: 'IN' | 'OUT';
  fields: InventoryField[];
  items: InventoryItem[];
  transactions: InventoryTransaction[];
  restrictedPlacement?: string | null;
  fieldFilter?: string;
  fieldFilters?: string[];
  destinationFilters?: string[];
  picFilters?: string[];
  now?: Date;
}): string {
  const now = params.now || new Date();
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const isOut = params.txType === 'OUT';

  const explicitFieldFilters = params.restrictedPlacement?.trim()
    ? [params.restrictedPlacement.trim()]
    : params.fieldFilters && params.fieldFilters.length > 0
      ? params.fieldFilters.map((f) => f.trim()).filter(Boolean)
      : params.fieldFilter && params.fieldFilter !== 'ALL'
        ? [params.fieldFilter.trim()]
        : [];
  const fieldFilterSet = new Set(explicitFieldFilters.map((f) => f.toLowerCase()));
  const destFilterSet = new Set(
    (params.destinationFilters || []).map((d) => d.trim().toLowerCase()).filter(Boolean)
  );
  const picFilterSet = new Set(
    (params.picFilters || []).map((p) => p.trim().toLowerCase()).filter(Boolean)
  );

  const scopeParts: string[] = [];
  if (explicitFieldFilters.length > 0) scopeParts.push(explicitFieldFilters.join(', '));
  if (destFilterSet.size > 0) scopeParts.push((params.destinationFilters || []).join(', '));
  if (picFilterSet.size > 0) scopeParts.push((params.picFilters || []).join(', '));
  const safeScope =
    scopeParts.length > 0
      ? ` - ${scopeParts.join(' | ').replace(/[\\/:*?"<>|]/g, '-').slice(0, 50)}`
      : '';

  const fileName = isOut
    ? `Database Inventory Barang Keluar (Out)${safeScope} ${safeStamp}.xlsx`
    : `Database Inventory Barang Masuk (In)${safeScope} ${safeStamp}.xlsx`;

  const scopedFieldFilter = explicitFieldFilters[0] || '';

  const filteredTxs = sortInventoryTransactions(params.transactions).filter((tx) => {
    if (tx.txType !== params.txType) return false;
    if (fieldFilterSet.size > 0 && !fieldFilterSet.has(tx.fieldName.trim().toLowerCase())) {
      return false;
    }
    if (
      destFilterSet.size > 0 &&
      !destFilterSet.has((tx.destination || '').trim().toLowerCase())
    ) {
      return false;
    }
    if (picFilterSet.size > 0 && !picFilterSet.has((tx.picName || '').trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const wb = XLSX.utils.book_new();
  const headerDest = isOut ? 'Tujuan Pemakaian (MP)' : 'Sumber Barang Masuk';
  const rows: (string | number)[][] = [
    [
      'Field',
      'Nomor Barang',
      'Nama Barang',
      'Jumlah',
      headerDest,
      'Tanggal',
      'PIC',
      'Ref Laporan',
      'Catatan',
    ],
  ];

  if (filteredTxs.length > 0) {
    for (const tx of filteredTxs) {
      rows.push([
        tx.fieldName,
        tx.itemNumber,
        tx.itemName,
        tx.quantity,
        tx.destination || (isOut ? '' : 'Warehouse Pusat'),
        formatDisplayDate(tx.txDate),
        tx.picName,
        tx.dailyReportCode || '',
        tx.notes || '',
      ]);
    }
  } else {
    const sampleField = scopedFieldFilter || params.fields[0]?.name || 'Medco Fariz';
    const matchingItem =
      params.items.find((it) => it.fieldName.toLowerCase() === sampleField.toLowerCase()) ||
      params.items[0];
    const sampleNum = matchingItem?.itemNumber || 'SNR-001';
    const sampleName = matchingItem?.itemName || 'Integral coil';
    const sampleDate = formatDisplayDate(now);
    rows.push([
      sampleField,
      sampleNum,
      sampleName,
      1,
      isOut ? 'MP 7117' : 'Warehouse Pusat',
      sampleDate,
      'Tim E&I',
      '',
      isOut ? 'Contoh pemakaian spare part' : 'Contoh barang masuk',
    ]);
  }

  const sheetName = isOut ? 'Database Out (Keluar)' : 'Database In (Masuk)';
  const wsDb = XLSX.utils.aoa_to_sheet(rows);
  wsDb['!cols'] = [
    { wch: 20 },
    { wch: 18 },
    { wch: 32 },
    { wch: 10 },
    { wch: 24 },
    { wch: 15 },
    { wch: 18 },
    { wch: 14 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDb, sheetName);

  const guideRows: string[][] = [
    [`PANDUAN PENGISIAN & IMPORT DATABASE INVENTORY ${isOut ? 'BARANG KELUAR (OUT)' : 'BARANG MASUK (IN)'}`],
    ['Kolom', 'Wajib', 'Keterangan'],
    ['Field', 'Ya', 'Nama Field / Penempatan Kerja (contoh: Medco Fariz, Medco Soka).'],
    ['Nomor Barang', 'Ya', 'Kode / Nomor barang.'],
    ['Nama Barang', 'Ya', 'Nama lengkap barang / spare part.'],
    ['Jumlah', 'Ya', 'Angka jumlah transaksi (wajib > 0).'],
    [
      headerDest,
      'Opsional',
      isOut
        ? 'Tujuan pemakaian barang / unit (contoh: MP 7117, MP 7111).'
        : 'Sumber barang masuk (contoh: Warehouse Pusat, Supplier / Vendor).',
    ],
    ['Tanggal', 'Opsional', 'Tanggal transaksi (contoh: 8 Nov 2026). Jika kosong diisi tanggal hari ini.'],
    ['PIC', 'Opsional', 'Nama petugas / teknisi penanggung jawab.'],
    ['Ref Laporan', 'Opsional', 'Kode referensi laporan jika ada.'],
    ['Catatan', 'Opsional', 'Catatan tambahan transaksi.'],
    ['PERHATIAN', 'Info', 'Kolom Satuan, Harga Satuan, dan Total Harga sengaja tidak disertakan agar file spreadsheet tidak blank/rusak.'],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 10 }, { wch: 78 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Import');

  XLSX.writeFile(wb, fileName);
  return fileName;
}

export async function parseInventoryTransactionsExcel(
  file: File,
  txType: 'IN' | 'OUT'
): Promise<ExcelImportTransactionRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const preferredNames =
    txType === 'OUT'
      ? ['database out (keluar)', 'out (keluar)', 'database out', 'out']
      : ['database in (masuk)', 'in (masuk)', 'database in', 'in'];

  let preferredSheetName: string | undefined;
  for (const target of preferredNames) {
    const found = wb.SheetNames.find((n) => n.toLowerCase().trim() === target);
    if (found) {
      preferredSheetName = found;
      break;
    }
  }
  if (!preferredSheetName) {
    preferredSheetName =
      wb.SheetNames.find((n) => !n.toLowerCase().includes('panduan')) ?? wb.SheetNames[0];
  }

  if (!preferredSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const ws = wb.Sheets[preferredSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

  let headerRowIdx = -1;
  let colMap = {
    field: 0,
    itemNumber: 1,
    itemName: 2,
    quantity: 3,
    unit: -1,
    unitPrice: 4,
    destination: -1,
    txDate: -1,
    picName: -1,
    dailyReportCode: -1,
    notes: -1,
  };

  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const row = (matrix[i] || []).map((cell) => String(cell ?? '').trim().toLowerCase());
    const idxNum = row.findIndex((h) => h.includes('nomor barang') || h === 'no barang' || h === 'kode barang');
    const idxName = row.findIndex((h) => h.includes('nama barang') || h === 'item');
    if (idxNum !== -1 && idxName !== -1) {
      headerRowIdx = i;
      const idxField = row.findIndex(
        (h) => h === 'field' || h.includes('nama field') || h === 'area' || h.includes('penempatan')
      );
      const idxQty = row.findIndex((h) => h.includes('jumlah') || h === 'qty' || h === 'quantity');
      const idxUnit = row.findIndex((h) => h === 'satuan' || h === 'unit');
      const idxPrice = row.findIndex(
        (h) => h.includes('harga satuan') || h.includes('harga per unit') || h === 'harga'
      );
      const idxDest = row.findIndex(
        (h) =>
          h.includes('sumber') ||
          h.includes('tujuan') ||
          h.includes('destination') ||
          (h.includes('keterangan') && !h.includes('ref'))
      );
      const idxDate = row.findIndex((h) => h.includes('tanggal') || h === 'tgl' || h === 'date');
      const idxPic = row.findIndex((h) => h === 'pic' || h.includes('petugas') || h.includes('teknisi'));
      const idxRef = row.findIndex((h) => h.includes('ref laporan') || h === 'ref' || h.includes('daily report'));
      const idxNotes = row.findIndex((h) => h.includes('catatan') || h === 'notes');

      colMap = {
        field: idxField >= 0 ? idxField : 0,
        itemNumber: idxNum,
        itemName: idxName,
        quantity: idxQty >= 0 ? idxQty : 3,
        unit: idxUnit,
        unitPrice: idxPrice >= 0 ? idxPrice : 4,
        destination: idxDest,
        txDate: idxDate,
        picName: idxPic,
        dailyReportCode: idxRef,
        notes: idxNotes,
      };
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Header kolom tidak dikenali. Gunakan tombol "Download Database" pada tab ini agar kolom sesuai.'
    );
  }

  const parsedRows: ExcelImportTransactionRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const fieldName = String(row[colMap.field] ?? '').trim();
    const itemNumber = String(row[colMap.itemNumber] ?? '').trim();
    const itemName = String(row[colMap.itemName] ?? '').trim();

    if (!itemNumber || !itemName) continue;
    if (
      itemName.toUpperCase().startsWith('TOTAL FIELD') ||
      itemName.toUpperCase().startsWith('TOTAL HARGA') ||
      fieldName.toUpperCase() === 'SEMUA FIELD'
    ) {
      continue;
    }

    const rawQty = row[colMap.quantity];
    const cleanQtyText =
      typeof rawQty === 'number'
        ? rawQty
        : String(rawQty ?? '')
            .trim()
            .replace(/^[+-]\s*/, '');
    const quantity = parseExcelNumericValue(cleanQtyText);
    if (quantity <= 0) continue;

    const unitPrice = parseExcelNumericValue(row[colMap.unitPrice]);
    let unit = colMap.unit >= 0 ? String(row[colMap.unit] ?? '').trim() : '';
    if (!unit && typeof rawQty === 'string') {
      const unitMatch = rawQty.trim().match(/[a-zA-Z]+$/);
      if (unitMatch) unit = unitMatch[0];
    }

    const rawDest = colMap.destination >= 0 ? String(row[colMap.destination] ?? '').trim() : '';
    const destination = rawDest === '-' ? '' : rawDest;
    const rawDate = colMap.txDate >= 0 ? formatExcelDateValue(row[colMap.txDate]) : '';
    const rawPic = colMap.picName >= 0 ? String(row[colMap.picName] ?? '').trim() : '';
    const rawRef = colMap.dailyReportCode >= 0 ? String(row[colMap.dailyReportCode] ?? '').trim() : '';
    const rawNotes = colMap.notes >= 0 ? String(row[colMap.notes] ?? '').trim() : '';

    parsedRows.push({
      fieldName: fieldName || 'Medco Fariz',
      itemNumber,
      itemName,
      quantity,
      unitPrice,
      destination: destination || (txType === 'IN' ? 'Warehouse Pusat' : ''),
      txDate: rawDate,
      picName: rawPic === '-' ? '' : rawPic,
      dailyReportCode: rawRef === '-' ? '' : rawRef,
      notes: rawNotes === '-' ? '' : rawNotes,
      unit: unit || 'ea',
    });
  }

  return parsedRows;
}

/* ==================== STATUS UNIT (EXCEL, PDF, DATABASE TEMPLATE & IMPORT) ==================== */

export function exportUnitStatusesToExcel(params: {
  unitStatuses: UnitStatusRecord[];
  filterLabel?: string;
  now?: Date;
}): string {
  const now = params.now || new Date();
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const cleanFilter = (params.filterLabel || '').trim();
  const title = cleanFilter
    ? `STATUS UNIT — SCM & EII (${cleanFilter}) (${formatReportTimestamp(now)})`
    : `STATUS UNIT — SCM & EII (${formatReportTimestamp(now)})`;
  const fileName = `Status Unit ${safeStamp}.xlsx`;
  const sorted = sortUnitStatuses(params.unitStatuses);

  const wb = XLSX.utils.book_new();
  const rows: (string | number)[][] = [
    [title],
    ['No. Urut', 'Nomor Unit', 'Lokasi', 'Wilayah', 'Status', 'User', 'Keterangan'],
    ...sorted.map((u) => [
      u.unitOrder,
      u.unitNumber,
      u.location || '-',
      u.region || '-',
      u.status,
      u.unitUser || '-',
      u.notes || '-',
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 10 },
    { wch: 18 },
    { wch: 24 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Status Unit');
  XLSX.writeFile(wb, fileName);
  return fileName;
}

export function exportUnitStatusesToPdf(params: {
  unitStatuses: UnitStatusRecord[];
  filterLabel?: string;
  now?: Date;
}): string {
  const now = params.now || new Date();
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const cleanFilter = (params.filterLabel || '').trim();
  const fileName = `Status Unit ${safeStamp}.pdf`;
  const sorted = sortUnitStatuses(params.unitStatuses);

  const runningCount = sorted.filter((u) => u.status === UnitStatusState.RUNNING).length;
  const shutdownCount = sorted.filter((u) => u.status === UnitStatusState.SHUTDOWN).length;
  const standbyCount = sorted.filter((u) => u.status === UnitStatusState.STANDBY).length;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 28;

  doc.setFillColor(21, 84, 181);
  doc.roundedRect(margin, 20, pageWidth - margin * 2, cleanFilter ? 60 : 50, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN STATUS UNIT — SCM & EII TEAM', margin + 14, 40);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Tanggal Cetak: ${formatReportTimestamp(now)}  •  Total Unit: ${sorted.length}  |  Running: ${runningCount}  |  Shutdown: ${shutdownCount}  |  Standby: ${standbyCount}`,
    margin + 14,
    56
  );
  if (cleanFilter) {
    doc.setFontSize(7.5);
    doc.text(`Filter: ${cleanFilter.slice(0, 140)}`, margin + 14, 71);
  }

  autoTable(doc, {
    startY: cleanFilter ? 94 : 86,
    margin: { left: margin, right: margin },
    head: [['No. Urut', 'Nomor Unit', 'Lokasi', 'Wilayah', 'Status', 'User', 'Keterangan']],
    body:
      sorted.length === 0
        ? [['-', '-', 'Belum ada data status unit tercatat', '-', '-', '-', '-']]
        : sorted.map((u) => [
            String(u.unitOrder),
            u.unitNumber,
            u.location || '-',
            u.region || '-',
            u.status,
            u.unitUser || '-',
            u.notes || '-',
          ]),
    headStyles: { fillColor: [21, 84, 181], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [22, 39, 66] },
    alternateRowStyles: { fillColor: [241, 246, 253] },
    styles: { cellPadding: 5, overflow: 'linebreak' },
  });

  doc.save(fileName);
  return fileName;
}

export function exportUnitStatusesDatabaseTemplate(params: {
  unitStatuses: UnitStatusRecord[];
  filterLabel?: string;
  now?: Date;
}): string {
  const now = params.now || new Date();
  const safeStamp = formatReportTimestamp(now).replace(/:/g, '.');
  const cleanFilter = (params.filterLabel || '').trim();
  const safeSuffix = cleanFilter
    ? ` - ${cleanFilter.replace(/[\\/:*?"<>|]/g, '-').slice(0, 50)}`
    : '';
  const fileName = `Database Status Unit${safeSuffix} ${safeStamp}.xlsx`;
  const sorted = sortUnitStatuses(params.unitStatuses);

  const wb = XLSX.utils.book_new();
  const rows: (string | number)[][] = [
    ['No. Urut', 'Nomor Unit', 'Lokasi', 'Wilayah', 'Status', 'User', 'Keterangan'],
  ];

  if (sorted.length > 0) {
    for (const u of sorted) {
      rows.push([
        u.unitOrder,
        u.unitNumber,
        u.location,
        u.region,
        u.status,
        u.unitUser,
        u.notes,
      ]);
    }
  } else {
    rows.push([1, 'MP 7111', 'Karangan', 'Sumatera', 'Running', 'Zona4', 'Operasional normal']);
  }

  const wsDb = XLSX.utils.aoa_to_sheet(rows);
  wsDb['!cols'] = [
    { wch: 10 },
    { wch: 18 },
    { wch: 24 },
    { wch: 18 },
    { wch: 14 },
    { wch: 20 },
    { wch: 42 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDb, 'Database Status Unit');

  const guideRows: string[][] = [
    ['PANDUAN PENGISIAN & IMPORT DATABASE STATUS UNIT'],
    ['Kolom', 'Wajib', 'Keterangan'],
    ['No. Urut', 'Ya', 'Angka nomor urut unit (1, 2, 3, ...).'],
    ['Nomor Unit', 'Ya', 'Kode / Nomor unit unik (contoh: MP 7111, MP 7117).'],
    ['Lokasi', 'Opsional', 'Nama lokasi unit (contoh: Karangan, Gunung Putri).'],
    ['Wilayah', 'Opsional', `Wilayah operasi (contoh: ${REGION_OPTIONS.slice(0, 4).join(', ')}).`],
    ['Status', 'Ya', 'Isi salah satu: Running, Shutdown, atau Standby.'],
    ['User', 'Opsional', 'User / klien pengguna unit (contoh: Zona4, Medco).'],
    ['Keterangan', 'Opsional', 'Catatan status, kendala, atau informasi tambahan unit.'],
  ];
  const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 72 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Import');

  XLSX.writeFile(wb, fileName);
  return fileName;
}

export async function parseUnitStatusesExcel(file: File): Promise<ExcelImportUnitStatusRow[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });

  const preferredSheetName =
    wb.SheetNames.find((n) => n.toLowerCase().trim() === 'database status unit') ??
    wb.SheetNames.find((n) => n.toLowerCase().trim() === 'status unit') ??
    wb.SheetNames.find((n) => !n.toLowerCase().includes('panduan')) ??
    wb.SheetNames[0];

  if (!preferredSheetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const ws = wb.Sheets[preferredSheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

  let headerRowIdx = -1;
  let colMap = {
    unitOrder: 0,
    unitNumber: 1,
    location: 2,
    region: 3,
    status: 4,
    unitUser: 5,
    notes: 6,
  };

  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const row = (matrix[i] || []).map((cell) => String(cell ?? '').trim().toLowerCase());
    const idxUnit = row.findIndex(
      (h) => h.includes('nomor unit') || h === 'no unit' || h === 'no. unit' || h === 'unit'
    );
    if (idxUnit !== -1) {
      headerRowIdx = i;
      const idxOrder = row.findIndex(
        (h) => h.includes('no. urut') || h.includes('no urut') || h === 'urut' || h === 'no'
      );
      const idxLoc = row.findIndex((h) => h.includes('lokasi') || h === 'location');
      const idxReg = row.findIndex((h) => h.includes('wilayah') || h === 'region');
      const idxStatus = row.findIndex((h) => h === 'status' || h.includes('status unit'));
      const idxUser = row.findIndex((h) => h === 'user' || h.includes('pengguna') || h.includes('client'));
      const idxNotes = row.findIndex(
        (h) => h.includes('keterangan') || h === 'notes' || h.includes('catatan')
      );

      colMap = {
        unitOrder: idxOrder >= 0 ? idxOrder : 0,
        unitNumber: idxUnit,
        location: idxLoc >= 0 ? idxLoc : 2,
        region: idxReg >= 0 ? idxReg : 3,
        status: idxStatus >= 0 ? idxStatus : 4,
        unitUser: idxUser >= 0 ? idxUser : 5,
        notes: idxNotes >= 0 ? idxNotes : 6,
      };
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      'Header kolom tidak dikenali. Gunakan tombol "Download Database" di halaman Status Unit agar format kolom sesuai.'
    );
  }

  const parsedRows: ExcelImportUnitStatusRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const unitNumber = String(row[colMap.unitNumber] ?? '').trim();
    if (!unitNumber || unitNumber === '-') continue;

    const rawOrder = parseExcelNumericValue(row[colMap.unitOrder]);
    const unitOrder = rawOrder > 0 ? Math.round(rawOrder) : parsedRows.length + 1;
    const rawLoc = String(row[colMap.location] ?? '').trim();
    const rawReg = String(row[colMap.region] ?? '').trim();
    const rawStatus = String(row[colMap.status] ?? '').trim();
    const rawUser = String(row[colMap.unitUser] ?? '').trim();
    const rawNotes = String(row[colMap.notes] ?? '').trim();

    parsedRows.push({
      unitOrder,
      unitNumber,
      location: rawLoc === '-' ? '' : rawLoc,
      region: rawReg === '-' || !rawReg ? REGION_OPTIONS[0] : rawReg,
      status: parseUnitStatusState(rawStatus),
      unitUser: rawUser === '-' ? '' : rawUser,
      notes: rawNotes === '-' ? '' : rawNotes,
    });
  }

  return parsedRows;
}




