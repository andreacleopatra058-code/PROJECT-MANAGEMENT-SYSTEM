export const AUTHENTICATED_DOCUMENT_VIEW_EVENT = 'nssf:authenticated-document-view';

export function requestAuthenticatedDocumentView({ url, fileName, title }) {
  window.dispatchEvent(
    new CustomEvent(AUTHENTICATED_DOCUMENT_VIEW_EVENT, {
      detail: { url, fileName, title },
    })
  );
}
