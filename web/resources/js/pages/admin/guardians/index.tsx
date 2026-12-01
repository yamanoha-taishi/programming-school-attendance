import { Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import IssuedPasswordDialog from '@/components/admin/issued-password-dialog';
import PageHeader from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { describeGuardian, formatStudentNames } from '@/lib/guardian';
import { menu } from '@/routes/admin';
import { create, edit, index } from '@/routes/admin/guardians';
import type { GuardianListItem, IssuedPassword } from '@/types';

// 入力が止まってから検索するまでの時間（ミリ秒）
const SEARCH_DELAY = 300;

export default function GuardiansIndex({
    guardians,
    total,
    search,
}: {
    guardians: GuardianListItem[];
    // 削除されていない保護者の全体の人数
    total: number;
    // 今の検索の文字（空なら検索していない）
    search: string;
}) {
    const [query, setQuery] = useState(search);
    const timer = useRef<number | undefined>(undefined);
    // 登録の保存後に一覧へ戻ったときに受け取る、発行した初期パスワード。
    // 一覧は保存のたびに開き直されるので、開いたときのフラッシュから受け取る。
    // 見出し・トーストが「登録しました」なので、登録（created）のときだけ出す
    const { flash } = usePage();
    const [issued, setIssued] = useState<IssuedPassword | null>(
        flash.issuedPassword?.kind === 'created' ? flash.issuedPassword : null,
    );

    useEffect(() => () => window.clearTimeout(timer.current), []);

    // 検索はサーバー側で絞り込む。入力が止まったら、アドレスの ?q= を変えて読み直す
    function changeQuery(value: string) {
        setQuery(value);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            const q = value.trim();
            router.get(
                index({ query: q === '' ? {} : { q } }).url,
                {},
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }, SEARCH_DELAY);
    }

    const searching = search !== '';

    return (
        <>
            <Head title="保護者一覧" />
            <PageHeader title="保護者一覧" backHref={menu().url} />

            {/* 検索欄（残りの幅）と「＋ 新規登録」を横に並べる。上に固定するのは見出しだけ */}
            <div className="flex gap-2 px-3 pt-3">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint" />
                    <Input
                        type="search"
                        aria-label="保護者を検索"
                        placeholder="名前・生徒名・会員番号"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) => changeQuery(event.target.value)}
                        className="pl-9"
                    />
                </div>
                <Button asChild variant="outline-primary">
                    <Link href={create().url}>
                        <Plus />
                        新規登録
                    </Link>
                </Button>
            </div>

            {total === 0 ? (
                <p className="px-3 py-12 text-center text-base font-semibold">
                    保護者はまだ登録されていません
                </p>
            ) : (
                <>
                    <p className="px-3 pt-3 pb-2 text-sm text-muted-foreground">
                        {searching
                            ? `該当 ${guardians.length}件／全${total}件`
                            : `全${total}件`}
                    </p>

                    {guardians.length === 0 ? (
                        <div className="grid gap-1 px-3 py-10 text-center">
                            <p className="text-base font-semibold">
                                「{search}」に一致する保護者はいません
                            </p>
                            <p className="text-sm text-muted-foreground">
                                保護者・生徒の名前や会員番号で検索できます。名前はひらがなでも探せます。
                            </p>
                        </div>
                    ) : (
                        <ul
                            aria-label="保護者"
                            className="border-t border-border"
                        >
                            {guardians.map((guardian) => (
                                <li
                                    key={guardian.id}
                                    className="border-b border-border"
                                >
                                    <GuardianRow guardian={guardian} />
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}

            {/* 登録の保存後は、一覧の上に初期パスワードのダイアログを出す。
                閉じたら、誰を登録したかをトーストで知らせる */}
            {issued !== null && (
                <IssuedPasswordDialog
                    open
                    onClose={() => {
                        setIssued(null);
                        toast.success(`${issued.name}さんを登録しました`);
                    }}
                    title="保護者を登録しました"
                    subject={describeGuardian(issued.name, [])}
                    memberCode={issued.member_code}
                    password={issued.password}
                />
            )}
        </>
    );
}

// 別の画面（編集）へ進む行。行全体を押せるようにし、右に灰色の「›」
function GuardianRow({ guardian }: { guardian: GuardianListItem }) {
    return (
        <Link
            href={edit(guardian.id).url}
            className="flex min-h-11 items-center gap-2 bg-card px-3 py-2.5"
        >
            <div className="grid min-w-0 flex-1 gap-0.5">
                {/* 入りきらないときは、会員番号を右に残し、カナを折り返す */}
                <div className="flex items-start justify-between gap-3">
                    <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                        <span className="text-base font-semibold">
                            {guardian.name}
                        </span>
                        {guardian.name_kana && (
                            <span className="text-sm text-muted-foreground">
                                {guardian.name_kana}
                            </span>
                        )}
                    </p>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {guardian.member_code}
                    </span>
                </div>
                {guardian.students.length > 0 ? (
                    <p className="text-sm text-muted-foreground">
                        生徒：{formatStudentNames(guardian.students)}
                    </p>
                ) : (
                    <p className="text-sm text-text-faint">生徒：未登録</p>
                )}
            </div>
            <ChevronRight className="size-4 shrink-0 text-text-faint" />
        </Link>
    );
}
