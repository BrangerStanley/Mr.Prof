<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
</head>
<body style="font-family: Arial, Helvetica, sans-serif; color: #1f2937; line-height: 1.6;">
    <h2 style="color: #2c5f7c; margin-bottom: 4px;">Reporte semanal — Mr. Prof</h2>
    <p style="margin-top: 0; color: #6b7280;">Semana del {{ $weekLabel }}</p>

    <p>Hola,</p>
    <p>
        Adjunto encontrarás el reporte semanal de tu actividad docente
        (<strong>notas</strong> y <strong>asistencias</strong>) en dos formatos:
    </p>
    <ul>
        <li><strong>PDF</strong> — resumen legible por materia.</li>
        <li><strong>CSV</strong> — datos completos para abrir en Excel o Google Sheets.</li>
    </ul>

    <table cellpadding="8" cellspacing="0" border="0" style="border-collapse: collapse; margin: 16px 0;">
        <tr>
            <td style="background: #eef4f8; border: 1px solid #d1d9e0; font-weight: bold;">Materias</td>
            <td style="border: 1px solid #d1d9e0; text-align: center;">{{ $summary['subjects_count'] ?? 0 }}</td>
        </tr>
        <tr>
            <td style="background: #eef4f8; border: 1px solid #d1d9e0; font-weight: bold;">Alumnos con datos</td>
            <td style="border: 1px solid #d1d9e0; text-align: center;">{{ $summary['students_count'] ?? 0 }}</td>
        </tr>
    </table>

    <p style="color: #6b7280; font-size: 13px;">
        Este correo se genera automáticamente cada viernes. Puedes desactivarlo
        desde Configuración &rarr; Reporte semanal.
    </p>
</body>
</html>
