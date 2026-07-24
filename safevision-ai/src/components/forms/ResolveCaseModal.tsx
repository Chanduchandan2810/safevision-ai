import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle, Search, UploadCloud } from 'lucide-react';
import type { MissingPerson } from '@/types/database.types';
import { useAuth } from '@/context/AuthContext';
import { apiClient } from '@/lib/apiClient';

interface ResolveCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  person: MissingPerson;
  latestDetection?: {
    camera_id: string;
    confidence: number;
    snapshot_url: string;
    timestamp: string;
  } | null;
  onSuccess: () => void;
}

export default function ResolveCaseModal({ isOpen, onClose, person, latestDetection, onSuccess }: ResolveCaseModalProps) {
  const { user } = useAuth();
  const [foundMethod, setFoundMethod] = useState<'AI_DETECTION' | 'MANUAL'>('MANUAL');
  const [foundLocation, setFoundLocation] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foundLocation.trim()) {
      setError('Found location is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await apiClient.post(`/api/v1/resolve-person/${person.id}`, {
        found_method: foundMethod,
        found_location: foundLocation,
        resolution_notes: resolutionNotes || undefined,
        final_confidence: foundMethod === 'AI_DETECTION' && latestDetection ? latestDetection.confidence : undefined,
        final_detection_camera_id: foundMethod === 'AI_DETECTION' && latestDetection?.camera_id ? latestDetection.camera_id : undefined,
        final_snapshot_url: foundMethod === 'AI_DETECTION' && latestDetection ? latestDetection.snapshot_url : undefined,
        final_detection_time: foundMethod === 'AI_DETECTION' && latestDetection ? latestDetection.timestamp : undefined,
        resolved_by_user_id: user?.uid,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-black/50 backdrop-blur-sm">
      <div className="flex min-h-screen items-start justify-center pt-16 pb-16 px-4">
        <div className="bg-[#1a1a24] rounded-2xl border border-gray-800 w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-[#222230]">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <CheckCircle className="text-green-500 w-6 h-6" />
              Mark as Found
            </h2>
            <p className="text-gray-400 text-sm mt-1">Resolving case for {person.full_name}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto max-h-[70vh]">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/50 text-red-500 text-sm">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <label className="block text-sm font-medium text-gray-300">How was the person found?</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFoundMethod('MANUAL')}
                className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                  foundMethod === 'MANUAL'
                    ? 'bg-blue-500/10 border-blue-500 text-blue-400'
                    : 'bg-[#222230] border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                <CheckCircle className="w-6 h-6" />
                <span className="font-medium text-sm">Manual / Offline</span>
              </button>
              
              <button
                type="button"
                onClick={() => setFoundMethod('AI_DETECTION')}
                className={`p-4 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                  foundMethod === 'AI_DETECTION'
                    ? 'bg-purple-500/10 border-purple-500 text-purple-400'
                    : 'bg-[#222230] border-gray-700 text-gray-400 hover:border-gray-500'
                }`}
              >
                <Search className="w-6 h-6" />
                <span className="font-medium text-sm">AI Detection</span>
              </button>
            </div>
          </div>

          {foundMethod === 'AI_DETECTION' && latestDetection && (
            <div className="p-4 bg-purple-500/5 border border-purple-500/20 rounded-xl space-y-3">
              <h4 className="text-sm font-medium text-purple-300">Using Latest Detection Record</h4>
              <div className="flex gap-4">
                {latestDetection.snapshot_url && (
                  <img src={latestDetection.snapshot_url} alt="Proof" className="w-20 h-20 object-cover rounded-lg border border-gray-700" />
                )}
                <div className="text-sm text-gray-400 space-y-1">
                  <p>Conf: <span className="text-gray-200">{Number(latestDetection.confidence).toFixed(1)}%</span></p>
                  <p>Time: <span className="text-gray-200">{new Date(latestDetection.timestamp).toLocaleString()}</span></p>
                  <p>Cam ID: <span className="text-gray-200 truncate inline-block w-24 align-bottom">{latestDetection.camera_id}</span></p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-300">Found Location *</label>
            <input
              type="text"
              required
              value={foundLocation}
              onChange={(e) => setFoundLocation(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#15151e] border border-gray-800 rounded-xl text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
              placeholder="Where were they found?"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-300">Resolution Notes</label>
            <textarea
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              className="w-full px-4 py-2.5 bg-[#15151e] border border-gray-800 rounded-xl text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all min-h-[100px] resize-none"
              placeholder="Any additional details..."
            />
          </div>
        </form>

        <div className="p-6 border-t border-gray-800 bg-[#222230] flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl font-medium text-gray-300 hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl font-medium bg-green-600 hover:bg-green-500 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg shadow-green-900/20"
          >
            {isSubmitting ? 'Resolving...' : 'Resolve Case'}
          </button>
        </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
