/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Copy,
  FolderOpen,
  HelpCircle,
  Clock,
  Play,
  FileAudio,
  Check,
  X,
  Edit2,
  Grid,
  MapPin,
  Sparkles,
  Info
} from 'lucide-react';

import { VehicleRecord, USER_EXPLICIT_LETTERS, VEHICLE_TYPES } from './types';
import {
  standardizePlate,
  validatePlateLetters,
  exportToExcelCSV,
  convertArabicToEnglishDigits
} from './utils';

import SaudiPlateBadge from './components/SaudiPlateBadge';
import AudioRecorderAndUploader from './components/AudioRecorderAndUploader';

export default function App() {
  // Persistence Engine
  const [records, setRecords] = useState<VehicleRecord[]>(() => {
    try {
      const saved = localStorage.getItem('saudi_vehicle_records');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Active prepared audio state
  const [preparedAudio, setPreparedAudio] = useState<{
    base64: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  // App UI states
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'all' | 'valid' | 'invalid'>('all');
  const [selectedAudioFileFilter, setSelectedAudioFileFilter] = useState<string>('all');

  // Inline row editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPlate, setEditPlate] = useState('');
  const [editType, setEditType] = useState('');

  // Manual addition forms
  const [showManualForm, setShowManualForm] = useState(false);
  const [newPlate, setNewPlate] = useState('');
  const [newType, setNewType] = useState('');

  // Custom Confirmation Modal state
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
    isWarning?: boolean;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Serialize records to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem('saudi_vehicle_records', JSON.stringify(records));
    } catch (err) {
      console.error('Failed to persist records locally:', err);
    }
  }, [records]);

  // Set timeout for alert messages
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => setErrorMessage(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  // Audio prepared from component callback
  const handleAudioReady = (base64Audio: string, mimeType: string, fileName: string) => {
    if (!base64Audio) {
      setPreparedAudio(null);
    } else {
      setPreparedAudio({ base64: base64Audio, mimeType, fileName });
    }
    setErrorMessage(null);
  };

  // Submit audio file for plate extraction via server proxy
  const extractPlatesFromAudio = async () => {
    if (!preparedAudio) {
      setErrorMessage('يرجى اختيار ملف تسجيل صوتي أو تسجيل صوت مباشر أولاً.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          audio: preparedAudio.base64,
          mimeType: preparedAudio.mimeType,
          fileName: preparedAudio.fileName,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'فشلت معالجة التسجيل بالذكاء الاصطناعي.');
      }

      const extractedItems = result.plates || [];

      if (extractedItems.length === 0) {
        setErrorMessage('لم يتم العثور على أي لوحات سيارات سعودية مستوفية للشروط في هذا الملف الصوتي. يرجى التأكد من وضوح نطق الحروف والأرقام في الملف المرفوع.');
        setIsProcessing(false);
        return;
      }

      // Convert extracted plates to domain VehicleRecords
      const newCreatedRecords: VehicleRecord[] = extractedItems.map((item: any) => {
        // Apply standardize rules
        const cleanPlate = standardizePlate(item.plate);
        return {
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          plate: cleanPlate,
          type: (item.type && item.type.trim() !== 'غير محدد' && item.type.trim() !== 'غير معروف') ? item.type.trim() : '',
          audioName: preparedAudio.fileName,
          confidence: typeof item.confidence === 'number' ? item.confidence : 0.85,
          transcript: item.transcript || 'صوت مباشر مفرغ',
          timestamp: new Date().toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          }) + ' - ' + new Date().toLocaleDateString('ar-SA'),
        };
      });

      setRecords((prev) => [ ...newCreatedRecords, ...prev]);
      setSuccessMessage(`تم تفريغ واستخراج بنجاح (${newCreatedRecords.length}) لوحات سيارات من التسجيل!`);
      setPreparedAudio(null); // Reset prepared audio on success

    } catch (err: any) {
      console.error('Extraction request failed:', err);
      setErrorMessage(err.message || 'عذراً! حدث خطأ تقني في الاتصال بالخادم الذكي لفحص الصوت.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Add standard row manually
  const addNewRecordManually = (e: React.FormEvent) => {
    e.preventDefault();

    // Clean first
    const cleanPlate = standardizePlate(newPlate);
    if (!cleanPlate) {
      setErrorMessage('يرجى إدخال رقم اللوحة أولاً.');
      return;
    }

    const saveManualRecord = () => {
      const manualRecord: VehicleRecord = {
        id: `${Date.now()}`,
        plate: cleanPlate,
        type: newType,
        audioName: 'إضافة يدوية',
        confidence: 1.0,
        transcript: 'تم الإدخال يدوياً من لوحة التحكم',
        timestamp: new Date().toLocaleTimeString('ar-SA') + ' - ' + new Date().toLocaleDateString('ar-SA'),
      };

      setRecords((prev) => [manualRecord, ...prev]);
      setNewPlate('');
      setNewType('');
      setShowManualForm(false);
      setSuccessMessage('تمت إضافة سجل المركبة يدوياً بنجاح.');
    };

    if (cleanPlate.length !== 7) {
      setModalConfig({
        isOpen: true,
        title: 'تنبیه بنیة اللوحة',
        message: 'تنبيه: اللوحات السعودية تتكون عادةً من 7 خانات (3 حروف و 4 أرقام). هل تود إضافة اللوحة على أي حال؟',
        confirmText: 'نعم، أضف على أي حال',
        cancelText: 'تراجع للتعديل',
        isWarning: false,
        onConfirm: () => {
          saveManualRecord();
          setModalConfig((prev) => ({ ...prev, isOpen: false }));
        }
      });
      return;
    }

    saveManualRecord();
  };

  // Single-Line Row Editing Actions
  const startEditing = (rec: VehicleRecord) => {
    setEditingId(rec.id);
    setEditPlate(rec.plate);
    setEditType(rec.type);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditPlate('');
    setEditType('');
  };

  const saveRowEdit = (id: string) => {
    const cleanPlate = standardizePlate(editPlate);
    
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, plate: cleanPlate, type: editType } : r))
    );
    setEditingId(null);
    setSuccessMessage('تم تعديل السجل بنجاح.');
  };

  // Delete individual record
  const deleteRecord = (id: string) => {
    setModalConfig({
      isOpen: true,
      title: 'حذف سجل مركبة',
      message: 'هل أنت متأكد من حذف هذا السجل نهائياً من الجدول؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmText: 'نعم، احذف السجل',
      cancelText: 'إلغاء وتراجع',
      isWarning: true,
      onConfirm: () => {
        setRecords((prev) => prev.filter((r) => r.id !== id));
        setSuccessMessage('تم حذف سجل المركبة نهائياً.');
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  // Clean whole table log
  const clearAllTableData = () => {
    setModalConfig({
      isOpen: true,
      title: 'حذف جميع البيانات',
      message: 'تحذير: هل تود مسح جميع لوحات السيارات المستخرجة وتصفير الجدول نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmText: 'نعم، امسح الجدول بالكامل',
      cancelText: 'إلغاء الحذف',
      isWarning: true,
      onConfirm: () => {
        setRecords([]);
        setSuccessMessage('تم مسح جميع بيانات جدول اللوحات بالكامل.');
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  // Delete records belonging to a certain audio file
  const deleteRecordsByFileName = (fileName: string) => {
    setModalConfig({
      isOpen: true,
      title: 'حذف دفعة لوحات كاملة',
      message: `هل أنت متأكد من مسح جميع اللوحات المستخرجة من ملف التسجيل "${fileName}" من الجدول؟ يمكنك بعد ذلك تحميل ملف جديد بكل سهولة من غير لخبطة.`,
      confirmText: 'نعم، احذف اللوحات',
      cancelText: 'إلغاء',
      isWarning: true,
      onConfirm: () => {
        setRecords((prev) => prev.filter((r) => r.audioName !== fileName));
        if (selectedAudioFileFilter === fileName) {
          setSelectedAudioFileFilter('all');
        }
        setSuccessMessage(`تم مسح لوحات ملف التسجيل "${fileName}" بنجاح.`);
        setModalConfig((prev) => ({ ...prev, isOpen: false }));
      }
    });
  };

  // Quick Action: Copy plate formatted table as formatted plain text representation
  const copyFormattedTxtToClipboard = () => {
    if (records.length === 0) {
      setErrorMessage('الجدول فارغ تماماً لتتمكن من نسخه.');
      return;
    }
    let text = 'اللوحة\tالنوع\tالتفاصيل\r\n';
    records.forEach((r) => {
      text += `${r.plate}\t${r.type}\t${r.transcript}\r\n`;
    });
    navigator.clipboard.writeText(text);
    setSuccessMessage('تم نسخ بيانات الجدول بنجاح في الحافظة!');
  };

  // Statistics calculation
  const distinctVehicleTypesCount = new Set(records.map((r) => r.type)).size;
  const invalidPlatesCount = records.filter(
    (r) => r.plate.replace(/[0-9]/g, '').length !== 3 || r.plate.replace(/[^0-9]/g, '').length !== 4 || !validatePlateLetters(r.plate).isValid
  ).length;

  // Unique files lists
  const uniqueAudioFiles: string[] = Array.from(new Set(records.map((r) => r.audioName).filter(Boolean))) as string[];

  // Search filter implementation
  const filteredRecords = records.filter((rec) => {
    const matchesFile = selectedAudioFileFilter === 'all' || rec.audioName === selectedAudioFileFilter;
    if (!matchesFile) return false;

    const matchesSearch =
      rec.plate.includes(searchQuery) ||
      rec.type.includes(searchQuery) ||
      rec.transcript.includes(searchQuery);

    const isFormatInvalid =
      rec.plate.replace(/[0-9]/g, '').length !== 3 ||
      rec.plate.replace(/[^0-9]/g, '').length !== 4 ||
      !validatePlateLetters(rec.plate).isValid;

    if (viewMode === 'valid') return matchesSearch && !isFormatInvalid;
    if (viewMode === 'invalid') return matchesSearch && isFormatInvalid;
    return matchesSearch;
  });

  // Last sound processed title
  const activeProcessingTitle = preparedAudio?.fileName || (records[0] ? records[0].audioName : 'لم يتم تحميل أي ملف حالياً');

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-between font-sans selection:bg-emerald-100 selection:text-emerald-900" dir="rtl">
      
      {/* Top Header Navbar polished to match theme precisely */}
      <nav className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 lg:px-8 shrink-0 shadow-sm sticky top-0 z-40">
        <div className="flex items-center gap-3">
          {/* Elegant emerald badge placeholder */}
          <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center text-white font-extrabold text-xl shadow-inner select-none tracking-wider">
            م
          </div>
          <div>
            <h1 className="text-[17px] font-bold text-slate-800 leading-snug flex items-center gap-2">
              نظام تفريغ اللوحات السعودي الذكي
              <span className="hidden sm:inline-block text-[9.5px] bg-[#f0fdf4] text-emerald-800 border border-emerald-100 font-bold px-2 py-0.5 rounded-full">الذكاء الاصطناعي التوليدي</span>
            </h1>
            <p className="text-[11px] text-slate-500 leading-tight">منظومة مبتكرة لتحويل تسجيلات الصوت المرورية إلى بيانات Excel</p>
          </div>
        </div>

        {/* Info badging & exports for layout polish */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1 bg-[#f0fdf4] text-emerald-700 rounded-full border border-emerald-100">
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse"></span>
            <span className="text-[11px] font-bold">متصل بالخادم الذكي</span>
          </div>
          {records.length > 0 && (
            <button
              onClick={() => exportToExcelCSV(records)}
              className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              تصدير شيت Excel
            </button>
          )}
        </div>
      </nav>

      {/* Main Container Dashboard */}
      <main className="max-w-7xl w-full mx-auto px-4 lg:px-8 py-6 flex-grow flex flex-col gap-6">
        
        {/* Active Audio Wave Visualizer Card (Theme highlight) */}
        <div className="bg-slate-900 rounded-2xl p-5 md:p-6 min-h-[160px] flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden shadow-md">
          {/* Soundwave backgrounds */}
          <div className="absolute inset-0 opacity-10 pointer-events-none">
            <div className="h-full w-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500 via-transparent to-transparent"></div>
          </div>

          <div className="z-10 flex flex-col justify-between h-full">
            <div>
              <span className="text-emerald-400 text-[10.5px] font-extrabold tracking-widest uppercase flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                حالة الاتصال والتحليل المباشر (Active Analysis Engine)
              </span>
              <h2 className="text-white text-lg md:text-xl font-bold mt-1.5 tracking-tight flex items-center gap-2">
                {isProcessing ? 'جاري قراءة واستخراج الحروف والأرقام...' : 'مُستمع لوحات المرور السعودية'}
              </h2>
            </div>
            
            <div className="mt-4 text-xs text-slate-400 flex items-center gap-2">
              <span className="font-bold text-slate-300">الملف الفعال:</span>
              <span className="font-mono bg-white/10 px-2 py-0.5 rounded text-[11px] text-emerald-300 max-w-[240px] truncate" dir="ltr">
                {activeProcessingTitle}
              </span>
            </div>
          </div>

          {/* Interactive animated wave visualizer */}
          <div className="flex items-end justify-center gap-1 shrink-0 h-16 min-w-[200px] z-10 px-2 bg-slate-950/40 rounded-xl py-3 border border-white/5">
            {/* Wave heights list */}
            {[
              { h: 'h-4', delay: '0s' },
              { h: 'h-8', delay: '0.1s' },
              { h: 'h-11', delay: '0.3s' },
              { h: 'h-6', delay: '0.15s' },
              { h: 'h-14', delay: '0.4s' },
              { h: 'h-10', delay: '0.2s' },
              { h: 'h-16', delay: '0.5s' },
              { h: 'h-12', delay: '0.3s' },
              { h: 'h-7', delay: '0.25s' },
              { h: 'h-13', delay: '0.35s' },
              { h: 'h-5', delay: '0.45s' },
              { h: 'h-9', delay: '0.1s' },
              { h: 'h-15', delay: '0.6s' }
            ].map((item, index) => (
              <span
                key={index}
                className={`w-1 rounded-full ${isProcessing ? 'bg-emerald-400' : 'bg-emerald-600/60'} ${item.h}`}
                style={{
                  animationName: isProcessing ? 'waveGrow' : 'none',
                  animationDuration: '1s',
                  animationTimingFunction: 'ease-in-out',
                  animationIterationCount: 'infinite',
                  animationDelay: item.delay,
                  transformOrigin: 'bottom'
                }}
              />
            ))}
          </div>
        </div>

        {/* System Error & Success Alerts */}
        <AnimatePresence mode="popLayout">
          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-4.5 flex items-start gap-3 shadow-xs"
              id="system-error-banner"
            >
              <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-grow">
                <h4 className="font-bold text-xs text-rose-900">تنويه أثناء عملية الاستماع</h4>
                <p className="text-[11.5px] text-rose-700 mt-0.5 leading-relaxed font-semibold">{errorMessage}</p>
              </div>
            </motion.div>
          )}

          {successMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-emerald-50 border border-emerald-200/90 text-emerald-900 rounded-xl p-3.5 flex items-center gap-3 shadow-xs"
              id="system-success-banner"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs font-semibold text-emerald-850 leading-relaxed">{successMessage}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dashboard Workspace Layout columns (Left: Inputs, Right: Excel interactive log) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Left Column: Recording Inputs & Official instructions */}
          <div className="space-y-6 lg:col-span-1">
            
            {/* Box 1: AI Recorder & uploader container with professional borders */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-zinc-100">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  لوحة استلام التسجيلات الصوتية
                </span>
                {preparedAudio && (
                  <button
                    onClick={() => setPreparedAudio(null)}
                    className="text-[10px] font-bold text-rose-650 hover:text-rose-850 bg-rose-50 px-2 py-1 rounded transition-colors"
                  >
                    إلغاء الملف
                  </button>
                )}
              </div>

              <AudioRecorderAndUploader
                onAudioReady={handleAudioReady}
                isProcessing={isProcessing}
              />

              {/* Extraction Trigger Panel */}
              <AnimatePresence>
                {preparedAudio && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 bg-slate-900 border border-slate-950 rounded-xl p-4.5 text-white shadow-xs relative overflow-hidden"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="p-2 bg-emerald-950 text-emerald-400 rounded-lg">
                        <FileAudio className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-emerald-200">مستعد للـتـفريـغ مجهّز</h4>
                        <p className="text-[10.5px] text-slate-300 truncate max-w-[180px]" dir="ltr">
                          {preparedAudio.fileName}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={extractPlatesFromAudio}
                      disabled={isProcessing}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-lg text-[11px] transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                      type="button"
                    >
                      {isProcessing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          جاري قراءة لوحة السيارة بالذكاء الاصطناعي...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-emerald-250" />
                          تفريغ اللوحات من المقطع الصوتي
                        </>
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Box 2: Saudi Plates Official Approved Letters Help Guide with elegant styling */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-3 pb-2 border-b border-slate-100">
                <HelpCircle className="w-4 h-4 text-emerald-600" />
                شروط وبنية اللوحات المقبولة
              </h3>

              <div className="space-y-3.5 text-xs leading-relaxed">
                <div>
                  <span className="font-bold text-slate-700 block mb-1">بنية اللوحة المعتمدة:</span>
                  <p className="text-slate-500 text-[11px]">
                    تتكون اللوحة السعودية من <span className="font-bold text-slate-800">7 قيم متصلة بالكامل</span>: ثلاث حروف متبوعة بأربعة أرقام مباشرة (مثال: <code className="font-mono bg-slate-100 border border-slate-200 text-slate-850 px-1 py-0.5 rounded font-bold">حكا9053</code>)، بدون مسافات أو فواصل على الإطلاق لسهولة عمل شيت الإكسل.
                  </p>
                </div>

                <div>
                  <span className="font-bold text-slate-700 block mb-1">الحروف المرورية المعتمدة في اللوحات (17 حرف):</span>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {USER_EXPLICIT_LETTERS.map((ltr) => (
                      <span
                        key={ltr}
                        className="w-6 h-6 bg-slate-50 text-slate-800 font-bold flex items-center justify-center rounded border border-slate-200 hover:bg-emerald-50 hover:border-emerald-200 transition-colors text-[11px]"
                        title="حروف معتمدة"
                      >
                        {ltr}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2">
                    * يقوم النظام بتجاهل الفواصل وتصحيح الحروف والهمزات المدخلة ومطابقتها لهذه السلسلة المعتمدة للسيارات السعودية.
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-100">
                  <span className="font-bold text-slate-800 block mb-1.5">الأنواع المدعومة للمركبات:</span>
                  <div className="flex flex-wrap gap-1">
                    {VEHICLE_TYPES.filter((t, i, a) => a.indexOf(t) === i).map((t) => (
                      <span
                        key={t}
                        className="text-[10px] bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded border border-slate-200"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Spreadsheet workspace with professional table styling */}
          <div className="lg:col-span-2 space-y-4">
            
            {/* Filter and Tab Controller tool view */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
              
              {/* Tab filters */}
              <div className="flex items-center bg-slate-100 rounded-lg p-1 w-full sm:w-auto">
                <button
                  onClick={() => setViewMode('all')}
                  className={`flex-grow sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-md transition-all ${
                    viewMode === 'all'
                      ? 'bg-white text-slate-800 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  جميع اللوحات ({records.length})
                </button>
                <button
                  onClick={() => setViewMode('valid')}
                  className={`flex-grow sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-md transition-all ${
                    viewMode === 'valid'
                      ? 'bg-white text-slate-800 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  مطابقة للمواصفات
                </button>
                <button
                  onClick={() => setViewMode('invalid')}
                  className={`flex-grow sm:flex-none px-3.5 py-1.5 text-xs font-bold rounded-md transition-all ${
                    viewMode === 'invalid'
                      ? 'bg-white text-rose-650 shadow-xs border border-rose-100'
                      : 'text-slate-500 hover:text-rose-500'
                  }`}
                >
                  تحتاج تعديل ({invalidPlatesCount})
                </button>
              </div>

              {/* Search tool overlay */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="ابحث عن رقم لوحة أو نوع سيارة..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs font-bold pr-9 pl-3 py-2 bg-slate-50 border border-slate-250 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-400 focus:bg-white text-slate-800 text-right transition-all"
                />
              </div>

            </div>

            {/* Batch / File management list view */}
            {uniqueAudioFiles.length > 0 && (
              <div className="bg-white border border-slate-250 rounded-xl p-4 shadow-xs flex flex-col gap-2.5">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  📂 التحكم والإفراغ بالدفعات المرفوعة (تصفحة سريعة أو حذف ملف مفرغ):
                </span>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => setSelectedAudioFileFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                      selectedAudioFileFilter === 'all'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                    }`}
                  >
                    عرض الكل ({records.length})
                  </button>
                  {uniqueAudioFiles.map((fileName) => {
                    const fileRecordsCount = records.filter(r => r.audioName === fileName).length;
                    return (
                      <div
                        key={fileName}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold transition-all border ${
                          selectedAudioFileFilter === fileName
                            ? 'bg-slate-800 text-slate-50 border-slate-800 shadow-xs'
                            : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <button
                          onClick={() => setSelectedAudioFileFilter(fileName)}
                          className="hover:underline text-right truncate max-w-[220px] font-bold cursor-pointer"
                          title="تصفية الجدول لهذا الملف"
                          dir="ltr"
                        >
                          {fileName}
                        </button>
                        <span className="bg-white/90 text-slate-900 border border-slate-200/55 px-1.5 py-0.2 rounded-full text-[10px] font-bold">
                          {fileRecordsCount}
                        </span>
                        <button
                          onClick={() => deleteRecordsByFileName(fileName)}
                          className="hover:text-rose-600 text-slate-400 p-0.5 rounded cursor-pointer transition-colors"
                          title="حذف جميع لوحات هذا الملف من الجدول لعدم اللخبطة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Excel tool panel banner */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowManualForm(!showManualForm)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-lg flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                  type="button"
                >
                  <Plus className="w-3.5 h-3.5" />
                  إضافة لوحة يدوياً للجدول
                </button>
              </div>

              {/* Spread sheet operations */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => exportToExcelCSV(records)}
                  disabled={records.length === 0}
                  className="flex-grow sm:flex-none bg-slate-805 hover:bg-slate-900 bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all shadow-xs disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                  type="button"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  تحميل شيت Excel (CSV)
                </button>
                <button
                  onClick={copyFormattedTxtToClipboard}
                  disabled={records.length === 0}
                  className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs px-3 py-2 rounded-lg cursor-pointer transition-colors flex items-center gap-1"
                  type="button"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  نسخ الجدول
                </button>
                <button
                  onClick={clearAllTableData}
                  disabled={records.length === 0}
                  className="p-2 bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                  type="button"
                  title="مسح الجدول"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Manual Form inline drop animation */}
            <AnimatePresence>
              {showManualForm && (
                <motion.form
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  onSubmit={addNewRecordManually}
                  className="bg-white border border-slate-200 p-5 rounded-xl shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-800">إضافة لوحة جديدة يدوياً للمصفوفة</span>
                    <button type="button" onClick={() => setShowManualForm(false)} className="text-slate-400 hover:text-slate-650">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">اللوحة (3 حروف + 4 أرقام بدون فواصل):</label>
                      <input
                        type="text"
                        placeholder="مثال: حكا9053"
                        value={newPlate}
                        onChange={(e) => setNewPlate(e.target.value)}
                        className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-lg text-center font-mono focus:ring-1 focus:ring-emerald-605 focus:border-emerald-600 focus:outline-none bg-slate-50 focus:bg-white transition-all"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع السيارة المذكورة:</label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value)}
                        className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none"
                      >
                        <option value="">(لم يتم ذكر النوع - حقل فارغ)</option>
                        {VEHICLE_TYPES.filter((t, i, a) => a.indexOf(t) === i).map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowManualForm(false)}
                      className="px-4 py-1.5 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs rounded-lg"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-xs"
                    >
                      أضف للجدول
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Spreadsheet Table Container styled specifically with Professional Polish aesthetics */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col">
              
              {/* Header metadata label */}
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 flex justify-between items-center text-xs font-bold text-slate-700">
                <span>مخرجات البيانات الذكية (تنسيق Excel)</span>
                <div className="flex items-center gap-2 font-normal">
                  <span className="px-2.5 py-0.5 bg-white border border-slate-200 rounded text-slate-500">
                    عدد الصفوف المفرغة: <strong className="font-extrabold text-slate-800">{filteredRecords.length}</strong>
                  </span>
                </div>
              </div>

              {/* Spreadsheet body */}
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-550 bg-slate-50/70 text-slate-500 uppercase font-bold tracking-wider border-b border-slate-200">
                      <th className="px-6 py-3 border-l border-slate-100">عمود اللوحة المستخرجة (Plate)</th>
                      <th className="px-6 py-3 border-l border-slate-100">نوع المركبة (Vehicle Type)</th>
                      <th className="px-6 py-3 border-l border-slate-100 hidden md:table-cell">التفريغ النصي السياقي</th>
                      <th className="px-6 py-3 border-l border-slate-100 text-center">الثقة %</th>
                      <th className="px-6 py-3 border-l border-slate-100 hidden sm:table-cell text-left">تاريخ المعالجة</th>
                      <th className="px-6 py-3 text-center">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <AnimatePresence initial={false}>
                      {filteredRecords.length > 0 ? (
                        filteredRecords.map((record, index) => {
                          const isEditing = editingId === record.id;
                          return (
                            <motion.tr
                              key={record.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.1 }}
                              className={`border-b border-slate-100 hover:bg-slate-50/80 transition-colors ${index % 2 === 1 ? 'bg-slate-50/20' : ''}`}
                            >
                              
                              {/* 1. License Plate Badge wrapper */}
                              <td className="px-6 py-3.5 font-mono font-bold border-l border-slate-100 min-w-[170px]">
                                {isEditing ? (
                                  <div className="flex flex-col gap-1 max-w-[140px]">
                                    <input
                                      type="text"
                                      value={editPlate}
                                      onChange={(e) => setEditPlate(e.target.value)}
                                      className="px-2 py-1 bg-white border border-slate-300 rounded text-center text-xs font-mono font-bold focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                                    />
                                    <span className="text-[9px] text-slate-400 font-normal">الحروف ثم الأرقام متصلة</span>
                                  </div>
                                ) : (
                                  <SaudiPlateBadge plate={record.plate} />
                                )}
                              </td>

                              {/* 2. Vehicle Category status */}
                              <td className="px-6 py-3.5 font-bold border-l border-slate-100">
                                {isEditing ? (
                                  <select
                                    value={editType}
                                    onChange={(e) => setEditType(e.target.value)}
                                    className="px-2 py-1 bg-white border border-slate-300 rounded text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                                  >
                                    <option value="">(فارغ - لم يُذكر)</option>
                                    {VEHICLE_TYPES.filter((t, i, a) => a.indexOf(t) === i).map((t) => (
                                      <option key={t} value={t}>{t}</option>
                                    ))}
                                    <option value="أخرى">أخرى</option>
                                  </select>
                                ) : (
                                  record.type ? (
                                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                      record.type === 'ملاكي' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                                      record.type === 'دينا' ? 'bg-amber-50 text-amber-800 border border-amber-100' :
                                      record.type === 'تريلا' ? 'bg-orange-50 text-orange-850 border border-orange-100' :
                                      record.type === 'ونيت' ? 'bg-purple-50 text-purple-750 border border-purple-100' :
                                      record.type === 'نقل' ? 'bg-blue-50 text-blue-700 border border-blue-100' :
                                      'bg-slate-100 text-slate-700 border border-slate-205'
                                    }`}>
                                      {record.type}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 italic font-semibold text-[11px]">- (غير مذكور)</span>
                                  )
                                )}
                              </td>

                              {/* 3. Transcription segment context text */}
                              <td className="px-6 py-3.5 text-slate-500 max-w-[200px] truncate border-l border-slate-100 hidden md:table-cell" title={record.transcript}>
                                {record.transcript}
                              </td>

                              {/* 4. Extraction Confidence factor */}
                              <td className="px-6 py-3.5 text-center border-l border-slate-100 font-bold">
                                <span className={
                                  record.confidence >= 0.85 ? 'text-emerald-600' :
                                  record.confidence >= 0.6 ? 'text-amber-600' : 'text-rose-500'
                                }>
                                  {Math.round(record.confidence * 100)}%
                                </span>
                              </td>

                              {/* 5. Process date label */}
                              <td className="px-6 py-3.5 text-slate-400 text-[10px] font-medium border-l border-slate-100 hidden sm:table-cell text-left" dir="ltr">
                                {record.timestamp}
                              </td>

                              {/* 6. Inline action handlers */}
                              <td className="px-6 py-3.5 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  {isEditing ? (
                                    <>
                                      <button
                                        onClick={() => saveRowEdit(record.id)}
                                        className="p-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                        title="تأكيد وحفظ"
                                      >
                                        <Check className="w-3 h-3" />
                                        تأكيد
                                      </button>
                                      <button
                                        onClick={cancelEditing}
                                        className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-medium flex items-center gap-0.5 cursor-pointer"
                                        title="إلغاء"
                                      >
                                        <X className="w-3 h-3" />
                                        إلغاء
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button
                                        onClick={() => startEditing(record)}
                                        className="p-1.5 bg-slate-50 text-slate-600 hover:bg-slate-200 hover:text-slate-900 rounded transition-colors cursor-pointer"
                                        title="تعديل الصف"
                                      >
                                        <Edit2 className="w-3 h-3" />
                                      </button>
                                      <button
                                        onClick={() => deleteRecord(record.id)}
                                        className="p-1.5 bg-rose-50 text-rose-650 hover:bg-rose-100 rounded transition-colors cursor-pointer"
                                        title="حذف الصف"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>

                            </motion.tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                            <div className="flex flex-col items-center justify-center">
                              <FolderOpen className="w-10 h-10 text-slate-300 mb-2" />
                              <p className="text-slate-500 font-bold text-xs">لا توجد لوحات سيارات سعودية مفرغة في الجدول حالياً.</p>
                              <p className="text-[10.5px] text-slate-400 mt-1">يرجى رفع ملف تسجيل صوتي سعودي يحتوي على نطق اللوحة بوضوح مثل (ح ك ا تسعة صفر خمسة ثلاثة) ليتم تفريغها فوراً بالذكاء الاصطناعي.</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            </div>

          </div>

        </div>

      </main>

      {/* Footer matching exactly design parameters */}
      <footer className="h-14 bg-slate-100 border-t border-slate-200 flex items-center px-6 lg:px-8 text-[11px] text-slate-500 justify-between shrink-0 select-none mt-12">
        <div className="font-medium text-slate-600">نظام معتمد حسب معايير لوحات المركبات السعودية | الحروف المعتمدة: د ح ه ع ق ص س ي ب ل ا ن م ك ط و ر</div>
        <div className="font-bold">إصدار v2.4.0 • جميع الحقوق محفوظة 2026</div>
      </footer>

      {/* Reusable, Sandy-IFrame Safe Custom Modal */}
      <AnimatePresence>
        {modalConfig.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            />

            {/* Modal Container */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', duration: 0.3 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-200/90 max-w-sm w-full p-5 z-10 text-right overflow-hidden relative"
              dir="rtl"
            >
              <div className="flex items-start gap-3">
                <div className={`p-2.5 rounded-full shrink-0 ${
                  modalConfig.isWarning ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-slate-50 text-slate-600 border border-slate-100'
                }`}>
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="flex-grow">
                  <h3 className="text-xs font-extrabold text-slate-900">{modalConfig.title}</h3>
                  <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed font-semibold">
                    {modalConfig.message}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 mt-5 pt-3.5 border-t border-slate-100">
                <button
                  onClick={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
                  className="px-3 py-2 hover:bg-slate-50 text-slate-500 text-[11px] font-bold rounded-lg transition-colors cursor-pointer border border-slate-100"
                  type="button"
                >
                  {modalConfig.cancelText || 'تراجع'}
                </button>
                <button
                  onClick={modalConfig.onConfirm}
                  className={`px-3 py-2 text-white text-[11px] font-bold rounded-lg shadow-xs transition-colors cursor-pointer ${
                    modalConfig.isWarning ? 'bg-rose-600 hover:bg-rose-700' : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                  type="button"
                >
                  {modalConfig.confirmText || 'تأكيد'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
