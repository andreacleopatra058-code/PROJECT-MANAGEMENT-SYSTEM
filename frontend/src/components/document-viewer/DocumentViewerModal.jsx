import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Expand, GripVertical, Minimize2, Pin, RotateCw, X } from 'lucide-react';

const FOCUSABLE =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const VIEWER_Z_INDEX = 2000;

const headerButtonClass =
  'rounded p-1.5 text-gray-600 transition-colors hover:bg-black/5 hover:text-gray-900';

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function DocumentViewerModal({
  fileUrl,
  fileName = 'document.pdf',
  title,
  onClose,
}) {
  const modalRef = useRef(null);
  const dragOffsetRef = useRef({ x: 0, y: 0, originX: 0, originY: 0 });

  const [prevFileUrl, setPrevFileUrl] = useState(fileUrl);
  const [reloadKey, setReloadKey] = useState(0);
  const [isPinned, setIsPinned] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState(null);

  const displayTitle = title ?? fileName;

  if (fileUrl !== prevFileUrl) {
    setPrevFileUrl(fileUrl);
    setReloadKey(0);
    setIsPinned(false);
    setIsFullscreen(false);
    setIsDragging(false);
    setPosition(null);
  }

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const frame = window.requestAnimationFrame(() => {
      modalRef.current?.querySelector(FOCUSABLE)?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === modalRef.current);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isDragging) return undefined;

    const handlePointerMove = (event) => {
      const node = modalRef.current;
      if (!node) return;

      const { width, height } = node.getBoundingClientRect();
      const nextX = dragOffsetRef.current.originX + (event.clientX - dragOffsetRef.current.x);
      const nextY = dragOffsetRef.current.originY + (event.clientY - dragOffsetRef.current.y);

      setPosition({
        x: clamp(nextX, 0, window.innerWidth - width),
        y: clamp(nextY, 0, window.innerHeight - height),
      });
    };

    const handlePointerUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging]);

  const handleDragStart = (event) => {
    if (isFullscreen || event.button !== 0) return;
    if (event.target.closest('button')) return;

    const node = modalRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    const originX = position?.x ?? rect.left;
    const originY = position?.y ?? rect.top;

    if (position === null) {
      setPosition({ x: originX, y: originY });
    }

    dragOffsetRef.current = {
      x: event.clientX,
      y: event.clientY,
      originX,
      originY,
    };
    setIsDragging(true);
  };

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      if (document.fullscreenElement) {
        document.exitFullscreen();
        return;
      }
      onClose();
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const handleKeyDown = (event) => {
    if (event.key === 'Tab' && modalRef.current) {
      const focusable = [...modalRef.current.querySelectorAll(FOCUSABLE)];
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === modalRef.current) {
        await document.exitFullscreen();
      } else {
        await modalRef.current?.requestFullscreen();
      }
    } catch {
      // Fullscreen not supported.
    }
  };

  const viewerHeight = isFullscreen ? 'calc(100vh - 3rem)' : '420px';
  const modalSizeClass = isFullscreen
    ? 'h-screen w-screen max-w-none rounded-none'
    : 'w-[min(520px,92vw)]';

  const modalPositionStyle = isFullscreen
    ? { position: 'fixed', inset: 0, zIndex: VIEWER_Z_INDEX }
    : position === null
      ? {
          position: 'fixed',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: VIEWER_Z_INDEX,
        }
      : {
          position: 'fixed',
          left: position.x,
          top: position.y,
          zIndex: VIEWER_Z_INDEX,
        };

  return createPortal(
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="false"
      aria-label={displayTitle}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className={`flex flex-col overflow-hidden rounded-2xl border border-white/25 bg-white/20 shadow-2xl backdrop-blur-xl ${
        isDragging ? '' : 'transition-[width,height] duration-200'
      } ${modalSizeClass}`}
      style={modalPositionStyle}
    >
      <div
        className={`flex shrink-0 items-center justify-between border-b border-white/30 bg-white/50 px-3 py-2 backdrop-blur-md ${
          isFullscreen ? '' : 'cursor-grab active:cursor-grabbing'
        }`}
        onPointerDown={handleDragStart}
      >
        <div className="flex min-w-0 items-center gap-2 select-none">
          <GripVertical className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
          <h2 className="truncate text-sm font-semibold text-gray-900">{displayTitle}</h2>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Rotate document"
            onClick={() => setReloadKey((value) => value + 1)}
            className={headerButtonClass}
          >
            <RotateCw className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label={isPinned ? 'Unpin viewer' : 'Pin viewer'}
            onClick={() => setIsPinned((value) => !value)}
            className={`${headerButtonClass} ${isPinned ? 'bg-black/5 text-gray-900' : ''}`}
          >
            <Pin className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={handleToggleFullscreen}
            className={headerButtonClass}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <Expand className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
          <button
            type="button"
            aria-label="Close document viewer"
            onClick={onClose}
            className="rounded p-1.5 text-red-600 transition-colors hover:bg-red-50"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="bg-white/10 p-3 backdrop-blur-sm">
        <iframe
          key={reloadKey}
          src={fileUrl}
          title={fileName}
          className="w-full overflow-hidden rounded-lg border-0 shadow-md"
          style={{ height: viewerHeight }}
        />
      </div>
    </div>,
    document.body
  );
}

export default DocumentViewerModal;
