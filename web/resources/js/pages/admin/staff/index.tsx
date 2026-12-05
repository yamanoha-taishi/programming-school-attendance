import { Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import IssuedPasswordDialog from '@/components/admin/issued-password-dialog';
import PageHeader from '@/components/admin/page-header';
import { SelfBadge, StaffRoleTag } from '@/components/admin/staff-badges';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { menu } from '@/routes/admin';
import { create, edit, index } from '@/routes/admin/staff';
import type { IssuedPassword, StaffListItem } from '@/types';

// 入力が止まってから検索するまでの時間（ミリ秒）
const SEARCH_DELAY = 300;

export default function StaffIndex({
    staff,
    total,
    search,
}: {
    staff: StaffListItem[];
    // 削除されていないスタッフの全体の人数（ログイン中の本人がいるので0にはならない）
    total: number;
    // 今の検索の文字（空なら検索していない）
    search: string;
}) {
    const [query, setQuery] = useState(search);
    const timer = useRef<number | undefined>(undefined);
    // 登録の保存後に一覧へ戻ったときに受け取る、発行した初期パスワード（保護者一覧と同じ）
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
            <Head title="スタッフ一覧" />
            <PageHeader title="スタッフ一覧" backHref={menu().url} />

            {/* 検索欄（残りの幅）と「＋ 新規登録」を横に並べる。上に固定するのは見出しだけ */}
            <div className="flex gap-2 px-3 pt-3">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint" />
                    <Input
                        type="search"
                        aria-label="スタッフを検索"
                        placeholder="名前・会員番号"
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

            <p className="px-3 pt-3 pb-2 text-sm text-muted-foreground">
                {searching
                    ? `該当 ${staff.length}件／全${total}件`
                    : `全${total}件`}
            </p>

            {staff.length === 0 ? (
                <div className="grid gap-1 px-3 py-10 text-center">
                    <p className="text-base font-semibold">
                        「{search}」に一致するスタッフはいません
                    </p>
                    <p className="text-sm text-muted-foreground">
                        名前・会員番号で検索できます。名前はひらがなでも探せます。
                    </p>
                </div>
            ) : (
                <ul aria-label="スタッフ" className="border-t border-border">
                    {staff.map((member) => (
                        <li key={member.id} className="border-b border-border">
                            <StaffRow staff={member} />
                        </li>
                    ))}
                </ul>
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
                    title="スタッフを登録しました"
                    subject={`${issued.name}さん`}
                    memberCode={issued.member_code}
                    password={issued.password}
                />
            )}
        </>
    );
}

// 別の画面（編集）へ進む行。保護者一覧の行と同じ形で、2行目に権限のタグ
function StaffRow({ staff }: { staff: StaffListItem }) {
    return (
        <Link
            href={edit(staff.id).url}
            className="flex min-h-11 items-center gap-2 bg-card px-3 py-2.5"
        >
            <div className="grid min-w-0 flex-1 gap-1">
                {/* 入りきらないときは、会員番号を右に残し、カナを折り返す */}
                <div className="flex items-start justify-between gap-3">
                    <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                        <span className="flex items-center gap-1.5">
                            <span className="text-base font-semibold">
                                {staff.name}
                            </span>
                            {staff.is_self && <SelfBadge />}
                        </span>
                        <span className="text-sm text-muted-foreground">
                            {staff.name_kana}
                        </span>
                    </p>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        {staff.member_code}
                    </span>
                </div>
                <p>
                    <StaffRoleTag role={staff.role} />
                </p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-text-faint" />
        </Link>
    );
}
