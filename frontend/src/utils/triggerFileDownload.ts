export function isSafeDownloadUrl(raw: string | null | undefined): raw is string {
    if (!raw) return false;
    const trimmed = raw.trim();
    if (!trimmed) return false;
    if (/^https?:\/\//i.test(trimmed)) return true;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
    return false;
}

/**
* Memicu unduhan berkas di tab yang sama tanpa window.open().
* Pada URL lintas domain (mis. Supabase Storage), nama & perilaku unduhan
* dikendalikan oleh header server Content-Disposition: attachment.
* Atribut download tetap diisi sebagai fallback untuk URL same-origin.
*/
export function triggerFileDownload(url: string, filename?: string): boolean {
    if (!isSafeDownloadUrl(url)) return false;

    const anchor = document.createElement('a');
    anchor.href = url.trim();
    if (filename?.trim()) {
        anchor.download = filename.trim();
    } else {
        anchor.setAttribute('download', '');
    }
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';

    document.body.appendChild(anchor);
    try {
        anchor.click();
        return true;
    } finally {
        window.setTimeout(() => {
            anchor.remove();
        }, 1000);
    }
}