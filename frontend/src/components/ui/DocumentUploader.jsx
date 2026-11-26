import { useRef } from 'react';
import { Download, FileText, Trash2, Upload } from 'lucide-react';

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentUploader({
  label,
  value = null,
  onChange,
  mode = 'editable',
  required = false,
  missing = false,
}) {
  const inputRef = useRef(null);

  const handleFile = (file) => {
    if (!file || mode === 'readOnly') return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return;
    onChange?.({
      name: file.name,
      size: file.size,
      type: file.type,
      file,
    });
  };

  const handleDrop = (event) => {
    event.preventDefault();
    if (mode !== 'editable') return;
    const file = event.dataTransfer.files?.[0];
    handleFile(file);
  };

  if (mode === 'readOnly') {
    return (
      <div className="rounded-lg border border-line bg-paper p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="h-5 w-5 shrink-0 text-maroon" />
            <div className="min-w-0">
              <p className="m-0 text-sm font-medium text-ink truncate">{label}</p>
              {value ? (
                <p className="m-0 text-xs text-ink-muted truncate">
                  {value.name} · {formatFileSize(value.size)}
                </p>
              ) : (
                <span className="status-badge status-danger mt-1">Missing</span>
              )}
            </div>
          </div>
          {value && (
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-line text-ink-muted hover:text-maroon"
              aria-label={`Download ${label}`}
              onClick={() => {}}
            >
              <Download className="h-4 w-4" />
            </button>
          )}
        </div>
        {missing && !value && (
          <span className="status-badge status-danger mt-2 inline-flex">Missing</span>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-ink">{label}</span>
        {required && <span className="status-badge status-danger">Required</span>}
      </div>
      <div
        className={`rounded-lg border-2 border-dashed p-4 transition-colors ${
          value ? 'border-brand-green bg-brand-green/5' : 'border-line bg-paper hover:border-maroon/40'
        }`}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        {value ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <FileText className="h-5 w-5 shrink-0 text-brand-green" />
              <div className="min-w-0">
                <p className="m-0 text-sm font-medium text-ink truncate">{value.name}</p>
                <p className="m-0 text-xs text-ink-muted">{formatFileSize(value.size)}</p>
              </div>
            </div>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-red-600"
              aria-label={`Remove ${label}`}
              onClick={() => onChange?.(null)}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <Upload className="h-6 w-6 text-ink-muted" />
            <p className="m-0 text-sm text-ink-muted">
              Drag & Drop Or{' '}
              <button
                type="button"
                className="font-medium text-maroon hover:underline"
                onClick={() => inputRef.current?.click()}
              >
                Browse
              </button>
            </p>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          style={{ display: 'none' }}
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
      </div>
    </div>
  );
}

export default DocumentUploader;
