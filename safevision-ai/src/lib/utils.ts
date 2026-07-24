// ============================================================
// SafeVision AI — Utility Functions
// ============================================================

export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function formatTimestamp(timestamp: string | null | undefined): string {
  if (!timestamp) return 'Never';
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return 'Never';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function formatDate(timestamp: string | null | undefined): string {
  if (!timestamp) return 'Unknown Date';
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return 'Unknown Date';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime(timestamp: string | null | undefined): string {
  if (!timestamp) return 'Never';
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return 'Never';
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDistanceToNow(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return 'Never';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return 'Never';
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return `${diffInSeconds}s`;
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h`;
  const diffInDays = Math.floor(diffInHours / 24);
  return `${diffInDays}d`;
}

export function formatConfidence(confidence: number): string {
  return `${(confidence * 100).toFixed(1)}%`;
}

export function getConfidenceColor(confidence: number): string {
  if (confidence >= 0.85) return 'text-emerald-400';
  if (confidence >= 0.7) return 'text-amber-400';
  return 'text-red-400';
}

export function getSeverityColor(severity: 'critical' | 'warning' | 'resolved'): {
  bg: string;
  text: string;
  border: string;
  dot: string;
} {
  switch (severity) {
    case 'critical':
      return {
        bg: 'bg-red-500/10',
        text: 'text-red-400',
        border: 'border-red-500/30',
        dot: 'bg-red-500',
      };
    case 'warning':
      return {
        bg: 'bg-amber-500/10',
        text: 'text-amber-400',
        border: 'border-amber-500/30',
        dot: 'bg-amber-500',
      };
    case 'resolved':
      return {
        bg: 'bg-emerald-500/10',
        text: 'text-emerald-400',
        border: 'border-emerald-500/30',
        dot: 'bg-emerald-500',
      };
  }
}

export function getStatusColor(status: string): { bg: string; text: string } {
  switch (status) {
    case 'online':
    case 'active':
    case 'found':
    case 'approved':
    case 'success':
      return { bg: 'bg-emerald-500/10', text: 'text-emerald-400' };
    case 'offline':
    case 'lost':
    case 'rejected':
    case 'false-report':
    case 'down':
    case 'suspended':
      return { bg: 'bg-red-500/10', text: 'text-red-400' };
    case 'false_report':
      return { bg: 'bg-orange-500/10', text: 'text-orange-400' };
    case 'resolved':
      return { bg: 'bg-blue-500/10', text: 'text-blue-400' };
    case 'reviewed':
      return { bg: 'bg-indigo-500/10', text: 'text-indigo-400' };
    case 'tracking':
    case 'detected':
    case 'matching':
    case 'submitted':
    case 'pending':
      return { bg: 'bg-cyan-500/10', text: 'text-cyan-400' };
    case 'matched':
    case 'healthy':
      return { bg: 'bg-purple-500/10', text: 'text-purple-400' };
    case 'warning':
    case 'degraded':
      return { bg: 'bg-amber-500/10', text: 'text-amber-400' };
    default:
      return { bg: 'bg-slate-500/10', text: 'text-slate-400' };
  }
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

export function getCurrentDateTime(): string {
  return new Date().toISOString();
}

export function exportToCSV(data: Record<string, unknown>[], filename: string): void {
  if (data.length === 0) return;
  // ... export logic ...
  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map((row) =>
      headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ];
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Safely extract uploaded images from a report and ensure it's an array.
 * Provides a fallback placeholder if no images exist.
 */
export function getReportImages(uploaded_images: any): string[] {
  const fallback = 'https://images.unsplash.com/photo-1549492423-400259a2e574?w=500&auto=format&fit=crop';
  
  if (!uploaded_images) return [fallback];
  
  if (typeof uploaded_images === 'string') {
    try {
      const parsed = JSON.parse(uploaded_images);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [fallback];
    } catch {
      return [uploaded_images];
    }
  }
  
  if (Array.isArray(uploaded_images) && uploaded_images.length > 0) {
    return uploaded_images;
  }
  
  return [fallback];
}
