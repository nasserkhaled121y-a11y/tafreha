/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { USER_EXPLICIT_LETTERS, VehicleRecord } from './types';

/**
 * Converts any Arabic/Hindi numerals (٠-٩) in a string to standard English digits (0-9).
 */
export function convertArabicToEnglishDigits(str: string): string {
  const map: { [key: string]: string } = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9'
  };
  return str.replace(/[٠-٩]/g, (char) => map[char] || char);
}

/**
 * Clean and standardize the plate output based on user requirements:
 * 1. Convert non-standard numerals.
 * 2. Remove all spaces and special characters.
 * 3. Separate into Arabic letters and digits.
 */
export function standardizePlate(raw: string): string {
  let cleaned = convertArabicToEnglishDigits(raw);
  // Remove all white spaces and punctuation
  cleaned = cleaned.replace(/[\s\-_,\.\(\)\[\]\{\}]/g, '');
  
  // Clean string further to only keep Arabic letters and digits (0-9)
  cleaned = cleaned.replace(/[^\u0600-\u06FFa-zA-Z0-9]/g, '');

  return cleaned;
}

/**
 * Returns true if the plate letters are strictly among the user explicit letters
 */
export function validatePlateLetters(plate: string): { isValid: boolean; invalidChars: string[] } {
  // Extract non-digit characters from the plate
  const letterSegment = plate.replace(/[0-9]/g, '');
  const invalidChars: string[] = [];
  
  for (const char of letterSegment) {
    if (!USER_EXPLICIT_LETTERS.includes(char)) {
      invalidChars.push(char);
    }
  }

  return {
    isValid: invalidChars.length === 0,
    invalidChars
  };
}

/**
 * Formats data and triggers a download of a CSV file fully compatible with Microsoft Excel (with UTF-8 BOM for Arabic text).
 */
export function exportToExcelCSV(records: VehicleRecord[]): void {
  // Column definitions
  const headers = ['اللوحة (Plate)', 'النوع (Vehicle Type)', 'تاريخ التفريغ (Extracted At)', 'اسم الملف (Audio Origin)', 'مستوى الثقة (AI Confidence)', 'التفريغ النصي السياقي (Transcript Context)'];
  
  // Format rows
  const rows = records.map(rec => [
    rec.plate,
    rec.type,
    rec.timestamp,
    rec.audioName || 'تسجيل مباشر',
    `${Math.round(rec.confidence * 100)}%`,
    rec.transcript.replace(/"/g, '""') // Escape double quotes
  ]);

  // Merge headers and rows
  const csvContent = [
    headers.map(h => `"${h}"`).join(','),
    ...rows.map(r => r.map(cell => `"${cell}"`).join(','))
  ].join('\r\n');

  // Excel requires UTF-8 BOM (\uFEFF) to read Arabic letters properly
  const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], {
    type: 'text/csv;charset=utf-8;'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  
  // File name based on current date
  const dateStr = new Date().toISOString().split('T')[0];
  link.setAttribute('download', `saudi_plates_transcription_${dateStr}.csv`);
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
