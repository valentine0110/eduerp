/** Strict, dependency-free CSV reader for small administrative import files. */
export function parseCsvRecords(
  input: string,
  requiredHeaders: string[] = [],
  maxRecords = 500,
): Record<string, string>[] {
  if (typeof input !== 'string' || input.length === 0) {
    throw new Error('The CSV file is empty.');
  }

  const source = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let quoteClosed = false;
  let fieldWasQuoted = false;

  const endField = () => {
    // Preserve intentional whitespace inside quoted cells; trim only unquoted fields.
    row.push(fieldWasQuoted ? field : field.trim());
    field = '';
    quoteClosed = false;
    fieldWasQuoted = false;
  };
  const endRow = () => {
    endField();
    if (row.some((value) => value.length > 0)) rows.push(row);
    row = [];
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inQuotes) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
        quoteClosed = true;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      if (field.trim().length > 0 || quoteClosed) {
        throw new Error(`Unexpected quote near character ${index + 1}.`);
      }
      field = '';
      fieldWasQuoted = true;
      inQuotes = true;
      continue;
    }

    if (quoteClosed && character !== ',' && character !== '\n' && character !== '\r' && character !== ' ' && character !== '\t') {
      throw new Error(`Unexpected character after a quoted value near character ${index + 1}.`);
    }

    if (character === ',') {
      endField();
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      endRow();
    } else if (!quoteClosed) {
      field += character;
    }
  }

  if (inQuotes) throw new Error('The CSV contains an unclosed quoted field.');
  if (field.length > 0 || row.length > 0 || quoteClosed) endRow();

  if (rows.length < 2) throw new Error('The CSV needs a header row and at least one data row.');

  const headers = rows[0].map((value) => value.trim().toLowerCase());
  if (headers.some((header) => !header)) throw new Error('The CSV header row contains an empty column name.');
  if (new Set(headers).size !== headers.length) throw new Error('The CSV contains duplicate column names.');

  const missing = requiredHeaders.filter((header) => !headers.includes(header.toLowerCase()));
  if (missing.length) throw new Error(`Missing required CSV column: ${missing.join(', ')}.`);

  const records = rows.slice(1);
  if (records.length > maxRecords) throw new Error(`Upload at most ${maxRecords} rows at a time.`);

  return records.map((values, recordIndex) => {
    if (values.length > headers.length && values.slice(headers.length).some((value) => value.length > 0)) {
      throw new Error(`Row ${recordIndex + 2} has more values than the header row.`);
    }
    const record: Record<string, string> = {};
    headers.forEach((header, columnIndex) => {
      const value = values[columnIndex] ?? '';
      if (value.length > 1000) throw new Error(`Row ${recordIndex + 2} contains a value longer than 1,000 characters.`);
      record[header] = value;
    });
    return record;
  });
}
