/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { validatePlateLetters } from '../utils';

interface SaudiPlateBadgeProps {
  plate: string;
}

export default function SaudiPlateBadge({ plate }: SaudiPlateBadgeProps) {
  // Extract letters and numbers
  const letters = plate.replace(/[0-9]/g, '');
  const numbers = plate.replace(/[^0-9]/g, '');

  const letterArray = letters.split('');
  const numberArray = numbers.split('');

  // Validate letters
  const { isValid, invalidChars } = validatePlateLetters(plate);

  // Check if plate fits standard format (3 letters, 4 numbers)
  const isCorrectFormat = letters.length === 3 && numbers.length === 4;

  return (
    <div className="inline-flex flex-col items-center select-none" dir="rtl">
      {/* Plate Body */}
      <div className={`relative min-w-[140px] px-3 py-1 bg-white border-2 ${isValid && isCorrectFormat ? 'border-zinc-800' : 'border-rose-400 bg-rose-50'} rounded-lg shadow-sm font-sans flex items-center justify-between overflow-hidden h-[46px]`}>
        {/* Validation Warning Indicator */}
        {(!isValid || !isCorrectFormat) && (
          <div className="absolute top-0 right-0 left-0 bg-rose-500 text-[9px] text-white py-0.5 text-center font-bold">
            {!isCorrectFormat ? 'تنسيق خاطئ' : 'حروف غير معتمدة'}
          </div>
        )}

        <div className={`flex w-full items-center justify-between mt-1 ${(!isValid || !isCorrectFormat) ? 'pt-2' : ''}`}>
          {/* Numbers Part (English Numbers) */}
          <div className="flex flex-1 justify-center items-center gap-1 font-mono text-lg font-bold tracking-wider text-zinc-900">
            {isCorrectFormat ? (
              numberArray.map((num, idx) => (
                <span key={idx} className="transition-all hover:scale-110">{num}</span>
              ))
            ) : (
              <span className="text-xs text-rose-500 font-semibold">{numbers || 'الأرقام؟'}</span>
            )}
          </div>

          {/* Vertical Divider styled like Saudi plates */}
          <div className="h-7 w-[2px] bg-zinc-300 mx-1.5 flex flex-col justify-between items-center">
            {/* Miniature national crest placeholder */}
            <div className="w-[4px] h-[4px] rounded-full bg-emerald-600"></div>
            <div className="w-[4px] h-[4px] rounded-full bg-emerald-600"></div>
          </div>

          {/* Letters Part */}
          <div className="flex flex-1 justify-center items-center gap-1.5 text-base font-bold text-zinc-800 font-sans">
            {isCorrectFormat ? (
              letterArray.map((lettr, idx) => (
                <span key={idx} className="transition-all hover:scale-110">{lettr}</span>
              ))
            ) : (
              <span className="text-xs text-rose-500 font-semibold">{letters || 'الحروف؟'}</span>
            )}
          </div>
        </div>

        {/* Small Saudi flag & KSA label at the bottom */}
        {isValid && isCorrectFormat && (
          <div className="absolute bottom-0 left-0 right-0 h-[4px] bg-emerald-700 flex items-center justify-center">
            <span className="text-[5px] text-white font-extrabold leading-none tracking-widest pb-0.5">السعودية KSA</span>
          </div>
        )}
      </div>

      {/* Warnings if letters are invalid or format is wrong */}
      {!isValid && invalidChars.length > 0 && (
        <span className="text-[10px] text-rose-500 mt-1 font-medium bg-rose-50 px-1.5 py-0.5 rounded border border-rose-100 max-w-[130px] text-center">
          حروف غير مسموحة: {invalidChars.join(', ')}
        </span>
      )}
    </div>
  );
}
