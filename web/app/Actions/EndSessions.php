<?php

namespace App\Actions;

use App\Models\Guardian;
use App\Models\Staff;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * 保護者・スタッフの、ログイン中のセッションをすべて終わらせる（パスワードを再発行したときなど）。
 *
 * セッションはデータベース（guard-aware-database）にあり、sessions テーブルの
 * guardian_id／staff_id に、そのセッションでログインしている人が入っている。
 */
class EndSessions
{
    public function handle(Guardian|Staff $user): void
    {
        $guard = $user instanceof Guardian ? 'guardian' : 'staff';
        $column = "{$guard}_id";

        // 今の操作をしているセッション（再発行したスタッフ自身）は消さない。
        // 同じブラウザで保護者としてもログインしているときに、スタッフまでログアウトしないようにするため
        $currentSessionId = request()->hasSession() ? request()->session()->getId() : null;

        DB::table('sessions')
            ->where($column, $user->getKey())
            ->when($currentSessionId !== null, fn ($query) => $query->where('id', '!=', $currentSessionId))
            ->delete();

        // 今のセッションでその人としてもログインしていれば、その人のログインだけを外す
        if (Auth::guard($guard)->id() === $user->getKey()) {
            Auth::guard($guard)->logout();
        }
    }
}
