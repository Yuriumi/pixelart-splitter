import React, { useState, useRef, useCallback, ChangeEvent } from 'react';
import { Upload, Plus, Trash2, Download, Archive, RefreshCw, Image as ImageIcon, Sparkles } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { Range, processImage } from './lib/imageProcessor';

function generateId() {
  return Math.random().toString(36).substring(2, 9);
}

export default function App() {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{width: number, height: number} | null>(null);
  const [fileName, setFileName] = useState<string>("image");
  
  const [ranges, setRanges] = useState<Range[]>([
    { id: generateId(), name: '深色部', min: 0, max: 85 },
    { id: generateId(), name: '中间调', min: 86, max: 170 },
    { id: generateId(), name: '高光部', min: 171, max: 255 },
  ]);
  
  const [processedLayers, setProcessedLayers] = useState<{range: Range, dataUrl: string}[] | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    
    // Store original name without extension
    const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "");
    setFileName(nameWithoutExt || "pixelart");

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setOriginalImage(dataUrl);
      
      // Get dimensions
      const img = new Image();
      img.onload = () => {
        setOriginalDimensions({ width: img.width, height: img.height });
      };
      img.src = dataUrl;
      setProcessedLayers(null);
    };
    reader.readAsDataURL(file);
  };

  const formatLuminance = (val: number) => Math.max(0, Math.min(255, Math.floor(val)));

  const updateRange = (id: string, field: keyof Range, value: string | number) => {
    setRanges(prev => prev.map(r => {
      if (r.id !== id) return r;
      let newVal = value;
      if (field === 'min' || field === 'max') {
        newVal = formatLuminance(Number(value));
      }
      return { ...r, [field]: newVal };
    }));
  };

  const addRange = () => {
    setRanges(prev => [
      ...prev,
      { id: generateId(), name: `新图层 ${prev.length + 1}`, min: 0, max: 255 }
    ]);
  };

  const removeRange = (id: string) => {
    setRanges(prev => prev.filter(r => r.id !== id));
  };

  const handleProcess = async () => {
    if (!originalImage) return;
    setIsProcessing(true);
    try {
      const results = await processImage(originalImage, ranges);
      setProcessedLayers(results);
    } catch (error) {
      console.error("Processing failed", error);
      alert("处理图像失败。");
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadLayer = (dataUrl: string, name: string) => {
    saveAs(dataUrl, `${fileName}_${name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.png`);
  };

  const downloadAllAsZip = async () => {
    if (!processedLayers || processedLayers.length === 0) return;
    
    const zip = new JSZip();
    
    processedLayers.forEach((layer, i) => {
      // Remove the data:image/png;base64, part
      const base64Data = layer.dataUrl.replace(/^data:image\/(png|jpg);base64,/, "");
      const safeName = layer.range.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      zip.file(`${fileName}_${safeName}_${i+1}.png`, base64Data, {base64: true});
    });

    try {
      const content = await zip.generateAsync({type: "blob"});
      saveAs(content, `${fileName}_layers.zip`);
    } catch (error) {
      console.error("Zip generation failed", error);
    }
  };

  const rangeColors = ['border-teal-500', 'border-amber-500', 'border-blue-500', 'border-purple-500', 'border-pink-500'];
  const getBgColor = (idx: number) => {
    const colors = ['bg-teal-500', 'bg-amber-500', 'bg-blue-500', 'bg-purple-500', 'bg-pink-500'];
    return colors[idx % colors.length];
  };

  return (
    <div className="min-h-screen bg-[#0F1115] text-[#E0E0E0] font-sans flex flex-col overflow-hidden">
      <header className="h-16 border-b border-[#2A2D35] flex items-center justify-between px-8 bg-[#16191E] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-teal-500 flex items-center justify-center rounded-sm">
            <div className="w-4 h-4 bg-white"></div>
          </div>
          <span className="text-xl font-bold tracking-tight text-white">PX-LUMINA <span className="text-xs font-mono text-teal-500 ml-1">v1.2</span></span>
        </div>
        <div className="flex gap-4">
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        
        {/* Left Column: Configuration */}
        <aside className="w-full md:w-80 border-r border-[#2A2D35] bg-[#16191E] p-6 flex flex-col overflow-y-auto shrink-0 hidden md:flex">
          
          {/* Upload Area */}
          <div className="mb-8">
            <label className="text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-3 block">源图像</label>
            
            <div
              className={`relative border-2 border-dashed rounded-lg transition-colors duration-200 flex flex-col items-center justify-center cursor-pointer min-h-[128px]
                ${isDragging ? 'border-teal-500 bg-teal-500/10 text-teal-400' : 'border-[#3A3F4B] text-gray-500 hover:border-teal-500 hover:text-teal-400'}
                ${originalImage ? 'border-none bg-checkerboard overflow-hidden' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              onClick={() => !originalImage && fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleFileChange}
              />

              {originalImage ? (
                <div className="relative w-full h-full flex flex-col items-center">
                  <div className="w-full h-32 relative flex items-center justify-center">
                    <img 
                      src={originalImage} 
                      alt="Original" 
                      className="max-w-full max-h-full object-contain pixelated"
                    />
                  </div>
                  <div className="absolute top-1 right-1 flex gap-2 z-10">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setOriginalImage(null);
                        setProcessedLayers(null);
                      }}
                      className="bg-black/50 backdrop-blur text-white p-1.5 rounded hover:bg-red-500/80 transition-colors"
                      title="移除图像"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center flex flex-col items-center justify-center pointer-events-none p-4 w-full h-full">
                  <Upload className="w-8 h-8 mb-2" strokeWidth={1.5} />
                  <span className="text-xs">点击或拖拽图像到此处</span>
                </div>
              )}
            </div>
          </div>

          {/* Ranges Configuration */}
          <div className="flex-1">
            <div className="flex items-center justify-between mb-4">
              <label className="text-[10px] uppercase tracking-widest text-gray-500 font-bold">明度范围</label>
              <button 
                onClick={addRange}
                className="text-teal-500 text-xs font-bold hover:text-teal-400 transition-colors"
              >
                + 添加
              </button>
            </div>

            <div className="space-y-3">
              {ranges.map((range, idx) => (
                <div key={range.id} className={`bg-[#23272F] p-3 rounded-md border-l-4 ${rangeColors[idx % rangeColors.length]} mb-3 flex flex-col group relative`}>
                  
                  <div className="flex justify-between items-center mb-2">
                    <input 
                      type="text" 
                      value={range.name}
                      onChange={(e) => updateRange(range.id, 'name', e.target.value)}
                      className="bg-transparent border-none text-xs font-medium text-white outline-none placeholder:text-gray-600 w-24"
                      placeholder="图层名称"
                    />
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex items-center text-[10px] font-mono text-gray-400">
                        <input 
                          type="number" 
                          min="0" max="255"
                          value={range.min}
                          onChange={(e) => updateRange(range.id, 'min', e.target.value)}
                          className="w-8 !bg-transparent border-b border-transparent focus:border-teal-500 text-right outline-none hide-arrows"
                        />
                        <span className="mx-1">-</span>
                        <input 
                          type="number" 
                          min="0" max="255"
                          value={range.max}
                          onChange={(e) => updateRange(range.id, 'max', e.target.value)}
                          className="w-8 !bg-transparent border-b border-transparent focus:border-teal-500 outline-none hide-arrows"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="h-1.5 bg-[#0F1115] rounded-full overflow-hidden flex relative">
                    <div 
                      className={`absolute h-full ${getBgColor(idx)}`} 
                      style={{
                        left: `${(range.min / 255) * 100}%`,
                        width: `${((range.max - range.min) / 255) * 100}%`
                      }}
                    ></div>
                  </div>

                  <button 
                    onClick={() => removeRange(range.id)}
                    className="absolute -right-2 -top-2 bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-all shadow-md"
                    disabled={ranges.length <= 1}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-auto pt-6 border-t border-[#2A2D35] flex flex-col gap-3">
            <button
              onClick={handleProcess}
              disabled={!originalImage || isProcessing}
              className={`w-full py-3 font-bold rounded flex items-center justify-center gap-2 text-sm transition-all
                ${!originalImage 
                  ? 'bg-[#2A2D35] text-gray-500 cursor-not-allowed' 
                  : 'bg-teal-600 hover:bg-teal-500 text-white'
                }`}
            >
              {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isProcessing ? '处理中...' : '开始拆分'}
            </button>

            {processedLayers && processedLayers.length > 0 && (
              <button 
                onClick={downloadAllAsZip}
                className="w-full py-3 bg-white text-black font-bold rounded flex items-center justify-center gap-2 text-sm hover:bg-gray-200 transition-colors"
              >
                <Archive className="w-4 h-4" /> 打包下载 (.zip)
              </button>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 bg-[#0A0A0C] p-8 flex flex-col relative overflow-auto">
          <div className="flex items-center justify-between mb-6 shrink-0">
            <h2 className="text-lg font-semibold flex items-center">
              拆分预览 
              {originalDimensions && (
                <span className="text-gray-500 text-sm font-normal ml-2">({originalDimensions.width} x {originalDimensions.height} 像素)</span>
              )}
            </h2>
            <div className="flex gap-2">
              <div className="flex bg-[#16191E] rounded p-1 hidden sm:flex">
                <button className="px-3 py-1 text-xs bg-[#2A2D35] rounded shadow text-white">网格</button>
              </div>
            </div>
          </div>

          {!originalImage ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center text-gray-600 flex flex-col items-center">
                 <ImageIcon className="w-12 h-12 mb-4 opacity-20" />
                 <p className="text-sm">上传图像并设置范围以开始。</p>
                 <button onClick={() => fileInputRef.current?.click()} className="mt-4 md:hidden px-4 py-2 bg-[#2A2D35] text-gray-300 rounded text-sm">上传图像</button>
              </div>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-[256px]">
              
              {/* Original View */}
              <div className="bg-[#16191E] rounded-xl border border-[#2A2D35] flex flex-col overflow-hidden">
                <div className="p-3 border-b border-[#2A2D35] flex justify-between bg-[#16191E]">
                  <span className="text-[10px] text-gray-400 uppercase font-bold tracking-widest truncate max-w-[200px]" title={fileName}>原始: {fileName}</span>
                  <span className="text-[10px] text-teal-500 uppercase font-bold tracking-widest">基础</span>
                </div>
                <div className="flex-1 flex items-center justify-center p-4 bg-checkerboard relative overflow-hidden">
                  <img src={originalImage} alt="Original Preview" className="max-w-full max-h-full object-contain pixelated drop-shadow-2xl" />
                </div>
              </div>

              {/* Slices */}
              {processedLayers?.map((layer, idx) => {
                const borderColors = ['border-teal-900/30', 'border-amber-900/30', 'border-blue-900/30', 'border-purple-900/30', 'border-pink-900/30'];
                const btnColors = ['bg-teal-600 hover:bg-teal-500', 'bg-amber-600 hover:bg-amber-500', 'bg-blue-600 hover:bg-blue-500', 'bg-purple-600 hover:bg-purple-500', 'bg-pink-600 hover:bg-pink-500'];
                
                return (
                  <div key={layer.range.id} className="bg-[#16191E] rounded-xl border border-[#2A2D35] flex flex-col overflow-hidden group">
                    <div className="p-3 border-b border-[#2A2D35] flex justify-between items-center bg-[#16191E]">
                      <span className="text-[10px] text-gray-400 uppercase font-bold tracking-widest truncate" title={layer.range.name}>
                        拆分_{layer.range.name}.png
                      </span>
                      <button 
                        onClick={() => downloadLayer(layer.dataUrl, layer.range.name)}
                        className={`text-[10px] text-white px-2 py-0.5 rounded-sm transition-colors opacity-0 group-hover:opacity-100 ${btnColors[idx % btnColors.length]}`}
                      >
                        下载
                      </button>
                    </div>
                    <div className="flex-1 flex items-center justify-center p-4 relative overflow-hidden">
                      <div className={`w-full h-full flex items-center justify-center bg-[#0F1115] border ${borderColors[idx % borderColors.length]}`}>
                        <img src={layer.dataUrl} alt={layer.range.name} className="max-w-full max-h-full object-contain pixelated" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
        
      </div>

      {/* Status Bar */}
      <footer className="h-8 bg-[#0F1115] border-t border-[#2A2D35] px-4 flex items-center justify-between text-[10px] text-gray-500 font-mono shrink-0 hidden sm:flex">
        <div className="flex gap-6">
          <span>格式: RGBA-32</span>
          {originalDimensions && (
            <span>尺寸: {originalDimensions.width}x{originalDimensions.height} 像素</span>
          )}
          <span>图层数: {ranges.length}</span>
        </div>
        <div className="flex gap-4">
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div> 处理引擎已激活</span>
          <span>@PX-LUMINA_LABS</span>
        </div>
      </footer>
    </div>
  );
}
