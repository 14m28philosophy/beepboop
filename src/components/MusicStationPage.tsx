import React, { useEffect } from 'react';
import { PoweredByEcoFooter } from './PoweredByEcoFooter';

interface MusicStationPageProps {
  onBackToChat: () => void;
}

const MUSIC_STATION_SRC = '/assets/aistudio/beepboop___Music_station__2__213fbbdf.html';

export const MusicStationPage: React.FC<MusicStationPageProps> = ({ onBackToChat }) => {
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: unknown } | null;
      if (data && data.type === 'MUSIC_STATION_BACK_TO_CHAT') {
        onBackToChat();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onBackToChat]);

  return (
    <div className="relative z-10 flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-[#0b0b0e] text-white">
      <iframe
        src={MUSIC_STATION_SRC}
        title="beepboop — Music station"
        className="w-full flex-1 min-h-0 border-0 block bg-[#0b0b0e]"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        allow="autoplay; encrypted-media; fullscreen; clipboard-read; clipboard-write"
      />

      <PoweredByEcoFooter
        tone="mono-dark"
        className="bg-transparent pointer-events-none py-0.5 absolute bottom-1 left-0 right-0 z-20"
      />
    </div>
  );
};
