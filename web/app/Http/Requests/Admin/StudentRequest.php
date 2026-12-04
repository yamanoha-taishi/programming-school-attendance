<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\Concerns\NormalizesPersonName;
use App\Models\Guardian;
use App\Models\SchoolClass;
use App\Models\Section;
use App\Models\Student;
use App\Support\StudentPeriods;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * 生徒の登録・編集（admin.students.store／update）の入力チェック。
 * 仕様は docs/design/ルーティング設計.md の「生徒一覧・登録編集画面の詳細」。
 *
 * 休会は年月（「2026-12」）で受け取り、保存するときに開始月の1日・終了月の末日にする。
 * 退会した生徒の編集では、授業クラス・授業実施単位・休会・退会日は受け取らない（再入会で行う）。
 * 定員の確かめは、授業実施単位の行をロックしてから数えるので、コントローラーで行う。
 */
class StudentRequest extends FormRequest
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
     * @return array<string, array<int, ValidationRule|Closure|string|object>>
     */
    public function rules(): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'name_kana' => ['required', 'string', 'max:255', 'regex:/^[ァ-ヶー ]+$/u'],
            'grade' => ['required', Rule::in(Student::GRADES)],
            'gender' => ['nullable', Rule::in(array_keys(Student::GENDERS))],
            'guardian_id' => ['required', 'integer', Rule::exists(Guardian::class, 'id')->whereNull('deleted_at')],
            'note' => ['nullable', 'string', 'max:1000'],
        ];

        // 退会した生徒は、授業・休会・退会日を受け取らない（再入会で選び直す）
        if ($this->isWithdrawnStudent()) {
            return $rules;
        }

        $student = $this->student();

        return [
            ...$rules,
            ...self::placementRules(),
            // 開始月は、ふだんの月（先月〜1年先）と「もっと前の月」（先々月〜1年前）のどちらも受け付ける
            'leave_from' => ['nullable', 'date_format:Y-m', Rule::in([
                ...StudentPeriods::leaveFromMonths($student?->leave_from),
                ...StudentPeriods::earlierLeaveMonths($student?->leave_from),
            ])],
            'leave_until' => ['nullable', 'date_format:Y-m', Rule::in(StudentPeriods::leaveMonths($student?->leave_until))],
            // 退会日は編集のときだけ。登録のときは受け取らない
            'withdrawn_on' => $student === null
                ? ['prohibited']
                : ['nullable', 'date_format:Y-m-d', $this->withdrawalDateInRange($student)],
        ];
    }

    /**
     * 授業クラスと授業実施単位（登録・編集・再入会で共通）。
     * 授業実施単位は、選んだ授業クラスの授業を行うものに限る（基礎クラスは同じ名前、応用クラスは「B」）
     *
     * @return array<string, array<int, Closure|string|object>>
     */
    public static function placementRules(): array
    {
        return [
            'school_class_id' => ['required', 'integer', Rule::exists(SchoolClass::class, 'id')->whereNull('deleted_at')],
            'section_id' => [
                'required',
                'integer',
                function (string $attribute, mixed $value, Closure $fail) {
                    $schoolClass = SchoolClass::find(request()->integer('school_class_id'));
                    $section = is_numeric($value) ? Section::find((int) $value) : null;

                    if ($schoolClass !== null && ($section === null || $section->name !== $schoolClass->sectionName())) {
                        $fail('曜日・時間は、選んだ授業クラスのものから選んでください。');
                    }
                },
            ],
        ];
    }

    /**
     * 休会の終了月：開始月なしでは選べない。開始月と同じか後の月にする
     *
     * @return array<int, Closure>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                $from = $this->input('leave_from');
                $until = $this->input('leave_until');

                if ($validator->errors()->hasAny(['leave_from', 'leave_until']) || ! is_string($until) || $until === '') {
                    return;
                }

                if (! is_string($from) || $from === '') {
                    $validator->errors()->add('leave_until', '休会の終了月だけは選べません。開始月も選んでください。');
                } elseif ($until < $from) {
                    $validator->errors()->add('leave_until', '休会の終了月は、開始月と同じか後の月にしてください。');
                }
            },
        ];
    }

    /**
     * 保存する値。休会の年月を日付にする（開始月の1日・終了月の末日）。
     * 退会した生徒の編集では、授業・休会・退会日を含めない
     *
     * @return array<string, mixed>
     */
    public function studentAttributes(): array
    {
        $validated = $this->validated();

        if ($this->isWithdrawnStudent()) {
            return $validated;
        }

        $from = $validated['leave_from'] ?? null;
        $until = $validated['leave_until'] ?? null;

        return [
            ...$validated,
            'leave_from' => $from === null ? null : Carbon::parse("{$from}-01")->toDateString(),
            'leave_until' => $until === null ? null : Carbon::parse("{$until}-01")->endOfMonth()->toDateString(),
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name_kana.regex' => '名前カナは全角カタカナで入力してください。',
            'guardian_id.required' => '保護者を選んでください。',
            // 選んだ保護者が、保存の直前にほかの人に削除されたとき
            'guardian_id.exists' => '選んだ保護者は削除されています。保護者を選び直してください。',
            'guardian_id.integer' => '保護者は、一覧の中から選んでください。',
            'gender.in' => '性別は、選択肢の中から選んでください。',
            ...self::placementMessages(),
            'leave_from.in' => '休会の開始月は、選択肢の中から選んでください。',
            'leave_from.date_format' => '休会の開始月は、選択肢の中から選んでください。',
            'leave_until.in' => '休会の終了月は、選択肢の中から選んでください。',
            'leave_until.date_format' => '休会の終了月は、選択肢の中から選んでください。',
            'withdrawn_on.date_format' => '退会日は、選択肢の中から選んでください。',
        ];
    }

    /**
     * 学年・授業クラス・授業実施単位を選ぶ欄の文（登録・編集・再入会で共通）。
     * 選ぶ欄なので、選択肢に無い値（削除された授業クラスなど）が来たときも「選んでください」の形にする
     *
     * @return array<string, string>
     */
    public static function placementMessages(): array
    {
        return [
            'grade.required' => '学年を選んでください。',
            'grade.in' => '学年は、選択肢の中から選んでください。',
            'school_class_id.required' => '授業クラスを選んでください。',
            'school_class_id.integer' => '授業クラスは、選択肢の中から選んでください。',
            'school_class_id.exists' => '選んだ授業クラスは削除されています。授業クラスを選び直してください。',
            'section_id.required' => '曜日・時間を選んでください。',
            'section_id.integer' => '曜日・時間は、選択肢の中から選んでください。',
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
            'grade' => '学年',
            'gender' => '性別',
            'guardian_id' => '保護者',
            'school_class_id' => '授業クラス',
            'section_id' => '曜日・時間',
            'note' => '特記事項',
            'leave_from' => '休会の開始月',
            'leave_until' => '休会の終了月',
            'withdrawn_on' => '退会日',
        ];
    }

    /**
     * 編集している生徒（登録のときは null）
     */
    public function student(): ?Student
    {
        $student = $this->route('student');

        return $student instanceof Student ? $student : null;
    }

    /**
     * 退会した生徒（退会日が今日より前）の編集か
     */
    public function isWithdrawnStudent(): bool
    {
        return $this->student()?->isEnrolledOn(today()->toDateString()) === false;
    }

    /**
     * 退会日は、先月末から1年先の月末まで（保存済みの値は範囲の外でも受け付ける）
     */
    private function withdrawalDateInRange(Student $student): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($student) {
            if (! is_string($value) || $value === $student->withdrawn_on?->toDateString()) {
                return;
            }

            [$first, $last] = StudentPeriods::withdrawalRange();

            if ($value < $first || $value > $last) {
                $fail('退会日は、選択肢の範囲の中で選んでください。');
            }
        };
    }
}
