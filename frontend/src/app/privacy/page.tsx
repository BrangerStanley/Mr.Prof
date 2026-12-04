import Link from 'next/link';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-bg">
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link href="/login" className="text-sm text-primary hover:underline">
          ← Volver
        </Link>

        <h1 className="mt-4 text-2xl font-bold text-text">Política de privacidad</h1>
        <p className="mt-1 text-sm text-muted">Última actualización: 26 de noviembre de 2026</p>

        <div className="card mt-6 space-y-5 p-6 text-sm leading-relaxed text-text">
          <section>
            <h2 className="font-semibold">1. Responsable del tratamiento</h2>
            <p className="mt-1 text-muted">
              Mr.Prof es una aplicación de gestión académica para docentes. Esta política
              describe qué datos se recaban, con qué fin y qué derechos tienes sobre ellos.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">2. Datos que recopilamos</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>
                <strong className="text-text">Tu cuenta:</strong> nombre, correo electrónico
                y contraseña (guardada cifrada).
              </li>
              <li>
                <strong className="text-text">Datos de alumnos:</strong> nombre, cédula de
                identidad, correo, teléfono y fecha de nacimiento que tú registras.
              </li>
              <li>
                <strong className="text-text">Académico:</strong> notas, rúbricas,
                asistencias e inscripciones.
              </li>
              <li>
                <strong className="text-text">Documentos:</strong> archivos que subes al
                expediente de un alumno (pueden incluir información sensible).
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold">3. Finalidad y base legal</h2>
            <p className="mt-1 text-muted">
              Los datos se usan exclusivamente para prestar el servicio de gestión académica
              que solicitaste (ejecución del contrato) y, si lo activas, para enviarte el
              reporte semanal por correo. No se venden ni se comparten con terceros con fines
              publicitarios.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">4. Almacenamiento y seguridad</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
              <li>Servidores propios con conexión cifrada (HTTPS).</li>
              <li>Los documentos se guardan en un almacén privado: solo tú puedes acceder.</li>
              <li>Contraseñas cifradas con hashing (bcrypt).</li>
              <li>Sesiones con expiración (7 días) y posibilidad de cerrarlas todas.</li>
              <li>Acceso restringido: cada docente solo ve sus propios datos.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-semibold">5. Correo electrónico</h2>
            <p className="mt-1 text-muted">
              Usamos tu correo para verificación de cuenta, restablecimiento de contraseña y,
              si lo activas, el reporte semanal. Nunca enviamos publicidad.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">6. Conservación</h2>
            <p className="mt-1 text-muted">
              Tus datos se conservan mientras exista tu cuenta. Puedes eliminarlos en
              cualquier momento desde <strong>Configuración → Zona de peligro</strong>; el
              borrado es inmediato, total e irreversible (datos, documentos y respaldos).
            </p>
          </section>

          <section>
            <h2 className="font-semibold">7. Tus derechos</h2>
            <p className="mt-1 text-muted">
              Puedes acceder, rectificar o eliminar tus datos en la propia aplicación
              (Configuración) o escribiéndonos. Si consideras que el tratamiento no se ajusta
              a la normativa, puedes reclamar ante la autoridad de protección de datos
              competente.
            </p>
          </section>

          <section>
            <h2 className="font-semibold">8. Contacto</h2>
            <p className="mt-1 text-muted">
              Para dudas sobre privacidad o datos personales, contacta al responsable del
              servicio a través del correo de soporte indicado en la tienda.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
