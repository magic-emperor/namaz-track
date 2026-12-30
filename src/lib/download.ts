/**
 * Forces a real file download to the user's device Downloads / Gallery folder,
 * even for cross-origin Supabase Storage signed URLs (where plain <a download> is ignored).
 */
export async function downloadFileToDevice(
  url: string,
  filename: string
): Promise<{ ok: boolean; fallbackOpened?: boolean }> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
    return { ok: true };
  } catch {
    // Graceful fallback if CORS or network prevents fetch-to-blob
    try {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return { ok: false, fallbackOpened: true };
    } catch {
      return { ok: false };
    }
  }
}
