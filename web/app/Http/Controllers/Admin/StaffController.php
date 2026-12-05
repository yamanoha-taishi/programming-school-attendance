<?php

namespace App\Http\Controllers\Admin;

use App\Actions\EndSessions;
use App\Actions\IssueInitialPassword;
use App\Actions\IssueMemberCode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StaffRequest;
use App\Models\Staff;
use App\Support\LikeSearch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * スタッフ一覧・登録編集画面。仕様は docs/design/ルーティング設計.md の「スタッフ一覧・登録編集画面の詳細」。
 * 書いていないことは、保護者一覧・登録編集画面（GuardianController）と同じ
 */
class StaffController extends Controller
{
    /**
     * 名前・カナから、半角・全角の空白を除いて比べる SQL（保護者一覧と同じ）
     */
    private const NAME_LIKE = "replace(replace(name, ' ', ''), '　', '') ".LikeSearch::LIKE;

    private const NAME_KANA_LIKE = "replace(replace(name_kana, ' ', ''), '　', '') ".LikeSearch::LIKE;

    private const MEMBER_CODE_LIKE = 'member_code '.LikeSearch::LIKE;

    public function index(Request $request): Response
    {
        $search = trim((string) mb_convert_kana((string) $request->query('q', ''), 's'));

        // 空白は無視して比べる（「山田太郎」でも「山田 太郎」でも当たる）
        $keyword = (string) preg_replace('/\s+/u', '', $search);
        $currentId = $request->user('staff')?->getKey();

        $staff = Staff::query()
            ->orderBy('member_code')
            ->when($keyword !== '', fn (Builder $query) => $query
                ->where(fn (Builder $where) => $this->matches($where, $keyword)))
            ->get()
            ->map(fn (Staff $staff) => [
                'id' => $staff->id,
                'member_code' => $staff->member_code,
                'name' => $staff->name,
                'name_kana' => $staff->name_kana,
                'role' => $staff->role,
                // 自分の行に「あなた」のバッジを出す
                'is_self' => $staff->id === $currentId,
            ]);

        return Inertia::render('admin/staff/index', [
            'staff' => $staff,
            'total' => Staff::count(),
            'search' => $search,
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('admin/staff/create');
    }

    public function store(StaffRequest $request, IssueMemberCode $issueMemberCode): RedirectResponse
    {
        $password = IssueInitialPassword::generate();

        // 会員番号を振ってから保存するまでを1つにまとめ、同時に登録しても番号が重ならないようにする
        $staff = DB::transaction(fn () => Staff::create([
            ...$request->validated(),
            'member_code' => $issueMemberCode->handle(Staff::class),
            'password' => $password,
        ]));

        // 初期パスワードは一度だけ画面に出す。保存したら一覧に戻し、一覧の上にダイアログを出す（保護者と同じ）
        Inertia::flash('issuedPassword', $this->issuedPassword('created', $staff, $password));

        return to_route('admin.staff.index');
    }

    public function edit(Request $request, Staff $staff): Response
    {
        return Inertia::render('admin/staff/edit', [
            'staff' => [
                'id' => $staff->id,
                'member_code' => $staff->member_code,
                'name' => $staff->name,
                'name_kana' => $staff->name_kana,
                'email' => $staff->email,
                'role' => $staff->role,
                'note' => $staff->note,
                // 自分のときは、権限を表示だけにし、パスワードの再発行と削除を出さない
                'is_self' => $staff->is($request->user('staff')),
            ],
        ]);
    }

    public function update(StaffRequest $request, Staff $staff): RedirectResponse
    {
        // 権限を下げられたスタッフはログアウトさせない。次に管理画面を開いたときに role:full_access で止まる
        $staff->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => '保存しました']);

        return to_route('admin.staff.index');
    }

    public function destroy(Request $request, Staff $staff): RedirectResponse
    {
        // 自分を削除すると、「出席記録＋管理」のスタッフが0人になるおそれがあるため
        if ($staff->is($request->user('staff'))) {
            throw ValidationException::withMessages([
                'staff' => '自分は削除できません。',
            ]);
        }

        // 削除したスタッフは、ログイン中でも次の画面から外れる（論理削除で見つからなくなるため）。
        // 出席記録の「記録：」には、削除したスタッフの名前も出す（withTrashed で読んでいる）
        $staff->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => '削除しました']);

        return to_route('admin.staff.index');
    }

    public function reissuePassword(
        Request $request,
        Staff $staff,
        IssueInitialPassword $issueInitialPassword,
        EndSessions $endSessions,
    ): RedirectResponse {
        // 自分を再発行すると、その場でログアウトされる（EndSessions）ため。自分はプロフィール設定で変える
        if ($staff->is($request->user('staff'))) {
            throw ValidationException::withMessages([
                'staff' => '自分のパスワードは、プロフィール設定で変更できます。',
            ]);
        }

        $password = $issueInitialPassword->handle($staff);

        // 今のパスワードでログインしている端末も、すべてログアウトさせる
        $endSessions->handle($staff);

        Inertia::flash('issuedPassword', $this->issuedPassword('reissued', $staff, $password));

        return to_route('admin.staff.edit', $staff);
    }

    /**
     * 初期パスワードのダイアログに渡すもの（保護者と同じ形）
     *
     * @param  'created'|'reissued'  $kind
     * @return array{kind: string, password: string, member_code: string, name: string}
     */
    private function issuedPassword(string $kind, Staff $staff, string $password): array
    {
        return [
            'kind' => $kind,
            'password' => $password,
            'member_code' => $staff->member_code,
            'name' => $staff->name,
        ];
    }

    /**
     * 名前・カナ・会員番号のどれかに、検索の文字が含まれる。
     * 名前・カナは空白を除いてから比べ、カナはひらがな・半角カナを全角カタカナに直して比べる（保護者一覧と同じ）
     *
     * @param  Builder<Staff>  $where
     */
    private function matches(Builder $where, string $keyword): void
    {
        $like = LikeSearch::contains($keyword);
        $kanaLike = LikeSearch::contains(mb_convert_kana($keyword, 'KVC'));

        $where->whereRaw(self::NAME_LIKE, [$like])
            ->orWhereRaw(self::NAME_KANA_LIKE, [$kanaLike])
            ->orWhereRaw(self::MEMBER_CODE_LIKE, [$like]);
    }
}
