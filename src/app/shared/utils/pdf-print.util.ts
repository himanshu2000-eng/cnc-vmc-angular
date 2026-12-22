/**
 * Opens a PDF blob in a hidden iframe and triggers the browser print dialog,
 * falling back to opening a new tab if programmatic printing fails.
 */
export function printPdfBlobInIframe(blob: Blob, frameId: string): void {
  const blobUrl = URL.createObjectURL(blob);

  const existingFrame = document.getElementById(frameId);
  if (existingFrame) {
    existingFrame.remove();
  }

  const iframe = document.createElement('iframe');
  iframe.id = frameId;
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.zIndex = '-9999';
  iframe.src = blobUrl;
  document.body.appendChild(iframe);

  iframe.onload = () => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.open(blobUrl, '_blank');
      }
    }, 300);
  };
}

/**
 * Extracts a human-readable error message from a failed HttpClient Blob response.
 */
export async function extractBlobErrorMessage(err: any, fallback: string): Promise<string> {
  if (err?.error instanceof Blob) {
    try {
      const text = await err.error.text();
      const json = JSON.parse(text);
      if (json?.message) {
        return String(json.message);
      }
    } catch {
      // Fall through to standard error message extraction.
    }
  }
  if (err?.error?.message) {
    return String(err.error.message);
  }
  if (err?.message) {
    return String(err.message);
  }
  return fallback;
}
