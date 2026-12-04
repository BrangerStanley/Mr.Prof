'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppNav } from '@/components/AppNav';
import { useAuth } from '@/hooks/useAuth';
import { useTheme, ThemeName } from '@/hooks/useTheme';
import api, { downloadFile } from '@/lib/api';
import { Backup, BackupFrequency, UserSettings } from '@/types';

const THEMES: { id: ThemeName; name: string; swatches: string[] }[] = [
  { id: 'celeste', name: 'Celeste Académico', swatches: ['#2c5f7c', '#b8d4e0', '#eef4f8'] },
  { id: 'oceano', name: 'Océano Profundo', swatches: ['#0f4c75', '#aed2e7', '#e6f1f7'] },
  { id: 'bosque', name: 'Bosque', swatches: ['#2c5f3a', '#bedcbf', '#ecf3ec'] },
];

const FREQUENCIES: { value: BackupFrequency; label: string }[] = [
  { value: 'off', label: 'Desactivado' },
  { value: 'daily', label: 'Diario' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensual' },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function InfoTip({ text }: { text: string }) {
  return (
    <span className="relative inline-flex shrink-0 align-middle">
      <span
        tabIndex={0}
        role="button"
        aria-label={`Info: ${text}`}
        className="peer inline-flex h-4 w-4 items-center justify-center rounded-full text-muted hover:text-primary focus:text-primary focus:outline-none"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" />
        </svg>
      </span>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-56 -translate-x-1/2 rounded-lg bg-gray-900 px-3 py-2 text-xs text-white opacity-0 shadow-lg transition-opacity peer-hover:opacity-100 peer-focus:opacity-100">
        {text}
      </span>
    </span>
  );
}

const OPTIONS = [
  { key: 'profile', label: 'Cuenta y perfil', icon: 'user', description: 'Edita tu nombre, correo y cierra sesión.' },
  { key: 'security', label: 'Seguridad', icon: 'lock', description: 'Cambia tu contraseña y gestiona sesiones activas.' },
  { key: 'appearance', label: 'Apariencia', icon: 'palette', description: 'Personaliza el tema de color y el modo oscuro.' },
  { key: 'backups', label: 'Datos y respaldo', icon: 'cloud-download', description: 'Descarga respaldos, configura automáticos y reportes.' },
  { key: 'danger', label: 'Zona de peligro', icon: 'exclamation-triangle', description: 'Elimina tu cuenta y todos tus datos permanentemente.' },
];

function SettingsModal({
  isOpen,
  onClose,
  optionKey,
}: {
  isOpen: boolean;
  onClose: () => void;
  optionKey: string;
}) {
  const { user, logout } = useAuth();
  const { theme, dark, setTheme, toggleDark } = useTheme();
  const router = useRouter();

  const initials = user?.name?.charAt(0)?.toUpperCase() ?? '?';

  const [profile, setProfile] = useState({ name: '', email: '' });
  const [profileMsg, setProfileMsg] = useState('');

  const [pwd, setPwd] = useState({ current_password: '', password: '', password_confirmation: '' });
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdError, setPwdError] = useState('');

  const [backups, setBackups] = useState<Backup[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [reportForm, setReportForm] = useState({ enabled: false, email: '' });
  const [reportMsg, setReportMsg] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  useEffect(() => {
    if (user) setProfile({ name: user.name, email: user.email });
  }, [user]);

  const loadBackups = () =>
    api.get('/backups').then((r) => {
      setBackups(r.data.backups);
      setSettings(r.data.settings);
    });

  useEffect(() => { loadBackups(); }, [optionKey]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    try {
      await api.patch('/auth/profile', profile);
      setProfileMsg('Perfil actualizado. Recargando...');
      setTimeout(() => window.location.reload(), 800);
    } catch (err: any) {
      setProfileMsg(err.response?.data?.message || 'No se pudo actualizar el perfil.');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdError('');
    try {
      await api.post('/auth/change-password', pwd);
      setPwd({ current_password: '', password: '', password_confirmation: '' });
      setPwdMsg('Contraseña actualizada correctamente.');
    } catch (err: any) {
      const msg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(' ')
        : err.response?.data?.message || 'No se pudo cambiar la contraseña.';
      setPwdError(msg as string);
    }
  };

  const logoutAll = async () => {
    if (!confirm('Cerrar todas las sesiones en todos los dispositivos?')) return;
    await api.post('/auth/logout-all');
    localStorage.removeItem('token');
    router.push('/login');
  };

  const saveFrequency = async (value: BackupFrequency) => {
    setBusy(true);
    setBackupMsg('');
    try {
      const res = await api.patch('/backups/settings', { backup_frequency: value });
      setSettings((s) => ({ ...(s as UserSettings), ...res.data.settings }));
      setBackupMsg('Frecuencia de respaldo guardada.');
    } finally {
      setBusy(false);
    }
  };

  const backupNow = async () => {
    setBusy(true);
    setBackupMsg('');
    try {
      const res = await api.post('/backups');
      await downloadFile(`/backups/${res.data.backup.id}/download`, res.data.backup.filename);
      setBackupMsg('Respaldo generado y descargado.');
      await loadBackups();
    } catch {
      setBackupMsg('No se pudo generar el respaldo.');
    } finally {
      setBusy(false);
    }
  };

  const downloadBackup = async (b: Backup) => {
    await downloadFile(`/backups/${b.id}/download`, b.filename);
  };

  const deleteBackup = async (id: string) => {
    if (!confirm('¿Eliminar este respaldo del servidor?')) return;
    await api.delete(`/backups/${id}`);
    await loadBackups();
  };

  const restoreBackup = async (b: Backup) => {
    if (!confirm('¿Restaurar este respaldo? Se añadirán los datos que falten (no se borra nada existente).')) return;
    setBackupMsg('Restaurando respaldo…');
    setBusy(true);
    try {
      const res = await api.post(`/backups/${b.id}/restore`);
      const r = res.data.restored;
      setBackupMsg(
        `Restaurado: ${r.subjects} materias, ${r.rubrics} rúbricas, ` +
          `${r.students} alumnos, ${r.enrollments} inscripciones, ${r.grades} notas, ${r.attendance} registros de asistencia.`
      );
      await loadBackups();
    } catch (err: any) {
      setBackupMsg(err.response?.data?.message || 'No se pudo restaurar el respaldo.');
    } finally {
      setBusy(false);
    }
  };

  const saveReportSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportMsg('');
    setReportBusy(true);
    try {
      const res = await api.patch('/reports/settings', {
        weekly_report_enabled: reportForm.enabled,
        report_email: reportForm.email || null,
      });
      setSettings((s) => ({ ...(s as UserSettings), ...res.data.settings }));
      setReportMsg('Configuración guardada.');
    } catch (err: any) {
      setReportMsg(err.response?.data?.message || 'No se pudo guardar.');
    } finally {
      setReportBusy(false);
    }
  };

  const sendReportNow = async () => {
    setReportMsg('');
    setReportBusy(true);
    try {
      const res = await api.post('/reports/weekly/send');
      setReportMsg(res.data.message);
      await loadBackups();
    } catch (err: any) {
      setReportMsg(err.response?.data?.message || 'No se pudo enviar el reporte.');
    } finally {
      setReportBusy(false);
    }
  };

  if (optionKey === 'profile') {
    const [showAppearance, setShowAppearance] = useState(false);

    return (
      <div className="p-6">
        <div className="mb-4 flex items-center gap-2">
          <h2 className="section-title">Cuenta</h2>
          <InfoTip text="Aquí puedes actualizar tu nombre, correo y cerrar sesión en este dispositivo." />
        </div>
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-xl font-bold text-text">
            {initials}
          </span>
          <div>
            <p className="font-semibold text-text">{user?.name}</p>
            <p className="text-sm text-muted">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={saveProfile} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Nombre</label>
            <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Correo</label>
            <input type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} className="input" />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between gap-3">
            <button className="btn btn-primary btn-sm">Guardar perfil</button>
            {profileMsg && <span className="text-xs text-muted">{profileMsg}</span>}
          </div>
        </form>

        <div className="mt-4 border-t border-border pt-4">
          <button onClick={logout} className="btn btn-outline btn-sm text-danger">
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (optionKey === 'security') {
    return (
      <div className="p-6">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="section-title">Seguridad</h2>
          <InfoTip text="Cambia tu contraseña o cierra sesión en todos los dispositivos." />
        </div>
        <p className="mb-4 text-sm text-muted">Cambia tu contraseña y gestiona tus sesiones.</p>

        <form onSubmit={changePassword} className="space-y-3">
          <div>
            <label className="label">Contraseña actual</label>
            <input type="password" required value={pwd.current_password} onChange={(e) => setPwd({ ...pwd, current_password: e.target.value })} className="input" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Nueva contraseña</label>
              <input type="password" required minLength={8} value={pwd.password} onChange={(e) => setPwd({ ...pwd, password: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Confirmar contraseña</label>
              <input type="password" required minLength={8} value={pwd.password_confirmation} onChange={(e) => setPwd({ ...pwd, password_confirmation: e.target.value })} className="input" />
            </div>
          </div>
          {pwdError && <p className="text-sm text-danger">{pwdError}</p>}
          {pwdMsg && <p className="text-sm text-success">{pwdMsg}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary btn-sm">Actualizar contraseña</button>
            <button type="button" onClick={logoutAll} className="btn btn-outline btn-sm text-danger">
              Cerrar todas las sesiones
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (optionKey === 'appearance') {
    return (
      <div className="p-6">
        <div className="flex items-center gap-2">
          <h2 className="section-title">Apariencia</h2>
          <InfoTip text="Elige un tema de color y activa el modo oscuro para mayor comodidad." />
        </div>
        <p className="text-sm text-muted">Tema de color y modo oscuro.</p>

        <div className="mt-4 animate-fade-in">
          <p className="label">Tema de color</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:bg-surface2'
                  }`}
                >
                  <div className="mb-2 flex gap-1.5">
                    {t.swatches.map((c) => (
                      <span key={c} className="h-5 w-5 rounded-full border border-black/5" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <p className="text-sm font-medium text-text">{t.name}</p>
                  {active && <p className="text-xs font-semibold text-primary">Activo</p>}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-border px-4 py-3">
            <div>
              <p className="text-sm font-medium text-text">Modo oscuro</p>
              <p className="text-xs text-muted">Reduce la fatiga visual.</p>
            </div>
            <button
              onClick={toggleDark}
              role="switch"
              aria-checked={dark}
              className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${dark ? 'bg-primary' : 'bg-border'}`}
            >
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${dark ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (optionKey === 'backups') {
    return (
      <div className="p-6">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="section-title">Datos y respaldo</h2>
          <InfoTip text="Genera respaldos manuales, configura copias automáticas y reportes por correo." />
        </div>
        <p className="mb-1 text-sm text-muted">
          {settings?.last_backup_at
            ? `Último respaldo: ${new Date(settings.last_backup_at).toLocaleString()}`
            : 'Aún no has generado respaldos.'}
        </p>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <button onClick={backupNow} disabled={busy} className="btn btn-primary btn-sm">
            ⬇ Descargar respaldo ahora
          </button>
          <div className="flex items-center gap-2">
            <label className="text-sm text-muted">Automático:</label>
            <select
              value={settings?.backup_frequency ?? 'off'}
              onChange={(e) => saveFrequency(e.target.value as BackupFrequency)}
              className="input w-auto py-1.5"
            >
              {FREQUENCIES.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          El respaldo se guarda en el servidor (local) y se puede descargar desde la web (JSON).
          Los automáticos se ejecutan con el programador de tareas del servidor.
        </p>
        {backupMsg && <p className="mt-2 text-sm text-primary">{backupMsg}</p>}
        {backupMsg && <p className="mt-2 text-sm text-primary">{backupMsg}</p>}

        <div className="mt-4 border-t border-border pt-4">
          <div className="mb-1 flex items-center gap-2">
            <p className="text-sm font-medium text-text">Reporte semanal por correo</p>
            <InfoTip text="Recibe un resumen semanal de notas y asistencias en tu correo. No incluye documentos." />
          </div>
          <p className="mb-3 text-xs text-muted">
            Cada <strong>viernes a las 4:00 p.m.</strong> recibirás por correo un reporte con tus
            <strong> notas y asistencias</strong> (PDF + CSV). No incluye documentos ni datos médicos.
          </p>
          <form onSubmit={saveReportSettings} className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={reportForm.enabled}
                onChange={(e) => setReportForm({ ...reportForm, enabled: e.target.checked })}
                className="h-4 w-4 accent-[rgb(var(--c-primary))]"
              />
              Activar reporte semanal
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                placeholder={user?.email || 'Correo de destino'}
                value={reportForm.email}
                onChange={(e) => setReportForm({ ...reportForm, email: e.target.value })}
                className="input flex-1"
              />
              <button disabled={reportBusy} className="btn btn-outline btn-sm whitespace-nowrap">
                Guardar
              </button>
              <button
                type="button"
                onClick={sendReportNow}
                disabled={reportBusy}
                className="btn btn-primary btn-sm whitespace-nowrap"
              >
                {reportBusy ? 'Enviando…' : 'Enviar ahora'}
              </button>
            </div>
          </form>
          <p className="mt-2 text-xs text-muted">
            {settings?.last_report_at
              ? `Último reporte enviado: ${new Date(settings.last_report_at).toLocaleString()}`
              : 'Aún no se ha enviado ningún reporte.'}
          </p>
          {reportMsg && <p className="mt-2 text-sm text-primary">{reportMsg}</p>}
        </div>

        <div className="mt-4 border-t border-border pt-3">
          <div className="mb-2 flex items-center gap-2">
            <p className="text-sm font-medium text-text">Historial</p>
            <InfoTip text="Descarga, restaura o elimina respaldos guardados en el servidor." />
          </div>
          <ul className="space-y-1.5">
            {backups.map((b) => (
              <li key={b.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-text">{new Date(b.created_at).toLocaleString()}</p>
                  <p className="text-xs text-muted">
                    {b.type === 'auto' ? 'Automático' : 'Manual'} · {formatBytes(b.size)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button onClick={() => downloadBackup(b)} className="text-xs font-medium text-primary hover:underline">Descargar</button>
                  <button onClick={() => restoreBackup(b)} disabled={busy} className="text-xs font-medium text-text hover:underline">Restaurar</button>
                  <button onClick={() => deleteBackup(b.id)} className="text-xs font-medium text-danger hover:underline">Eliminar</button>
                </div>
              </li>
            ))}
            {backups.length === 0 && <li className="py-3 text-sm text-muted">Sin respaldos todavía.</li>}
          </ul>
        </div>
      </div>
    );
  }

  if (optionKey === 'danger') {
    const [deletePw, setDeletePw] = useState('');
    const [deleting, setDeleting] = useState(false);

    return (
      <div className="p-6">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-danger">Zona de peligro</p>
          <InfoTip text="Esta acción elimina tu cuenta y todos los datos de forma permanente e irreversible." />
        </div>
        <p className="mt-1 text-xs text-muted">
          Al eliminar tu cuenta se borran definitivamente todos tus datos: alumnos,
          materias, notas, asistencias, documentos, respaldos y la cuenta misma.
          Esta acción no se puede deshacer.
        </p>
        <form onSubmit={(e) => {
          e.preventDefault();
          if (!confirm('¿Estás SEGURO? Esta acción es irreversible: se eliminarán definitivamente todos tus alumnos, materias, notas, asistencias, documentos, respaldos y tu cuenta.')) return;
          setDeleting(true);
          api.delete('/auth/account', { data: { password: deletePw } }).then((res: any) => {
            alert(res.data.message);
            localStorage.removeItem('token');
            window.location.href = '/login';
          }).catch((err: any) => {
            alert(err.response?.data?.message || 'No se pudo eliminar la cuenta.');
          }).finally(() => setDeleting(false));
        }}>
          <input
            type="password"
            required
            placeholder="Contraseña actual"
            value={deletePw}
            onChange={(e) => setDeletePw(e.target.value)}
            className="input flex-1"
            autoComplete="current-password"
          />
          <button disabled={deleting} className="btn btn-sm whitespace-nowrap border-danger bg-danger text-white hover:opacity-90">
            {deleting ? 'Eliminando…' : 'Eliminar mi cuenta'}
          </button>
        </form>
      </div>
    );
  }

  return null;
}

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, dark, setTheme, toggleDark } = useTheme();
  const router = useRouter();
  const [openOption, setOpenOption] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-bg">
      <AppNav />

      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="mb-6 text-2xl font-bold text-text">Configuración</h1>

        {/* Lista de opciones estilo Facebook Lite */}
        <div className="space-y-1">
          {OPTIONS.map((opt) => (
            <div
              key={opt.key}
              role="button"
              tabIndex={0}
              onClick={() => setOpenOption(opt.key)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenOption(opt.key); } }}
              className={`group w-full flex items-center justify-between rounded-lg border border-border px-4 py-3 transition hover:bg-surface2 cursor-pointer ${openOption === opt.key ? 'bg-primary/10 text-primary' : ''}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-medium text-text">{opt.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="relative inline-flex" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  <span
                    tabIndex={0}
                    role="button"
                    aria-label={`Info: ${opt.description}`}
                    className="peer inline-flex h-5 w-5 items-center justify-center rounded-full text-muted hover:text-primary focus:text-primary focus:outline-none"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" />
                    </svg>
                  </span>
                  <span className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 w-56 rounded-lg bg-gray-900 px-3 py-2 text-xs text-white opacity-0 shadow-lg transition-opacity peer-hover:opacity-100 peer-focus:opacity-100">
                    {opt.description}
                  </span>
                </span>
                <svg className="h-4 w-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          ))}
        </div>

        {/* Modal que se abre al hacer clic */}
        {openOption && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
            onClick={() => setOpenOption(null)}
          >
            <div
              className="relative z-52 w-full max-w-md rounded-xl border border-border bg-surface shadow-float animate-fade-in"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setOpenOption(null)}
                className="absolute right-4 top-4 z-10 rounded-lg p-1 text-muted transition hover:bg-surface2 hover:text-text"
                aria-label="Cerrar"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              <div className="max-h-[90vh] overflow-y-auto rounded-xl [&>div]:pt-12">
                <SettingsModal isOpen={true} onClose={() => setOpenOption(null)} optionKey={openOption} key={openOption} />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}