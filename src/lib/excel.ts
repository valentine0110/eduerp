import { toast } from 'sonner';

/**
 * Spreadsheet programs interpret cells beginning with =, +, -, or @ as
 * formulas. Prefixing untrusted text prevents formula injection when staff
 * open exports in Excel, LibreOffice, or Google Sheets.
 */
function safeCellValue(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
}

function safeExportRows(data: Record<string, unknown>[]) {
  return data.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, safeCellValue(value)])));
}

/**
 * Export data array to Excel (.xlsx) file and trigger browser download
 */
export function exportToExcel(
  data: Record<string, unknown>[],
  filename: string,
  sheetName: string = 'Sheet1'
): void {
  const rows = safeExportRows(data);
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const cells = rows.length ? [
    columns.map(key => ({ value: key })),
    ...rows.map(row => columns.map(key => {
      const value = row[key];
      return typeof value === 'number' ? { type: Number, value } : { value: String(value ?? '') };
    })),
  ] : [[{ value: 'No data available' }]];
  const fileName = filename.endsWith('.xlsx') ? filename : filename + '.xlsx';
  void import('write-excel-file/browser').then(({ default: write }) => write(cells, { sheet: sheetName }).toFile(fileName))
    .catch(() => toast.error('Spreadsheet export failed. Try downloading a CSV.'));
}

/**
 * Export data array to CSV (.csv) file and trigger browser download
 */
export function exportToCSV(
  data: Record<string, unknown>[],
  filename: string
): void {
  if (!data || data.length === 0) {
    const blob = new Blob(['No data available'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fname = filename.endsWith('.csv') ? filename : `${filename}.csv`;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  const rows = safeExportRows(data);
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const csv = [columns.map(safeCellValue), ...rows.map(row => columns.map(key => row[key]))]
    .map(row => row.map(value => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(','))
    .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const fname = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
