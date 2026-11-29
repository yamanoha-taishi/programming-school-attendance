<?php

namespace App\Http\Requests\Admin;

use App\Models\Guardian;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * 保護者の登録・編集（admin.guardians.store／update）の入力チェック。
 * 会員番号・パスワードはサーバーが発行するので、ここでは受け取らない。
 */
class GuardianRequest extends FormRequest
{
    /**
     * 権限（full_access）はルートのミドルウェアで確認している
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * 入力の前後の空白を除き、名前カナのひらがな・半角カナ・全角の空白を、
     * 全角カタカナ・半角の空白にそろえる（ひらがなで入力しても通るように）
     */
    protected function prepareForValidation(): void
    {
        $kana = $this->input('name_kana');

        if (is_string($kana)) {
            $this->merge([
                'name_kana' => trim((string) preg_replace('/ +/', ' ', mb_convert_kana($kana, 'KVCs'))),
            ]);
        }
    }

    /**
     * @return array<string, array<int, ValidationRule|string|object>>
     */
    public function rules(): array
    {
        $guardian = $this->route('guardian');

        return [
            'name' => ['required', 'string', 'max:255'],
            'name_kana' => ['nullable', 'string', 'max:255', 'regex:/^[ァ-ヶー ]+$/u'],
            'email' => [
                'nullable',
                'string',
                'email',
                'max:255',
                Rule::unique(Guardian::class)
                    ->whereNull('deleted_at')
                    ->ignore($guardian instanceof Guardian ? $guardian->id : null),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name_kana.regex' => '名前カナは全角カタカナで入力してください。',
            'email.unique' => 'このメールアドレスは、ほかの保護者が使っています。',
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
        ];
    }
}
