<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\Concerns\NormalizesPersonName;
use App\Models\Staff;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * スタッフの登録・編集（admin.staff.store／update）の入力チェック。
 * 会員番号・パスワードはサーバーが発行するので、ここでは受け取らない。
 */
class StaffRequest extends FormRequest
{
    // 名前・名前カナの空白を半角1つにそろえ、カナを全角カタカナにしてからチェックする
    use NormalizesPersonName;

    /**
     * 権限（full_access）はルートのミドルウェアで確認している
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, ValidationRule|string|object>>
     */
    public function rules(): array
    {
        $staff = $this->route('staff');

        return [
            'name' => ['required', 'string', 'max:255'],
            // スタッフの名前カナは必須（保護者と違う）
            'name_kana' => ['required', 'string', 'max:255', 'regex:/^[ァ-ヶー ]+$/u'],
            'email' => [
                'nullable',
                'string',
                'email',
                'max:255',
                // 削除されていないスタッフの中だけで比べる（保護者と同じアドレスは登録できる）
                Rule::unique(Staff::class)
                    ->whereNull('deleted_at')
                    ->ignore($staff instanceof Staff ? $staff->id : null),
            ],
            'role' => ['required', Rule::in(Staff::ROLES)],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * 自分の権限は変えられない（自分を「出席記録のみ」に下げると、管理画面に入れなくなるため）。
     * 画面では表示だけにしているが、送られた権限が今の権限と違うときもエラーにする
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $staff = $this->route('staff');

                if (! $staff instanceof Staff || ! $staff->is($this->user('staff'))) {
                    return;
                }

                if ($this->input('role') !== $staff->role) {
                    $validator->errors()->add('role', '自分の権限は変えられません。');
                }
            },
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name_kana.regex' => '名前カナは全角カタカナで入力してください。',
            'email.unique' => 'このメールアドレスは、ほかのスタッフが使っています。',
            'role.required' => '権限を選んでください。',
            'role.in' => '権限は、選択肢の中から選んでください。',
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => '名前',
            'name_kana' => '名前カナ',
            'note' => '特記事項',
        ];
    }
}
