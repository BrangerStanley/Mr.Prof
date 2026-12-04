<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Usuario de prueba para desarrollo
        User::firstOrCreate(
            ['email' => 'docente@mrprof.test'],
            [
                'name' => 'Profesor Demo',
                'password' => Hash::make('password'),
                'role' => 'DOCENTE',
                'national_id' => '1234567890',
            ]
        );
    }
}
