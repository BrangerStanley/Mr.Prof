<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #1f2937; }
        h1 { font-size: 18px; color: #2c5f7c; margin-bottom: 2px; }
        h2 { font-size: 13px; color: #2c5f7c; margin: 18px 0 6px 0; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
        .meta { color: #64748b; font-size: 9px; margin-bottom: 12px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
        th { background: #eef4f8; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.4px; }
        th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; }
        td.num, th.num { text-align: right; font-family: DejaVu Sans Mono, monospace; }
        .ok { color: #15803d; font-weight: bold; }
        .bad { color: #b91c1c; font-weight: bold; }
        .section-title { font-size: 11px; font-weight: bold; color: #334155; margin: 14px 0 4px 0; }
        .footer { margin-top: 16px; font-size: 8px; color: #94a3b8; border-top: 1px solid #cbd5e1; padding-top: 6px; }
    </style>
</head>
<body>
    <h1>Reporte semanal — {{ $meta['app'] }}</h1>
    <div class="meta">
        Semana del {{ $meta['week_label'] }} · Generado: {{ $meta['generated_at'] }}<br>
        Docente: {{ $meta['user']['name'] }} ({{ $meta['user']['email'] }})
    </div>

    @forelse ($subjects as $subject)
        <h2>{{ $subject['name'] }}{{ $subject['code'] ? ' ('.$subject['code'].')' : '' }}
            <span style="font-weight: normal; font-size: 9px; color: #64748b;">
                — Total {{ $subject['max_score'] }}, aprueba desde {{ $subject['passing_score'] }}
            </span>
        </h2>

        <div class="section-title">Notas</div>
        <table>
            <thead>
                <tr>
                    <th style="width: 12%;">Cédula</th>
                    <th>Alumno</th>
                    @foreach ($subject['rubrics'] as $rubric)
                        <th class="num">{{ $rubric['title'] }}<br>({{ $rubric['weight_points'] }} pts)</th>
                    @endforeach
                    <th class="num">Total</th>
                    <th style="width: 10%;">Estado</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($subject['grades'] as $row)
                    <tr>
                        <td>{{ $row['national_id'] ?? 'S/C' }}</td>
                        <td>{{ $row['full_name'] }}</td>
                        @foreach ($row['scores'] as $score)
                            <td class="num">{{ number_format($score, 2) }}</td>
                        @endforeach
                        <td class="num"><strong>{{ number_format($row['total'], 2) }}</strong></td>
                        <td class="{{ $row['state'] === 'Aprobado' ? 'ok' : 'bad' }}">{{ $row['state'] }}</td>
                    </tr>
                @empty
                    <tr><td colspan="{{ count($subject['rubrics']) + 4 }}" style="text-align: center; color: #94a3b8;">Sin alumnos inscritos</td></tr>
                @endforelse
            </tbody>
        </table>

        <div class="section-title">Asistencia</div>
        <table>
            <thead>
                <tr>
                    <th style="width: 12%;">Cédula</th>
                    <th>Alumno</th>
                    <th class="num">Presentes</th>
                    <th class="num">Ausentes</th>
                    <th class="num">Tardes</th>
                    <th class="num">Justificados</th>
                    <th class="num">Sesiones</th>
                    <th class="num">% Asistencia</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($subject['attendance'] as $row)
                    <tr>
                        <td>{{ $row['national_id'] ?? 'S/C' }}</td>
                        <td>{{ $row['full_name'] }}</td>
                        <td class="num">{{ $row['presente'] }}</td>
                        <td class="num">{{ $row['ausente'] }}</td>
                        <td class="num">{{ $row['tarde'] }}</td>
                        <td class="num">{{ $row['justificado'] }}</td>
                        <td class="num">{{ $row['registered'] }}</td>
                        <td class="num {{ $row['percentage'] >= 75 ? 'ok' : 'bad' }}">{{ $row['percentage'] }}%</td>
                    </tr>
                @empty
                    <tr><td colspan="8" style="text-align: center; color: #94a3b8;">Sin alumnos inscritos</td></tr>
                @endforelse
            </tbody>
        </table>
    @empty
        <p>No hay materias registradas para reportar.</p>
    @endforelse

    <div class="footer">
        Generado por Mr. Prof · Contiene solo notas y asistencias (sin documentos ni datos médicos).
    </div>
</body>
</html>
