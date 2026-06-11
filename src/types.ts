/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VehicleRecord {
  id: string;
  plate: string;
  type: string;
  audioName: string;
  confidence: number;
  transcript: string;
  timestamp: string;
}

export interface APIPlateExtraction {
  plate: string;
  type: string;
  confidence: number;
  transcript: string;
}

export interface ExtractionResponse {
  success: boolean;
  plates: APIPlateExtraction[];
  error?: string;
}

// Approved letters for Saudi License Plates
export const APPROVED_PLATE_LETTERS = [
  'أ', 'ب', 'ح', 'د', 'ر', 'س', 'ص', 'ط', 'ع', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'
];

// Note: The user specified these specific characters:
// د ح ه ع ق ص س ي ب ل ا ن م ك ط و ر
// Let's list exactly what the user inputs (excluding the generic alef with hamza if necessary, but we'll include both versions for absolute compatibility):
export const USER_EXPLICIT_LETTERS = [
  'د', 'ح', 'ه', 'ع', 'ق', 'ص', 'س', 'ي', 'ب', 'ل', 'ا', 'ن', 'م', 'ك', 'ط', 'و', 'ر'
];

// Vehicle Types explicitly requested by the user
export const VEHICLE_TYPES = [
  'ملاكي',
  'نقل',
  'دباب',
  'ونيت',
  'دينا',
  'ميكروباص',
  'تاكسي',
  'تريला', // 'تريلا' in standard Arabic
  'تريلا',
  'فان',
  'باص'
];
