<?php

namespace Database\Factories;

use App\Models\Guardian;
use Database\Factories\Support\JapaneseNames;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/**
 * @extends Factory<Guardian>
 */
class GuardianFactory extends Factory
{
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $lastName = fake()->randomElement(JapaneseNames::FAMILY_LAST_NAMES);
        $firstName = fake()->randomElement(JapaneseNames::GUARDIAN_FIRST_NAMES);

        return [
            'member_code' => str_pad((string) fake()->unique()->numberBetween(1, 4999), 4, '0', STR_PAD_LEFT),
            'name' => "{$lastName['kanji']} {$firstName['kanji']}",
            'name_kana' => "{$lastName['kana']} {$firstName['kana']}",
            'email' => fake()->unique()->safeEmail(),
            'password' => static::$password ??= Hash::make('password'),
        ];
    }
}
