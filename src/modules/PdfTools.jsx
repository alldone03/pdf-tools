import React, { useState } from 'react';
import Dropzone from '../components/Dropzone';
import { saveAs } from 'file-saver';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import JSZip from 'jszip';
import { Loader2, Download, Trash2 } from 'lucide-react';

import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const formatBytes = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
};

const applyGrayscale = (context, width, height) => {
    const imageData = context.getImageData(0, 0, width, height);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        data[i] = gray;
        data[i + 1] = gray;
        data[i + 2] = gray;
    }
    context.putImageData(imageData, 0, 0);
};

const canvasToJpegBytes = (canvas, qualityRatio) => new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
        if (!blob) {
            reject(new Error('Failed to encode page image as JPEG.'));
            return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
    }, 'image/jpeg', qualityRatio);
});

const PdfTools = () => {
    const [mode, setMode] = useState('img2pdf');
    const [files, setFiles] = useState([]);
    const [processing, setProcessing] = useState(false);
    const [compressQuality, setCompressQuality] = useState(60); // 1 to 100 (%)
    const [compressScale, setCompressScale] = useState(100); // 20 to 200 (% of 72 DPI)
    const [compressGrayscale, setCompressGrayscale] = useState(false);
    const [compressStats, setCompressStats] = useState(null);
    const [logs, setLogs] = useState([]);

    const addLog = (msg) => setLogs(prev => [...prev, msg]);

    const onDrop = (acceptedFiles) => {
        if (mode === 'img2pdf' && !acceptedFiles.every(f => f.type.startsWith('image/'))) {
            addLog("Error: Only images allowed for Image to PDF.");
            return;
        }
        if ((mode === 'pdf2img' || mode === 'compress') && !acceptedFiles.every(f => f.type === 'application/pdf')) {
            addLog("Error: Only PDF allowed.");
            return;
        }
        setFiles(prev => [...prev, ...acceptedFiles]);
        setCompressStats(null);
        addLog(`Added ${acceptedFiles.length} files.`);
    };

    const removeFile = (index) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
        setCompressStats(null);
    };

    const reset = () => {
        setFiles([]);
        setLogs([]);
        setCompressStats(null);
    }

    const runImg2Pdf = async () => {
        try {
            addLog("Creating PDF...");
            const pdfDoc = await PDFDocument.create();

            for (const file of files) {
                const buffer = await file.arrayBuffer();
                let img;
                if (file.type === 'image/jpeg') img = await pdfDoc.embedJpg(buffer);
                else if (file.type === 'image/png') img = await pdfDoc.embedPng(buffer);
                else {
                    addLog(`Skipping ${file.name} (unsupported format).`);
                    continue;
                }

                const page = pdfDoc.addPage([img.width, img.height]);
                page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
                addLog(`Added ${file.name}`);
            }

            const pdfBytes = await pdfDoc.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            saveAs(blob, 'combined.pdf');
            addLog("PDF Saved!");
        } catch (e) {
            addLog(`Error: ${e.message}`);
        }
    };

    const runPdf2Img = async () => {
        if (files.length === 0) return;
        setProcessing(true);
        const zip = new JSZip();

        for (const file of files) {
            try {
                addLog(`Processing ${file.name}...`);
                const arrayBuffer = await file.arrayBuffer();
                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
                const pdf = await loadingTask.promise;

                addLog(`PDF Loaded. Pages: ${pdf.numPages}`);

                const folder = zip.folder(file.name.replace('.pdf', ''));

                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const viewport = page.getViewport({ scale: 2.0 });
                    const canvas = document.createElement('canvas');
                    const context = canvas.getContext('2d');
                    canvas.height = viewport.height;
                    canvas.width = viewport.width;

                    await page.render({ canvasContext: context, viewport: viewport }).promise;

                    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
                    folder.file(`page_${i}.png`, blob);
                }
                addLog(`Added pages from ${file.name} to zip`);
            } catch (e) {
                addLog(`Error processing ${file.name}: ${e.message}`);
            }
        }

        addLog("Generating ZIP...");
        const content = await zip.generateAsync({ type: "blob" });
        saveAs(content, "pdf_images.zip");
        addLog("ZIP Saved!");
    };

    const runCompress = async () => {
        const renderScale = compressScale / 100;
        const qualityRatio = compressQuality / 100;
        let totalOriginalBytes = 0;
        let totalCompressedBytes = 0;

        for (const file of files) {
            let pdf = null;
            try {
                addLog(`Compressing ${file.name} (Quality: ${compressQuality}%, Scale: ${renderScale.toFixed(2)}x${compressGrayscale ? ', Grayscale' : ''})...`);
                const arrayBuffer = await file.arrayBuffer();
                const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
                pdf = await loadingTask.promise;

                const newPdf = await PDFDocument.create();

                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const baseViewport = page.getViewport({ scale: 1.0 });
                    const renderViewport = page.getViewport({ scale: renderScale });

                    const canvas = document.createElement('canvas');
                    const context = canvas.getContext('2d', { willReadFrequently: compressGrayscale });
                    canvas.width = Math.max(1, Math.floor(renderViewport.width));
                    canvas.height = Math.max(1, Math.floor(renderViewport.height));

                    // Fill white background so transparent PDF regions don't turn black in JPEG
                    context.fillStyle = '#ffffff';
                    context.fillRect(0, 0, canvas.width, canvas.height);

                    await page.render({ canvasContext: context, viewport: renderViewport }).promise;

                    if (compressGrayscale) {
                        applyGrayscale(context, canvas.width, canvas.height);
                    }

                    const jpegBytes = await canvasToJpegBytes(canvas, qualityRatio);
                    const jpegImage = await newPdf.embedJpg(jpegBytes);

                    // Preserve original PDF page dimensions while embedding downscaled/compressed image
                    const newPage = newPdf.addPage([baseViewport.width, baseViewport.height]);
                    newPage.drawImage(jpegImage, {
                        x: 0,
                        y: 0,
                        width: baseViewport.width,
                        height: baseViewport.height
                    });

                    page.cleanup();
                    canvas.width = 0;
                    canvas.height = 0;
                }

                const pdfBytes = await newPdf.save({ useObjectStreams: true });
                const compressedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

                totalOriginalBytes += file.size;
                totalCompressedBytes += compressedBlob.size;

                const diffPct = file.size > 0
                    ? Math.round(((compressedBlob.size - file.size) / file.size) * 100)
                    : 0;
                const diffLabel = diffPct <= 0 ? `${diffPct}%` : `+${diffPct}%`;
                addLog(`Done ${file.name}: ${formatBytes(file.size)} -> ${formatBytes(compressedBlob.size)} (${diffLabel})`);

                if (compressedBlob.size >= file.size) {
                    addLog("Tip: Lower Quality or Resolution Scale for an even smaller file.");
                }

                saveAs(compressedBlob, `${file.name.replace(/\.pdf$/i, '')}_compressed.pdf`);
            } catch (e) {
                addLog(`Error: ${e.message}`);
            } finally {
                if (pdf) {
                    await pdf.destroy();
                }
            }
        }

        if (totalOriginalBytes > 0) {
            setCompressStats({
                originalBytes: totalOriginalBytes,
                compressedBytes: totalCompressedBytes,
            });
        }
    };

    const handleProcess = async () => {
        if (files.length === 0) return;
        setProcessing(true);

        if (mode === 'img2pdf') await runImg2Pdf();
        if (mode === 'pdf2img') await runPdf2Img();
        if (mode === 'compress') await runCompress();

        setProcessing(false);
    };

    return (
        <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-800">PDF Tools</h2>
                <div className="flex bg-slate-200 p-1 rounded-lg overflow-x-auto max-w-full">
                    {['img2pdf', 'pdf2img', 'compress'].map((m) => (
                        <button
                            key={m}
                            onClick={() => { setMode(m); reset(); }}
                            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-md text-xs sm:text-sm font-medium capitalize whitespace-nowrap transition-all ${mode === m ? 'bg-white text-blue-600 shadow-sm font-semibold' : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            {m.replace('2', ' to ')}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
                <div className="lg:col-span-2 space-y-6">
                    <Dropzone
                        onDrop={onDrop}
                        accept={mode === 'img2pdf' ? { 'image/*': [] } : { 'application/pdf': [] }}
                    />

                    {files.length > 0 && (
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                                <span className="font-medium text-slate-700">
                                    {files.length} Files Selected ({formatBytes(files.reduce((sum, f) => sum + (f.size || 0), 0))})
                                </span>
                                <button onClick={() => { setFiles([]); setCompressStats(null); }} className="text-red-500 text-xs hover:underline">Clear All</button>
                            </div>
                            <ul className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                                {files.map((file, i) => (
                                    <li key={i} className="px-4 py-2 flex justify-between items-center gap-2 text-sm">
                                        <span className="truncate text-slate-600">{file.name}</span>
                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-xs font-mono text-slate-400">{formatBytes(file.size)}</span>
                                            <button onClick={() => removeFile(i)} className="text-slate-400 hover:text-red-500">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>

                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                        <h3 className="font-bold text-slate-800 mb-4 capitalize">Actions</h3>

                        {mode === 'compress' && (
                            <div className="mb-6 space-y-5">
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Presets</label>
                                    <div className="grid grid-cols-3 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => { setCompressQuality(10); setCompressScale(50); }}
                                            className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-all ${compressQuality <= 15 && compressScale <= 60 ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
                                        >
                                            Smallest
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setCompressQuality(60); setCompressScale(100); }}
                                            className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-all ${compressQuality === 60 && compressScale === 100 ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
                                        >
                                            Balanced
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => { setCompressQuality(85); setCompressScale(150); }}
                                            className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-all ${compressQuality >= 80 && compressScale >= 140 ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}
                                        >
                                            High
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-sm font-medium text-slate-700">Compression Quality</label>
                                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs font-bold">{compressQuality}%</span>
                                    </div>
                                    <input
                                        type="range" min="1" max="100" step="1"
                                        value={compressQuality}
                                        onChange={(e) => setCompressQuality(parseInt(e.target.value, 10))}
                                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                                    />
                                    <div className="flex justify-between text-xs text-slate-400 mt-1">
                                        <span>1% (Smallest)</span>
                                        <span>100% (Best Quality)</span>
                                    </div>
                                </div>

                                <div>
                                    <div className="flex justify-between items-center mb-2">
                                        <label className="text-sm font-medium text-slate-700">Resolution Scale</label>
                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs font-mono font-semibold">
                                            {(compressScale / 100).toFixed(2)}x ({Math.round((compressScale / 100) * 72)} DPI)
                                        </span>
                                    </div>
                                    <input
                                        type="range" min="20" max="200" step="5"
                                        value={compressScale}
                                        onChange={(e) => setCompressScale(parseInt(e.target.value, 10))}
                                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                                    />
                                    <div className="flex justify-between text-xs text-slate-400 mt-1">
                                        <span>0.2x (Tiny)</span>
                                        <span>1.0x (Standard)</span>
                                        <span>2.0x (Sharp)</span>
                                    </div>
                                </div>

                                <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={compressGrayscale}
                                        onChange={(e) => setCompressGrayscale(e.target.checked)}
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <span>Grayscale (smaller document size)</span>
                                </label>

                                {compressStats && (
                                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                                        <div className="flex justify-between text-slate-600">
                                            <span>Original:</span>
                                            <span className="font-mono font-medium">{formatBytes(compressStats.originalBytes)}</span>
                                        </div>
                                        <div className="flex justify-between text-slate-800 font-semibold">
                                            <span>Compressed:</span>
                                            <span className="font-mono text-blue-600">{formatBytes(compressStats.compressedBytes)}</span>
                                        </div>
                                        <div className="flex justify-between pt-1 border-t border-slate-200">
                                            <span className="text-slate-500">Saved:</span>
                                            <span className={`font-bold ${compressStats.compressedBytes <= compressStats.originalBytes ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                {compressStats.compressedBytes <= compressStats.originalBytes ? 'Reduced ' : 'Increased '}
                                                {Math.abs(Math.round(((compressStats.compressedBytes - compressStats.originalBytes) / compressStats.originalBytes) * 100))}%
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <p className="text-sm text-slate-500 mb-4">
                            {mode === 'img2pdf' && "Combine all selected images into one PDF."}
                            {mode === 'pdf2img' && "Save pages as images (ZIP archive)."}
                            {mode === 'compress' && "Re-encode PDF to reduce file size."}
                        </p>

                        <button
                            onClick={handleProcess}
                            disabled={processing || files.length === 0}
                            className="w-full mt-6 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white py-3 rounded-lg font-medium flex justify-center items-center transition-all"
                        >
                            {processing ? <Loader2 className="animate-spin mr-2" /> : <Download className="mr-2" />}
                            {processing ? 'Processing...' : 'Run'}
                        </button>
                    </div>

                    {logs.length > 0 && (
                        <div className="bg-slate-900 text-slate-300 p-4 rounded-xl text-xs font-mono h-40 overflow-y-auto">
                            {logs.map((log, i) => (
                                <div key={i}>{'>'} {log}</div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PdfTools;
