/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { UploadCloud, Trash2, Play, Pause, FileAudio } from 'lucide-react';

interface AudioRecorderAndUploaderProps {
  onAudioReady: (base64Audio: string, mimeType: string, fileName: string) => void;
  isProcessing: boolean;
}

export default function AudioRecorderAndUploader({ onAudioReady, isProcessing }: AudioRecorderAndUploaderProps) {
  // States for Uploading
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  // Audio Playback
  const [isPlaying, setIsPlaying] = useState(false);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  // Update playback state on ended
  useEffect(() => {
    const audio = audioPlayerRef.current;
    if (audio) {
      const handleEnded = () => setIsPlaying(false);
      audio.addEventListener('ended', handleEnded);
      return () => audio.removeEventListener('ended', handleEnded);
    }
  }, [audioUrl]);

  // File to base64 converter helper
  const convertToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // Upload Logic (Drag and Drop)
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processUploadedFile = async (file: File) => {
    if (!file.type.startsWith('audio/')) {
      alert('يرجى رفع ملف صوتي صالح فقط (مثل MP3, WAV, M4A, WEBM, AMR).');
      return;
    }
    setUploadedFile(file);
    setAudioUrl(URL.createObjectURL(file));

    // Convert to base64
    const base64 = await convertToBase64(file);
    onAudioReady(base64, file.type, file.name);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processUploadedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await processUploadedFile(e.target.files[0]);
    }
  };

  // Audio Playback
  const togglePlayAudio = () => {
    if (!audioPlayerRef.current || !audioUrl) return;

    if (isPlaying) {
      audioPlayerRef.current.pause();
      setIsPlaying(false);
    } else {
      audioPlayerRef.current.play();
      setIsPlaying(true);
    }
  };

  const clearCurrent = () => {
    setAudioUrl(null);
    setUploadedFile(null);
    setIsPlaying(false);
    onAudioReady('', '', '');
  };

  return (
    <div className="w-full bg-white rounded-2xl border border-zinc-200/85 p-5 shadow-xs font-sans text-right" dir="rtl">
      <div className="mb-4">
        <h3 className="text-xs font-bold text-slate-800">تحميل التسجيلات الصوتية للمركبات</h3>
        <p className="text-[10.5px] text-slate-400 mt-0.5">يمكنك رفع ملفات البلاغات الصوتية لتفريغ محتواها الذكي مباشرة</p>
      </div>

      <div className="min-h-[160px] flex flex-col justify-center items-center">
        {/* File Upload Zone */}
        <div
          className={`w-full border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-all ${
            dragActive
              ? 'border-emerald-500 bg-emerald-50/50 scale-[0.99]'
              : 'border-zinc-350 border-slate-200 hover:border-slate-350 bg-slate-50/40'
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            type="file"
            id="file-upload-input"
            className="hidden"
            accept="audio/*"
            onChange={handleFileInput}
            disabled={isProcessing}
          />

          {!uploadedFile ? (
            <label
              htmlFor="file-upload-input"
              className="flex flex-col items-center cursor-pointer text-center w-full"
            >
              <div className="p-3 bg-zinc-100 rounded-full mb-2.5 text-zinc-650 shadow-xs transition-colors hover:bg-emerald-50 hover:text-emerald-700">
                <UploadCloud className="w-7 h-7" />
              </div>
              <p className="text-slate-800 font-bold text-[12px] mb-0.5">
                اسحب ملف تسجيل الصوت وأفلته هنا
              </p>
              <p className="text-zinc-500 text-[10px] mb-2.5">
                أو انقر هنا لاختيار الملف من جهازك مباشرة
              </p>
              <span className="text-[9.5px] text-zinc-400 font-semibold bg-zinc-100 px-2.5 py-0.5 rounded">
                يسحب ويقرأ صيغ MP3, WAV, WEBM, M4A, AMR حتى 50 ميجا
              </span>
            </label>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center w-full"
            >
              <div className="p-2.5 bg-emerald-50 rounded-full mb-2 text-emerald-600 border border-emerald-100">
                <FileAudio className="w-6 h-6" />
              </div>
              <p className="text-slate-900 font-bold text-xs max-w-md truncate mb-0.5" dir="ltr">
                {uploadedFile.name}
              </p>
              <p className="text-zinc-400 text-[10px] mb-3">
                الحجم: {(uploadedFile.size / (1024 * 1024)).toFixed(2)} ميجابايت
              </p>

              {/* Micro audio player controllers */}
              <div className="flex items-center gap-2">
                <button
                  onClick={togglePlayAudio}
                  className="p-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-xs transition-all flex items-center justify-center cursor-pointer"
                  type="button"
                  title="تشغيل / إيقاف مؤقت"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={clearCurrent}
                  className="p-2 bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 rounded-full transition-all flex items-center justify-center cursor-pointer"
                  type="button"
                  title="إلغاء وتفريغ"
                  disabled={isProcessing}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Hidden Audio Player */}
      {audioUrl && (
        <audio
          ref={audioPlayerRef}
          src={audioUrl}
          className="hidden"
          controls
        />
      )}
    </div>
  );
}
