<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StudentRequest;
use App\Models\Attendance;
use App\Models\Guardian;
use App\Models\SchoolClass;
use App\Models\Section;
use App\Models\Student;
use App\Support\LikeSearch;
use App\Support\StudentPeriods;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * 生徒一覧・登録編集画面。仕様は docs/design/ルーティング設計.md の「生徒一覧・登録編集画面の詳細」
 *
 * 「在籍中」は、退会日（withdrawn_on）が無いか今日以降の生徒。「退会した生徒」は、退会日が今日より前の生徒。
 */
class StudentController extends Controller
{
    /**
     * 名前・カナから、半角・全角の空白を除いて比べる SQL（保護者一覧と同じ）
     */
    private const NAME_LIKE = "replace(replace(name, ' ', ''), '　', '') ".LikeSearch::LIKE;

    private const NAME_KANA_LIKE = "replace(replace(name_kana, ' ', ''), '　', '') ".LikeSearch::LIKE;

    /** 曜日・時間を並べる順 */
    private const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];

    /** 退会した生徒の画面を開くときの ?status= */
    private const WITHDRAWN = 'withdrawn';

    public function index(Request $request): Response
    {
        $today = today()->toDateString();
        $withdrawn = $request->query('status') === self::WITHDRAWN;
        $search = trim((string) mb_convert_kana((string) $request->query('q', ''), 's'));

        // 空白は無視して比べる（「佐藤はると」でも「佐藤 はると」でも当たる）
        $keyword = (string) preg_replace('/\s+/u', '', $search);

        // 今見ている側（在籍中／退会した生徒）
        $side = fn () => $withdrawn
            ? Student::query()->withdrawnBefore($today)
            : Student::query()->enrolledOn($today);

        $query = $side()
            ->with(['schoolClass', 'section'])
            ->when($keyword !== '', fn (Builder $query) => $query
                ->where(fn (Builder $where) => $this->matches($where, $keyword)))
            ->when(
                $withdrawn,
                fn (Builder $query) => $query->orderByDesc('withdrawn_on')->orderBy('name_kana'),
                fn (Builder $query) => $query->orderBy('name_kana'),
            )
            ->orderBy('id');

        $students = $query->get()->map(fn (Student $student) => [
            'id' => $student->id,
            'name' => $student->name,
            'name_kana' => $student->name_kana,
            'grade' => $student->grade,
            'school_class' => $student->schoolClass?->display_name,
            'weekday' => $student->section?->weekday,
            'leave_from' => $student->leave_from?->toDateString(),
            'leave_until' => $student->leave_until?->toDateString(),
            'withdrawn_on' => $student->withdrawn_on?->toDateString(),
        ]);

        return Inertia::render('admin/students/index', [
            'students' => $students,
            'status' => $withdrawn ? self::WITHDRAWN : 'enrolled',
            'total' => $side()->count(),
            'withdrawnTotal' => Student::query()->withdrawnBefore($today)->count(),
            'search' => $search,
            'today' => $today,
        ]);
    }

    public function create(Request $request): Response
    {
        $guardianId = $request->integer('guardian');

        return Inertia::render('admin/students/create', [
            ...$this->formOptions(),
            // 保護者の編集画面の「＋ 生徒を追加」から来たときは、その保護者を選んだ状態で始める
            'guardianId' => Guardian::whereKey($guardianId)->exists() ? $guardianId : null,
            // 保護者の編集画面から開いたときの、開いた元の保護者（戻り先）
            'fromGuardianId' => $this->fromGuardianId($request),
            'leaveFromMonths' => StudentPeriods::leaveFromMonths(),
            'leaveEarlierMonths' => StudentPeriods::earlierLeaveMonths(),
            'leaveUntilMonths' => StudentPeriods::leaveMonths(),
        ]);
    }

    public function store(StudentRequest $request): RedirectResponse
    {
        $attributes = $request->studentAttributes();

        $student = DB::transaction(function () use ($attributes) {
            $this->ensureSectionHasRoom((int) $attributes['section_id']);

            return Student::create($attributes);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => "{$student->name}さんを登録しました"]);

        return $this->redirectAfterSave($request, $student);
    }

    public function edit(Request $request, Student $student): Response
    {
        $today = today()->toDateString();

        return Inertia::render('admin/students/edit', [
            ...$this->formOptions(),
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'name_kana' => $student->name_kana,
                'grade' => $student->grade,
                'gender' => $student->gender,
                'guardian_id' => $student->guardian_id,
                'school_class_id' => $student->school_class_id,
                'section_id' => $student->section_id,
                'note' => $student->note,
                'leave_from' => $student->leave_from?->format('Y-m'),
                'leave_until' => $student->leave_until?->format('Y-m'),
                'withdrawn_on' => $student->withdrawn_on?->toDateString(),
                'withdrawn' => ! $student->isEnrolledOn($today),
            ],
            // 授業を変えたとき・退会日を決めたときに、出席記録・一覧に出なくなる記録があることを知らせるため
            'upcomingAttendanceDates' => $this->upcomingAttendanceDates($student),
            // 保護者の編集画面から開いたときの、開いた元の保護者（戻り先）
            'fromGuardianId' => $this->fromGuardianId($request, $student),
            'leaveFromMonths' => StudentPeriods::leaveFromMonths($student->leave_from),
            'leaveEarlierMonths' => StudentPeriods::earlierLeaveMonths($student->leave_from),
            'leaveUntilMonths' => StudentPeriods::leaveMonths($student->leave_until),
            'withdrawalMonthEnds' => StudentPeriods::withdrawalMonthEnds($student->withdrawn_on),
            'withdrawalRange' => StudentPeriods::withdrawalRange(),
            'today' => $today,
        ]);
    }

    public function update(StudentRequest $request, Student $student): RedirectResponse
    {
        $attributes = $request->studentAttributes();

        DB::transaction(function () use ($student, $attributes) {
            // 定員は、授業実施単位を変えたときだけ確かめる（変えていなければ、6名を超えていても保存できる）
            if (isset($attributes['section_id']) && (int) $attributes['section_id'] !== $student->section_id) {
                $this->ensureSectionHasRoom((int) $attributes['section_id'], $student);
            }

            $student->update($attributes);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => '保存しました']);

        return $this->redirectAfterSave($request, $student);
    }

    /**
     * 退会した生徒の再入会。学年・授業クラス・授業実施単位を選び直し、退会日と休会期間を消す
     */
    public function rejoin(Request $request, Student $student): RedirectResponse
    {
        if ($student->isEnrolledOn(today()->toDateString())) {
            throw ValidationException::withMessages([
                'student' => 'この生徒は退会していません。',
            ]);
        }

        $validated = $request->validate([
            'grade' => ['required', Rule::in(Student::GRADES)],
            ...StudentRequest::placementRules(),
        ], [
            'grade.required' => '学年を選んでください。',
            'school_class_id.required' => '授業クラスを選んでください。',
            'section_id.required' => '曜日・時間を選んでください。',
        ], [
            'grade' => '学年',
            'school_class_id' => '授業クラス',
            'section_id' => '曜日・時間',
        ]);

        DB::transaction(function () use ($student, $validated) {
            // 退会した生徒は数に入っていないので、同じ授業実施単位に戻るときも確かめる
            $this->ensureSectionHasRoom((int) $validated['section_id'], $student);

            $student->update([
                ...$validated,
                'withdrawn_on' => null,
                'leave_from' => null,
                'leave_until' => null,
            ]);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => "{$student->name}さんを再入会にしました"]);

        return to_route('admin.students.edit', [
            'student' => $student,
            ...$this->fromGuardianQuery($this->fromGuardianId($request, $student)),
        ]);
    }

    public function destroy(Request $request, Student $student): RedirectResponse
    {
        // 論理削除。まちがえて登録した生徒を消すときに使う（退会は退会日で扱う）。出席記録は消さない
        $student->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => "{$student->name}さんを削除しました"]);

        $fromGuardianId = $this->fromGuardianId($request, $student);

        if ($fromGuardianId !== null) {
            return to_route('admin.guardians.edit', $fromGuardianId);
        }

        return to_route('admin.students.index');
    }

    /**
     * 登録・編集画面で選ぶもの：保護者を選ぶシートの保護者の全員と、授業クラスごとの曜日・時間（在籍中の人数つき）
     *
     * @return array<string, mixed>
     */
    private function formOptions(): array
    {
        $today = today()->toDateString();

        $guardians = Guardian::query()
            ->with(['students' => fn ($students) => $students->enrolledOn($today)->orderBy('id')])
            ->orderBy('member_code')
            ->get()
            ->map(fn (Guardian $guardian) => [
                'id' => $guardian->id,
                'member_code' => $guardian->member_code,
                'name' => $guardian->name,
                'name_kana' => $guardian->name_kana,
                'students' => $guardian->students->pluck('name')->all(),
            ]);

        // 授業実施単位ごとの在籍中の人数（休会中の生徒も数える）
        $counts = Student::query()
            ->enrolledOn($today)
            ->selectRaw('section_id, count(*) as aggregate')
            ->groupBy('section_id')
            ->pluck('aggregate', 'section_id');

        $sections = Section::query()
            ->get()
            ->sortBy(fn (Section $section) => [array_search($section->weekday, self::WEEKDAYS, true), $section->start_time])
            ->values();

        $schoolClasses = SchoolClass::query()
            ->orderBy('id')
            ->get()
            ->map(fn (SchoolClass $schoolClass) => [
                'id' => $schoolClass->id,
                'display_name' => $schoolClass->display_name,
                'sections' => $sections
                    ->filter(fn (Section $section) => $section->name === $schoolClass->sectionName())
                    ->map(fn (Section $section) => [
                        'id' => $section->id,
                        'weekday' => $section->weekday,
                        'start_time' => substr((string) $section->start_time, 0, 5),
                        'end_time' => substr((string) $section->end_time, 0, 5),
                        'count' => (int) ($counts[$section->id] ?? 0),
                    ])
                    ->values()
                    ->all(),
            ]);

        return [
            'guardians' => $guardians,
            'schoolClasses' => $schoolClasses,
            'grades' => Student::GRADES,
            'capacity' => Student::SECTION_CAPACITY,
        ];
    }

    /**
     * 選んだ授業実施単位が満員ならエラーにする。数える人は、在籍中（休会中を含む）で、編集・再入会している生徒自身を除く。
     * 同時に登録しても6名を超えないよう、数えるあいだは授業実施単位の行をロックする（トランザクションの中で呼ぶ）
     */
    private function ensureSectionHasRoom(int $sectionId, ?Student $except = null): void
    {
        Section::whereKey($sectionId)->lockForUpdate()->first();

        $count = Student::query()
            ->where('section_id', $sectionId)
            ->enrolledOn(today()->toDateString())
            ->when($except !== null, fn (Builder $query) => $query->whereKeyNot($except->id))
            ->count();

        if ($count >= Student::SECTION_CAPACITY) {
            throw ValidationException::withMessages([
                'section_id' => '選んだ曜日・時間は満員です。ほかの曜日・時間を選んでください。',
            ]);
        }
    }

    /**
     * その生徒の出席記録（欠席・遅刻の事前連絡、補講予定）のうち、元の授業回か補講先の授業回の日付が今日以降のもの
     * （元の授業回の日付の古い順。記録1件につき1つ）。元の授業回の日付と、補講先の日付（無ければ null）を渡す。
     * 画面で、授業を変えたときは元の授業回が今日以降の件数を、退会日を決めたときは、
     * 元の授業回か補講先のどちらかが退会日より後で今日以降の件数を数える
     *
     * @return list<array{lesson_date: string, makeup_lesson_date: string|null}>
     */
    private function upcomingAttendanceDates(Student $student): array
    {
        $today = today()->toDateString();

        return array_values(Attendance::query()
            ->where('student_id', $student->id)
            ->where(fn (Builder $query) => $query
                ->whereHas('lesson', fn (Builder $query) => $query->whereDate('date', '>=', $today))
                ->orWhereHas('makeupLesson', fn (Builder $query) => $query->whereDate('date', '>=', $today)))
            ->with(['lesson', 'makeupLesson'])
            ->get()
            ->map(fn (Attendance $attendance) => [
                'lesson_date' => $attendance->lesson->date->toDateString(),
                'makeup_lesson_date' => $attendance->makeupLesson?->date->toDateString(),
            ])
            ->sortBy('lesson_date')
            ->all());
    }

    /**
     * 保護者の編集画面から開いたときの、開いた元の保護者の ID（?from=guardian&guardian=ID）。
     * 編集で保護者を変えて保存しても、開いた元の保護者の編集画面に戻すため、ID を持ち回す。
     * guardian が無い・見つからないときは、編集している生徒の今の保護者にする
     */
    private function fromGuardianId(Request $request, ?Student $student = null): ?int
    {
        if ($request->query('from') !== 'guardian') {
            return null;
        }

        $guardianId = (int) $request->query('guardian');

        if (Guardian::whereKey($guardianId)->exists()) {
            return $guardianId;
        }

        return $student?->guardian_id;
    }

    /**
     * 戻り先の保護者の編集画面へ持ち回すクエリ（?from=guardian&guardian=ID）
     *
     * @return array<string, string|int>
     */
    private function fromGuardianQuery(?int $guardianId): array
    {
        return $guardianId === null ? [] : ['from' => 'guardian', 'guardian' => $guardianId];
    }

    /**
     * 保存したあとの行き先。保護者の編集画面から開いたときは、開いた元の保護者の編集画面へ戻す
     */
    private function redirectAfterSave(Request $request, Student $student): RedirectResponse
    {
        $fromGuardianId = $this->fromGuardianId($request, $student);

        if ($fromGuardianId !== null) {
            return to_route('admin.guardians.edit', $fromGuardianId);
        }

        // 退会した生徒を直したときは、退会した生徒の一覧へ戻す（同じ側に戻す）
        if (! $student->isEnrolledOn(today()->toDateString())) {
            return to_route('admin.students.index', ['status' => self::WITHDRAWN]);
        }

        return to_route('admin.students.index');
    }

    /**
     * 生徒の名前・カナ、保護者の名前・カナのどれかに、検索の文字が含まれる（会員番号は対象にしない）。
     * 名前・カナは空白を除いてから比べる。カナは、ひらがな・半角カナで入力しても見つかるように、全角カタカナに直して比べる
     *
     * @param  Builder<Student>  $where
     */
    private function matches(Builder $where, string $keyword): void
    {
        $like = LikeSearch::contains($keyword);
        $kanaLike = LikeSearch::contains(mb_convert_kana($keyword, 'KVC'));

        $where->whereRaw(self::NAME_LIKE, [$like])
            ->orWhereRaw(self::NAME_KANA_LIKE, [$kanaLike])
            ->orWhereHas('guardian', fn (Builder $guardians) => $guardians
                ->whereRaw(self::NAME_LIKE, [$like])
                ->orWhereRaw(self::NAME_KANA_LIKE, [$kanaLike]));
    }
}
