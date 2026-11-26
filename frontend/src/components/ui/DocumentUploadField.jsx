import { useRef } from 'react';
import { Button } from 'antd';
import { Upload, X } from 'lucide-react';

const DEFAULT_ACCEPTED_EXTENSIONS = ['.pdf', '.docx', '.xlsx'];

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentUploadField({
  value = null,
  onChange,
  readOnly = false,
  multiple = false,
  label = 'Documents',
  disabled = false,
  acceptedExtensions = DEFAULT_ACCEPTED_EXTENSIONS,
}) {
  const inputRef = useRef(null);

  const documents = multiple
    ? Array.isArray(value)
      ? value
      : []
    : value
      ? [value]
      : [];

  const handleFileSelect = (event) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    const selectedDocuments = files
      .filter((file) => {
        const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
        return acceptedExtensions.includes(extension);
      })
      .map((file) => ({ name: file.name, size: file.size, file }));
    if (!selectedDocuments.length) return;

    if (multiple) {
      onChange?.([...documents, ...selectedDocuments]);
    } else {
      onChange?.(selectedDocuments[0]);
    }

    event.target.value = '';
  };

  const handleRemove = (index) => {
    if (multiple) {
      onChange?.(documents.filter((_, itemIndex) => itemIndex !== index));
      return;
    }
    onChange?.(null);
  };

  if (readOnly) {
    if (!documents.length) {
      return (
        <div>
          <p className="m-0 mb-1 text-sm font-medium text-ink">{label}</p>
          <span className="text-sm text-ink-muted">—</span>
        </div>
      );
    }

    return (
      <div>
        <p className="m-0 mb-1 text-sm font-medium text-ink">{label}</p>
        <ul className="m-0 list-none space-y-1 p-0">
          {documents.map((doc, index) => (
            <li key={`${doc.name}-${index}`} className="text-sm text-ink">
              {doc.name}
              {doc.size ? ` (${formatFileSize(doc.size)})` : ''}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div>
      <p className="m-0 mb-2 text-sm font-medium text-ink">{label}</p>
      {documents.length > 0 && (
        <ul className="m-0 mb-2 list-none space-y-1 p-0">
          {documents.map((doc, index) => (
            <li
              key={`${doc.name}-${index}`}
              className="flex items-center justify-between rounded-md border border-line bg-paper px-3 py-2 text-sm"
            >
              <span className="truncate text-ink">
                {doc.name}
                {doc.size ? ` (${formatFileSize(doc.size)})` : ''}
              </span>
              <button
                type="button"
                className="ml-2 text-ink-muted hover:text-maroon"
                onClick={() => handleRemove(index)}
                aria-label="Remove document"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={acceptedExtensions.join(',')}
        multiple={multiple}
        className="hidden"
        style={{ display: 'none' }}
        onChange={handleFileSelect}
      />
      <Button icon={<Upload className="h-4 w-4" />} onClick={() => inputRef.current?.click()} disabled={disabled}>
        Upload Document
      </Button>
    </div>
  );
}

export default DocumentUploadField;
