import { useEffect, useMemo } from 'react';
import qrcode from 'qrcode-generator';

/** The dark squares of a QR code for `text`, as one SVG path on a grid of `size` modules. */
export function qrPath(text: string): { size: number; d: string } {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  }
  return { size, d };
}

/** A QR code a phone camera can open, with the quiet margin scanners need around it. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const { size, d } = useMemo(() => qrPath(text), [text]);
  const pad = 4;
  return (
    <svg
      className="qr-code"
      viewBox={`${-pad} ${-pad} ${size + pad * 2} ${size + pad * 2}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect x={-pad} y={-pad} width={size + pad * 2} height={size + pad * 2} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/** A card with a recipe's QR code on it, over the page: Esc or a tap outside closes it. */
export function QrDialog({ title, url, onClose }: { title: string; url: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="viewer" onClick={onClose}>
      <div className="index-card qr-card" role="dialog" aria-label={`QR code for ${title}`} onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn qr-card__close" onClick={onClose} aria-label="Close" autoFocus>
          ✕
        </button>
        <h2 className="hand-title qr-card__title">{title}</h2>
        <QrCode text={url} label={`QR code linking to ${url}`} />
        <p className="qr-card__hint">Point a phone's camera at the code to open this recipe.</p>
        <p className="qr-card__url">{url.replace(/^https?:\/\//, '')}</p>
      </div>
    </div>
  );
}
