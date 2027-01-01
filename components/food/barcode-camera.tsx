'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CameraOff } from 'lucide-react';

const SCAN_EVERY_MS = 150;
// Wide enough for the bars of a product code, small enough for a slow phone.
const FRAME_WIDTH = 960;

interface Props {
  onCode: (code: string) => void;
}

// The live back camera. Frames are read on the phone and never leave it. Calls
// onCode once, when two frames in a row agree, then stops.
export function BarcodeCamera({ onCode }: Props) {
  const t = useTranslations('food');
  const videoRef = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const report = useRef(onCode);
  useEffect(() => {
    report.current = onCode;
  }, [onCode]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function run() {
      // Missing on a page served without HTTPS.
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera access.');
      const [opened, { readBarcode }] = await Promise.all([
        navigator.mediaDevices
          .getUserMedia({
            audio: false,
            video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
          })
          .then((s) => {
            stream = s;
            // Closed while the permission question was still open.
            if (stopped) stop();
            return s;
          }),
        import('@/components/food/read-barcode'),
      ]);
      const video = videoRef.current;
      if (stopped || !video) return;
      video.srcObject = opened;
      await video.play();

      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('No canvas.');
      let last: string | null = null;
      const scan = async () => {
        if (stopped) return;
        if (video.videoWidth > 0) {
          const scale = Math.min(1, FRAME_WIDTH / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const code = await readBarcode(context.getImageData(0, 0, canvas.width, canvas.height));
          if (stopped) return;
          if (code && code === last) {
            stop();
            report.current(code);
            return;
          }
          last = code;
        }
        timer = setTimeout(() => void scan().catch(fail), SCAN_EVERY_MS);
      };
      await scan();
    }

    function stop() {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    }
    function fail() {
      if (stopped) return;
      stop();
      setBlocked(true);
    }

    run().catch(fail);
    return stop;
  }, []);

  if (blocked) {
    return (
      <div
        role="status"
        className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl bg-secondary text-muted-foreground"
      >
        <CameraOff className="size-8" aria-hidden />
        {t('barcode.noCamera')}
      </div>
    );
  }
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-black">
      <video
        ref={videoRef}
        className="size-full object-cover"
        muted
        playsInline
        aria-label={t('barcode.camera')}
      />
      <div
        aria-hidden
        className="absolute inset-x-8 inset-y-[28%] rounded-xl border-2 border-white/90"
      />
    </div>
  );
}
