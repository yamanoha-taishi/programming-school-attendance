<?php

namespace App\Http\Controllers\Admin;

use App\Actions\EndSessions;
use App\Actions\IssueInitialPassword;
use App\Actions\IssueMemberCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\GuardianRequest;
use App\Models\Guardian;
use App\Models\Student;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * 保護者一覧・登録編集画面。仕様は docs/design/ルーティング設計.md の「保護者一覧・登録編集画面の詳細」
 */
class GuardianController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) mb_convert_kana((string) $request->query('q', ''), 's'));

        $query = Guardian::query()
            ->with(['students' => fn ($students) => $students->orderBy('id')])
            ->orderBy('member_code');

        // 空白で区切った語を、すべて含む保護者だけにする
        foreach (preg_split('/\s+/u', $search, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $word) {
            $query->where(fn (Builder $where) => $this->matches($where, $word));
        }

        $guardians = $query->get()->map(fn (Guardian $guardian) => [
            'id' => $guardian->id,
            'member_code' => $guardian->member_code,
            'name' => $guardian->name,
            'name_kana' => $guardian->name_kana,
            'students' => $guardian->students->pluck('name')->all(),
        ]);

        return Inertia::render('admin/guardians/index', [
            'guardians' => $guardians,
            'total' => Guardian::count(),
            'search' => $search,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/guardians/create');
    }

    public function store(GuardianRequest $request, IssueMemberCode $issueMemberCode): RedirectResponse
    {
        $password = IssueInitialPassword::generate();

        // 会員番号を振ってから保存するまでを1つにまとめ、同時に登録しても番号が重ならないようにする
        $guardian = DB::transaction(fn () => Guardian::create([
            ...$request->validated(),
            'member_code' => $issueMemberCode->handle(Guardian::class),
            'password' => $password,
        ]));

        // 初期パスワードは一度だけ画面に出す（データベースにはハッシュしか残らない）
        Inertia::flash('issuedPassword', ['kind' => 'created', 'password' => $password]);

        return to_route('admin.guardians.edit', $guardian);
    }

    public function edit(Guardian $guardian): Response
    {
        $guardian->load(['students' => fn ($students) => $students->with('schoolClass')->orderBy('id')]);

        return Inertia::render('admin/guardians/edit', [
            'guardian' => [
                'id' => $guardian->id,
                'member_code' => $guardian->member_code,
                'name' => $guardian->name,
                'name_kana' => $guardian->name_kana,
                'email' => $guardian->email,
                'students' => $guardian->students->map(fn (Student $student) => [
                    'id' => $student->id,
                    'name' => $student->name,
                    'school_class' => $student->schoolClass?->display_name,
                    'grade' => $student->grade,
                ])->all(),
            ],
        ]);
    }

    public function update(GuardianRequest $request, Guardian $guardian): RedirectResponse
    {
        $guardian->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => '保存しました']);

        return to_route('admin.guardians.index');
    }

    public function destroy(Guardian $guardian): RedirectResponse
    {
        // 生徒は保護者なしでは残せない（students.guardian_id は空にできない）ので、先に生徒を削除してもらう
        if ($guardian->students()->exists()) {
            throw ValidationException::withMessages([
                'guardian' => '生徒がいる保護者は削除できません。先に生徒を削除してください。',
            ]);
        }

        // 削除した保護者は、ログイン中でも次の画面から外れる（論理削除で見つからなくなるため）
        $guardian->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => '削除しました']);

        return to_route('admin.guardians.index');
    }

    public function reissuePassword(
        Guardian $guardian,
        IssueInitialPassword $issueInitialPassword,
        EndSessions $endSessions,
    ): RedirectResponse {
        $password = $issueInitialPassword->handle($guardian);

        // 今のパスワードでログインしている端末も、すべてログアウトさせる
        $endSessions->handle($guardian);

        Inertia::flash('issuedPassword', ['kind' => 'reissued', 'password' => $password]);

        return to_route('admin.guardians.edit', $guardian);
    }

    /**
     * 名前・名前カナ・会員番号・生徒の名前のどれかに、語が含まれる。
     * 名前カナは、ひらがなで入力しても見つかるようにカタカナに変えてから比べる
     *
     * @param  Builder<Guardian>  $where
     */
    private function matches(Builder $where, string $word): void
    {
        $like = "%{$word}%";
        $kanaLike = '%'.mb_convert_kana($word, 'KVC').'%';

        $where->where('name', 'like', $like)
            ->orWhere('name_kana', 'like', $kanaLike)
            ->orWhere('member_code', 'like', $like)
            ->orWhereHas('students', fn (Builder $students) => $students
                ->where('name', 'like', $like)
                ->orWhere('name_kana', 'like', $kanaLike));
    }
}
