import React, { useState, useEffect } from 'react';
import { 
  Image as ImageIcon, 
  Trash2, 
  Download, 
  Eye, 
  X, 
  Clock, 
  ShieldCheck,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import api from '../services/api';

const Evidence = () => {
  const [evidenceList, setEvidenceList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(null);
  const [deletingFile, setDeletingFile] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    fetchEvidence();
  }, []);

  const fetchEvidence = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getEvidence();
      setEvidenceList(res.data.evidence || []);
    } catch (e) {
      console.warn("Failed to load evidence:", e);
      setErrorMsg("Failed to load evidence captures from server.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFile = async (filename) => {
    if (!window.confirm(`Delete evidence image "${filename}" permanently?`)) {
      return;
    }

    setDeletingFile(filename);
    setErrorMsg(null);
    try {
      await api.deleteEvidenceFile(filename);
      setEvidenceList((prev) => prev.filter((item) => item.filename !== filename));
      if (selectedImage?.filename === filename) {
        setSelectedImage(null);
      }
    } catch (err) {
      console.warn("Failed to delete evidence:", err);
      setErrorMsg(err.response?.data?.error || `Failed to delete "${filename}".`);
    } finally {
      setDeletingFile(null);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm(`Permanently delete all ${evidenceList.length} evidence screenshots?`)) {
      return;
    }

    setClearingAll(true);
    setErrorMsg(null);
    try {
      await api.clearEvidence();
      setEvidenceList([]);
      setSelectedImage(null);
    } catch (err) {
      console.warn("Failed to clear evidence:", err);
      setErrorMsg(err.response?.data?.error || "Failed to clear evidence gallery.");
    } finally {
      setClearingAll(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 KB';
    return (bytes / 1024).toFixed(1) + ' KB';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <ImageIcon className="text-cyan-400" size={22} />
            Forensic Evidence Gallery
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Automated photographic captures taken at the exact instant of perimeter boundary breach or loitering threshold violation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {evidenceList.length > 0 && (
            <button
              onClick={handleClearAll}
              disabled={clearingAll}
              className="btn-secondary text-rose-400 border-rose-500/30 hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-50"
            >
              <Trash2 size={14} /> {clearingAll ? 'Clearing...' : 'Clear All'}
            </button>
          )}
          <button
            onClick={fetchEvidence}
            className="btn-secondary"
          >
            <RefreshCw size={14} /> Refresh Gallery
          </button>
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="p-3 bg-rose-950/40 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Grid */}
      {loading ? (
        <div className="soc-card py-20 text-center text-slate-500 text-xs">
          Loading forensic evidence captures...
        </div>
      ) : evidenceList.length === 0 ? (
        <div className="soc-card py-20 text-center text-slate-500 text-xs space-y-2">
          <ShieldCheck size={40} className="mx-auto text-emerald-500/40" />
          <h3 className="text-sm font-semibold text-slate-300">No Intrusion Evidence Recorded Yet</h3>
          <p className="text-slate-600 max-w-sm mx-auto">
            When a human or vehicle crosses an active virtual fence, high-resolution annotated frames are captured automatically and stored here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {evidenceList.map((item) => {
            const isDeleting = deletingFile === item.filename;
            return (
              <div
                key={item.filename}
                className="soc-card overflow-hidden group hover:border-cyan-500/50 transition-all duration-200"
              >
                {/* Thumbnail Container */}
                <div 
                  className="relative aspect-video bg-black overflow-hidden cursor-pointer"
                  onClick={() => setSelectedImage(item)}
                >
                  <img
                    src={`http://localhost:5000${item.url}`}
                    alt={item.filename}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <span className="p-2 bg-slate-900/90 rounded-full text-cyan-400 border border-cyan-500/40">
                      <Eye size={16} />
                    </span>
                  </div>
                </div>

                {/* Card Meta */}
                <div className="p-3 space-y-1.5 text-xs">
                  <div className="font-semibold text-white truncate text-[11px] mono">
                    {item.filename}
                  </div>
                  <div className="flex items-center justify-between text-slate-400 text-[10px] mono">
                    <span className="flex items-center gap-1">
                      <Clock size={11} className="text-cyan-400" />
                      {item.created_at}
                    </span>
                    <span>{formatFileSize(item.size)}</span>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => setSelectedImage(item)}
                      className="text-cyan-400 hover:text-cyan-300 text-[11px] font-medium flex items-center gap-1"
                    >
                      Inspect <Eye size={12} />
                    </button>
                    <div className="flex items-center gap-1">
                      <a
                        href={`http://localhost:5000${item.url}`}
                        download={item.filename}
                        className="text-slate-400 hover:text-white p-1.5 rounded hover:bg-slate-800 transition-colors"
                        title="Download evidence image"
                      >
                        <Download size={13} />
                      </a>
                      <button
                        onClick={() => handleDeleteFile(item.filename)}
                        disabled={isDeleting}
                        className="text-slate-400 hover:text-rose-400 p-1.5 rounded hover:bg-rose-500/15 transition-colors disabled:opacity-40"
                        title="Delete evidence image"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="soc-card max-w-4xl w-full p-4 space-y-3 border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-white mono">
                  {selectedImage.filename}
                </h3>
                <span className="text-[11px] text-slate-400 mono">
                  Captured: {selectedImage.created_at} • Size: {formatFileSize(selectedImage.size)}
                </span>
              </div>
              <button
                onClick={() => setSelectedImage(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden bg-black border border-slate-800 max-h-[70vh] flex items-center justify-center">
              <img
                src={`http://localhost:5000${selectedImage.url}`}
                alt="Forensic capture preview"
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => handleDeleteFile(selectedImage.filename)}
                disabled={deletingFile === selectedImage.filename}
                className="btn-danger text-xs disabled:opacity-50"
              >
                <Trash2 size={14} />
                {deletingFile === selectedImage.filename ? 'Deleting...' : 'Delete Evidence'}
              </button>
              <a
                href={`http://localhost:5000${selectedImage.url}`}
                target="_blank"
                rel="noreferrer"
                download
                className="btn-primary text-xs"
              >
                <Download size={14} /> Download Evidence JPG
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Evidence;
