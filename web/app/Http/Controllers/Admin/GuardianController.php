<?php

namespace App\Http\Controllers\Admin;

use App\Actions\EndSessions;
use App\Actions\IssueInitialPassword;
use App\Actions\IssueMemberCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\GuardianRequest;
use App\Models\Guardian;
use App\Models\Student;
use App\Support\LikeSearch;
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
    /**
     * 名前・カナから、半角・全角の空白を除いて比べる SQL。
     * PostgreSQL・SQLite のどちらでも動く replace を使う。
     * 検索の文字の `%`・`_` をその文字として比べるため、LIKE には ESCAPE を付ける（LikeSearch）
     */
    private const NAME_LIKE = "replace(replace(name, ' ', ''), '　', '') ".LikeSearch::LIKE;

    private const NAME_KANA_LIKE = "replace(replace(name_kana, ' ', ''), '　', '') ".LikeSearch::LIKE;

    private const MEMBER_CODE_LIKE = 'member_code '.LikeSearch::LIKE;

    public function index(Request $request): Response
    {
        $search = trim((string) mb_convert_kana((string) $request->query('q', ''), 's'));

        // 空白は無視して比べる（「佐藤陽子」でも「佐藤 陽子」でも当たる）
        $keyword = (string) preg_replace('/\s+/u', '', $search);

        $query = Guardian::query()
            // 行の生徒は在籍中だけ（休会中の生徒は出す。退会日を過ぎた生徒は出さない）
            ->with(['students' => fn ($students) => $students->enrolledOn(today()->toDateString())->orderBy('id')])
            ->orderBy('member_code')
            ->when($keyword !== '', fn (Builder $query) => $query
                ->where(fn (Builder $where) => $this->matches($where, $keyword)));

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

        // 初期パスワードは一度だけ画面に出す（データベースにはハッシュしか残らない）。
        // 保存したら一覧に戻し、一覧の上にダイアログを出す。編集画面に進めると、
        // 「パスワードを再発行」が目に入り、もう一度再発行が要るのかと勘違いされるおそれがあるため
        Inertia::flash('issuedPassword', $this->issuedPassword('created', $guardian, $password));

        return to_route('admin.guardians.index');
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
                    // 退会した生徒も出し、画面で「退会」のバッジを付ける
                    'withdrawn_on' => $student->withdrawn_on?->toDateString(),
                    'withdrawn' => ! $student->isEnrolledOn(today()->toDateString()),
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
        // 生徒は保護者なしでは残せない（students.guardian_id は空にできない）。
        // 退会した生徒も再入会できるよう残すので、退会した生徒がいるときも削除できない
        if ($guardian->students()->exists()) {
            throw ValidationException::withMessages([
                'guardian' => '生徒（退会した生徒を含む）がいる保護者は削除できません。',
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

        Inertia::flash('issuedPassword', $this->issuedPassword('reissued', $guardian, $password));

        return to_route('admin.guardians.edit', $guardian);
    }

    /**
     * 初期パスワードのダイアログに渡すもの。一覧の上でも出せるよう、誰の会員番号・名前かも渡す
     *
     * @param  'created'|'reissued'  $kind
     * @return array{kind: string, password: string, member_code: string, name: string}
     */
    private function issuedPassword(string $kind, Guardian $guardian, string $password): array
    {
        return [
            'kind' => $kind,
            'password' => $password,
            'member_code' => $guardian->member_code,
            'name' => $guardian->name,
        ];
    }

    /**
     * 保護者の名前・カナ、生徒の名前・カナ、会員番号のどれかに、検索の文字が含まれる。
     * 名前・カナは空白を除いてから比べる。カナは、ひらがな・半角カナで入力しても
     * 見つかるように、全角カタカナに直してから比べる
     *
     * @param  Builder<Guardian>  $where
     */
    private function matches(Builder $where, string $keyword): void
    {
        // カナに直してからエスケープする（直したあとの文字も、同じようにエスケープされる）
        $like = LikeSearch::contains($keyword);
        $kanaLike = LikeSearch::contains(mb_convert_kana($keyword, 'KVC'));

        $where->whereRaw(self::NAME_LIKE, [$like])
            ->orWhereRaw(self::NAME_KANA_LIKE, [$kanaLike])
            ->orWhereRaw(self::MEMBER_CODE_LIKE, [$like])
            ->orWhereHas('students', fn (Builder $students) => $students
                ->whereRaw(self::NAME_LIKE, [$like])
                ->orWhereRaw(self::NAME_KANA_LIKE, [$kanaLike]));
    }
}
