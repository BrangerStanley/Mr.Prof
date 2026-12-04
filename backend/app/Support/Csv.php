<?php

namespace App\Support;

/**
 * Protección contra inyección de fórmulas en CSV (OWASP).
 * Un valor que empieza con =, +, -, @, tab o CR se ejecuta
 * como fórmula al abrir el archivo en Excel/Sheets.
 */
class Csv
{
    public static function safe(mixed $value): mixed
    {
        if (! is_string($value) || $value === '') {
            return $value;
        }

        if (preg_match('/\A[=+\-@\t\r]/', $value)) {
            return "'".$value;
        }

        return $value;
    }

    /**
     * Aplica safe() a cada elemento de una fila antes de fputcsv().
     */
    public static function row(array $row): array
    {
        return array_map([self::class, 'safe'], $row);
    }
}
