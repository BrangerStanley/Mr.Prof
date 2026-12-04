import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api',
});

// Adjuntar token automáticamente
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Manejo global de errores de sesión
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined') {
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      } else if (
        error.response?.status === 403 &&
        error.response?.data?.code === 'email_not_verified' &&
        window.location.pathname !== '/verify-email'
      ) {
        // Correo sin verificar: enviar a la pantalla de verificación.
        window.location.href = '/verify-email';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

/** Descarga un archivo protegido (con token) y dispara la descarga en el navegador. */
export async function downloadFile(url: string, fallbackName = 'descarga') {
  const res = await api.get(url.replace(/^https?:\/\/[^/]+\/api/, ''), {
    responseType: 'blob',
  });

  const disposition = res.headers['content-disposition'] as string | undefined;
  let filename = fallbackName;
  if (disposition) {
    const match = /filename="?([^";]+)"?/.exec(disposition);
    if (match) filename = match[1];
  }

  const blobUrl = window.URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(blobUrl);
}

/**
 * Previsualización autenticada en un modal con <iframe>.
 * En WebView nativo (Capacitor) los PDFs no se renderizan en iframe,
 * así que ahí se descarga en su lugar. window.open() está bloqueado.
 */
export async function previewFile(url: string, mimeType?: string | null) {
  const res = await api.get(url.replace(/^https?:\/\/[^/]+\/api/, ''), {
    responseType: 'blob',
  });
  const blobUrl = window.URL.createObjectURL(new Blob([res.data]));

  const isNative = !!(window as any).Capacitor?.isNativePlatform?.();
  const isImage = !!mimeType?.startsWith('image/');

  if (isNative && !isImage) {
    // Descarga nativa (PDF, Office, etc.)
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = 'documento';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
    return;
  }

  const overlay = document.createElement('div');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;flex-direction:column;padding:16px;';

  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;justify-content:flex-end;flex-shrink:0;';

  const frame = document.createElement('iframe');
  frame.src = blobUrl;
  frame.style.cssText =
    'flex:1;width:100%;min-height:0;background:#fff;border:0;border-radius:8px;margin-top:8px;';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Cerrar ✕';
  closeBtn.style.cssText =
    'padding:8px 16px;border:0;border-radius:8px;background:#fff;color:#111;font-weight:600;cursor:pointer;font-size:14px;';
  bar.appendChild(closeBtn);

  const cleanup = () => {
    window.URL.revokeObjectURL(blobUrl);
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') cleanup();
  };

  closeBtn.onclick = cleanup;
  overlay.onclick = (e) => {
    if (e.target === overlay) cleanup();
  };
  document.addEventListener('keydown', onKey);

  overlay.appendChild(bar);
  overlay.appendChild(frame);
  document.body.appendChild(overlay);
}
