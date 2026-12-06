<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfilePasswordUpdateRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\Guardian;
use App\Models\Staff;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

/**
 * プロフィール設定画面（運営向け・保護者向けの共通の1画面）。
 * ログイン中の保護者・スタッフ本人の基本情報とパスワードを変える。
 */
class ProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        /** @var Guardian|Staff $user */
        $user = $request->user();

        // 全ページで共有する auth.user は広げず、この画面で使うものだけを渡す
        return Inertia::render('settings/profile', [
            'profile' => [
                'name' => $user->name,
                'name_kana' => $user->name_kana,
                'email' => $user->email,
                'member_code' => $user->member_code,
                // スタッフのときだけ権限を渡す（保護者は null）
                'role' => $user instanceof Staff ? $user->role : null,
            ],
            // 新しいパスワードの欄の passwordrules（パスワード管理ソフトが決まりに合うパスワードを作るため）
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]);
    }

    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $user = $request->user();

        $user->fill($request->validated());
        $user->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'プロフィールを保存しました']);

        return to_route('profile.edit');
    }

    public function updatePassword(ProfilePasswordUpdateRequest $request): RedirectResponse
    {
        $user = $request->user();

        $user->password = $request->validated('password');
        $user->save();

        // 本人が意図して変更した操作のため、いま使っているこのセッションは
        // ログインしたまま維持し、同一アカウントの「他のセッション」だけを
        // 強制ログアウトさせる（他デバイスに残っていた古いパスワードの
        // セッションを締め出すため）。現在のセッション行は削除対象から
        // 除外しているため、パスワードリセット時に起きた「削除した自分の
        // セッション行が同じIDのまま復活する」問題は発生しない。
        $sessionColumn = $user instanceof Guardian ? 'guardian_id' : 'staff_id';

        DB::table('sessions')
            ->where($sessionColumn, $user->id)
            ->where('id', '!=', $request->session()->getId())
            ->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => 'パスワードを変更しました']);

        return to_route('profile.edit');
    }
}
