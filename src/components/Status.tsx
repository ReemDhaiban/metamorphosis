import { Cloud, Cpu, Download, ListChecks, LoaderCircle, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Source } from '../lib/ai/types';
import { prepareDevice, useDeviceStatus } from '../lib/ai/device';
import { firebaseConfigured } from '../lib/ai/firebase';

const SOURCE_TEXT: Record<Source, string> = {
  on_device: 'On this device',
  in_cloud: 'In the cloud',
  local_rules: 'Built-in rules, no AI',
};

const SOURCE_TAIL: Record<Source, string> = {
  on_device: 'on this device',
  in_cloud: 'in the cloud',
  local_rules: 'by built-in rules, no AI',
};

export function SourceBadge({ source, verb }: { source: Source; verb?: string }) {
  const Icon = source === 'on_device' ? Cpu : source === 'in_cloud' ? Cloud : ListChecks;
  return (
    <span className={`source source-${source}`}>
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      {verb ? `${verb} ${SOURCE_TAIL[source]}` : SOURCE_TEXT[source]}
    </span>
  );
}

export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** The header pill: is the private model ready? */
export function ModelStatus() {
  const { state, progress } = useDeviceStatus();
  const online = useOnline();

  return (
    <div className="status-row">
      {!online && (
        <span className="pill pill-offline">
          <WifiOff size={14} aria-hidden="true" /> Offline
        </span>
      )}
      {!firebaseConfigured ? (
        <span className="pill" title="Add a Firebase config to use Gemini">
          <ListChecks size={14} aria-hidden="true" /> Demo mode
        </span>
      ) : state === 'available' ? (
        <span className="pill pill-ready">
          <Cpu size={14} aria-hidden="true" /> <span className="pill-full">Private model ready</span>
          <span className="pill-short">Private model</span>
        </span>
      ) : state === 'downloading' ? (
        <span className="pill" role="status">
          <LoaderCircle size={14} className="spin" aria-hidden="true" />
          <span className="pill-full">Preparing private model</span>
          <span className="pill-short">Preparing</span>
          {progress != null ? ` ${Math.round(progress * 100)}%` : ''}
        </span>
      ) : state === 'downloadable' ? (
        <button type="button" className="pill pill-action" onClick={() => void prepareDevice()}>
          <Download size={14} aria-hidden="true" /> <span className="pill-full">Get the private model</span>
          <span className="pill-short">Get private model</span>
        </button>
      ) : state === 'checking' ? null : (
        <span className="pill" title="Gemini Nano needs Chrome on a desktop computer">
          <Cloud size={14} aria-hidden="true" /> <span className="pill-full">No private model here</span>
          <span className="pill-short">No private model</span>
        </span>
      )}
    </div>
  );
}
