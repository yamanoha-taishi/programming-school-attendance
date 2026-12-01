<?php

namespace App\Actions;

use App\Models\Guardian;
use App\Models\Staff;

class IssueInitialPassword
{
    /**
     * 初期パスワードに使う文字。口で伝えることがあるため、
     * 見分けにくい文字（0とO・o、1とlとI、2とZ、5とS、8とB など）を除いている。
     */
    private const CHARACTERS = 'abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXY34679';

    private const LENGTH = 10;

    public function handle(Guardian|Staff $user): string
    {
        $password = self::generate();

        // Guardian・Staffともに'password' => 'hashed'キャストを持つため、
        // 平文を代入するだけで保存時にハッシュ化される
        // （NewPasswordController・ProfileControllerと同じ方針で統一）。
        $user->password = $password;
        $user->save();

        return $password;
    }

    /**
     * 初期パスワードを作る（保存はしない）。英字の大文字・小文字・数字をそれぞれ1文字以上含める
     */
    public static function generate(): string
    {
        $last = strlen(self::CHARACTERS) - 1;

        do {
            $password = '';
            for ($i = 0; $i < self::LENGTH; $i++) {
                $password .= self::CHARACTERS[random_int(0, $last)];
            }
        } while (
            preg_match('/[a-z]/', $password) !== 1
            || preg_match('/[A-Z]/', $password) !== 1
            || preg_match('/[0-9]/', $password) !== 1
        );

        return $password;
    }
}
