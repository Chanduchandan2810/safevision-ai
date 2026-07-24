import { useState, useCallback, useEffect } from 'react';

export type StreamStatus = 'CONNECTING' | 'LIVE' | 'RECONNECTING' | 'OFFLINE' | 'ERROR';

export function useCameraStreamStatus(initialStatus: StreamStatus = 'OFFLINE') {
  const [streamStatus, setStreamStatus] = useState<StreamStatus>(initialStatus);

  // Keep synced if registration goes offline remotely
  useEffect(() => {
    if (initialStatus === 'OFFLINE') {
      setStreamStatus('OFFLINE');
    }
  }, [initialStatus]);

  const getBadgeStyles = useCallback((status: StreamStatus) => {
    switch (status) {
      case 'LIVE':
        return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
      case 'CONNECTING':
      case 'RECONNECTING':
        return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
      case 'ERROR':
      case 'OFFLINE':
      default:
        return 'bg-red-500/10 text-red-400 border border-red-500/20';
    }
  }, []);

  const getStatusDotClass = useCallback((status: StreamStatus) => {
    switch (status) {
      case 'LIVE':
        return 'online';
      case 'CONNECTING':
      case 'RECONNECTING':
        return 'connecting';
      case 'ERROR':
      case 'OFFLINE':
      default:
        return 'offline';
    }
  }, []);

  return {
    streamStatus,
    setStreamStatus,
    badgeStyles: getBadgeStyles(streamStatus),
    dotClass: getStatusDotClass(streamStatus),
  };
}

