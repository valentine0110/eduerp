import { describe, expect, it } from 'vitest';
import { parseCsvRecords } from './csv';

describe('parseCsvRecords', () => {
  it('parses quoted commas, escaped quotes, UTF-8 BOM and CRLF lines', () => {
    const csv = '\uFEFFadmission_number,first_name,last_name\r\nADM-1,"Aarav, Jr.",Sharma\r\nADM-2,"Diya ""Didi""",Sharma\r\n';
    expect(parseCsvRecords(csv, ['admission_number', 'first_name', 'last_name'])).toEqual([
      { admission_number: 'ADM-1', first_name: 'Aarav, Jr.', last_name: 'Sharma' },
      { admission_number: 'ADM-2', first_name: 'Diya "Didi"', last_name: 'Sharma' },
    ]);
  });

  it('keeps newlines inside quoted cells', () => {
    const result = parseCsvRecords('admission_number,first_name,last_name\nADM-1,"Aarav\nSharma",Rao');
    expect(result[0].first_name).toBe('Aarav\nSharma');
  });

  it('preserves intentional spaces inside quoted values', () => {
    const result = parseCsvRecords('admission_number,first_name,last_name\nADM-1," Aarav Sharma ",Rao');
    expect(result[0].first_name).toBe(' Aarav Sharma ');
  });

  it('rejects unclosed quoted cells and duplicate headers', () => {
    expect(() => parseCsvRecords('admission_number,first_name,last_name\nADM-1,"Aarav,Sharma')).toThrow(/unclosed quoted field/i);
    expect(() => parseCsvRecords('admission_number,first_name,first_name\nADM-1,Aarav,Sharma')).toThrow(/duplicate column/i);
  });

  it('requires all required headers and enforces the row limit', () => {
    expect(() => parseCsvRecords('admission_number,first_name\nADM-1,Aarav', ['admission_number', 'last_name'])).toThrow(/missing required/i);
    expect(() => parseCsvRecords('admission_number,first_name,last_name\nADM-1,A,B\nADM-2,C,D', [], 1)).toThrow(/at most 1 rows/i);
  });
});
