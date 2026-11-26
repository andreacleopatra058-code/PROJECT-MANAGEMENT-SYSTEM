import { useCallback, useEffect, useRef, useState } from 'react';
import { Spin } from 'antd';
import { fetchAuthenticatedBlobUrl } from '../../lib/fetchAuthenticatedBlob';
import { notifyError } from '../../lib/alerts';
import { AUTHENTICATED_DOCUMENT_VIEW_EVENT } from './authenticatedDocumentViewer';
import { DocumentViewerModal } from './DocumentViewerModal';

const EMPTY_VIEWER = {
  open: false,
  loading: false,
  url: null,
  fileName: 'document.pdf',
  title: 'Document',
};

export function AuthenticatedDocumentViewerHost() {
  const [viewer, setViewer] = useState(EMPTY_VIEWER);
  const requestRef = useRef(0);
  const objectUrlRef = useRef(null);

  const releaseObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const closeViewer = useCallback(() => {
    requestRef.current += 1;
    releaseObjectUrl();
    setViewer(EMPTY_VIEWER);
  }, [releaseObjectUrl]);

  useEffect(() => {
    const handleViewRequest = async (event) => {
      const { url, fileName = 'document.pdf', title = 'Document' } = event.detail ?? {};
      if (!url) {
        notifyError('Document download is not available.');
        return;
      }

      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      releaseObjectUrl();
      setViewer({ open: true, loading: true, url: null, fileName, title });

      try {
        const objectUrl = await fetchAuthenticatedBlobUrl(url);
        if (requestRef.current !== requestId) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        objectUrlRef.current = objectUrl;
        setViewer({ open: true, loading: false, url: objectUrl, fileName, title });
      } catch {
        if (requestRef.current === requestId) {
          setViewer(EMPTY_VIEWER);
          notifyError(`Unable to open ${title}.`);
        }
      }
    };

    window.addEventListener(AUTHENTICATED_DOCUMENT_VIEW_EVENT, handleViewRequest);
    return () => {
      window.removeEventListener(AUTHENTICATED_DOCUMENT_VIEW_EVENT, handleViewRequest);
      requestRef.current += 1;
      releaseObjectUrl();
    };
  }, [releaseObjectUrl]);

  return (
    <>
      {viewer.loading && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-black/45"
          style={{ zIndex: 1999 }}
        >
          <Spin size="large" />
        </div>
      )}

      {viewer.open && viewer.url && (
        <DocumentViewerModal
          fileUrl={viewer.url}
          fileName={viewer.fileName}
          title={viewer.title}
          onClose={closeViewer}
        />
      )}
    </>
  );
}

export default AuthenticatedDocumentViewerHost;
