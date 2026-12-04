import { Head, Link, router } from '@inertiajs/react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import PageHeader from '@/components/admin/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { studentTags } from '@/lib/student';
import { menu } from '@/routes/admin';
import { create, edit, index } from '@/routes/admin/students';
import type { StudentListItem } from '@/types';

// 入力が止まってから検索するまでの時間（ミリ秒）
const SEARCH_DELAY = 300;

export default function StudentsIndex({
    students,
    status,
    total,
    withdrawnTotal,
    search,
    today,
}: {
    students: StudentListItem[];
    // 今見ている側。enrolled：在籍中（ふだんの一覧）、withdrawn：退会した生徒
    status: 'enrolled' | 'withdrawn';
    // 今見ている側の全体の人数
    total: number;
    // 退会した生徒の人数（検索に関係なく）
    withdrawnTotal: number;
    // 今の検索の文字（空なら検索していない）
    search: string;
    today: string;
}) {
    const [query, setQuery] = useState(search);
    const timer = useRef<number | undefined>(undefined);
    const withdrawn = status === 'withdrawn';
    const statusQuery: Record<string, string> = withdrawn
        ? { status: 'withdrawn' }
        : {};

    useEffect(() => () => window.clearTimeout(timer.current), []);

    // 検索はサーバー側で、今見ている側の中から絞り込む。入力が止まったら、アドレスの ?q= を変えて読み直す
    function changeQuery(value: string) {
        setQuery(value);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            const q = value.trim();
            router.get(
                index({ query: q === '' ? statusQuery : { ...statusQuery, q } })
                    .url,
                {},
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }, SEARCH_DELAY);
    }

    const searching = search !== '';
    const title = withdrawn ? '退会した生徒' : '生徒一覧';

    // 件数の行の右に出す、退会した生徒の画面への入り口（在籍中の側で、退会者がいるときだけ）
    const withdrawnLink = !withdrawn && withdrawnTotal > 0 && (
        <Link
            href={index({ query: { status: 'withdrawn' } }).url}
            className="-my-3 flex min-h-11 items-center gap-0.5 text-sm text-muted-foreground"
        >
            退会者 {withdrawnTotal}件
            <ChevronRight className="size-4 text-text-faint" />
        </Link>
    );

    return (
        <>
            <Head title={title} />
            <PageHeader
                title={title}
                backHref={withdrawn ? index().url : menu().url}
            />

            {/* 検索欄（残りの幅）と「＋ 新規登録」を横に並べる。退会した生徒の画面には新規登録を出さない */}
            <div className="flex gap-2 px-3 pt-3">
                <div className="relative flex-1">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint" />
                    <Input
                        type="search"
                        aria-label={
                            withdrawn ? '退会した生徒を検索' : '生徒を検索'
                        }
                        placeholder="名前・保護者名"
                        enterKeyHint="search"
                        value={query}
                        onChange={(event) => changeQuery(event.target.value)}
                        className="pl-9"
                    />
                </div>
                {!withdrawn && (
                    <Button asChild variant="outline-primary">
                        <Link href={create().url}>
                            <Plus />
                            新規登録
                        </Link>
                    </Button>
                )}
            </div>

            {total === 0 ? (
                <>
                    {withdrawnLink && (
                        <div className="flex justify-end px-3 pt-3 pb-2">
                            {withdrawnLink}
                        </div>
                    )}
                    <p className="px-3 py-12 text-center text-base font-semibold">
                        {withdrawn
                            ? '退会した生徒はいません'
                            : withdrawnTotal > 0
                              ? // 退会した生徒だけがいるとき（1人も登録されていないわけではない）
                                '在籍中の生徒はいません'
                              : '生徒はまだ登録されていません'}
                    </p>
                </>
            ) : (
                <>
                    <div className="flex items-center justify-between gap-3 px-3 pt-3 pb-2">
                        <p className="text-sm text-muted-foreground">
                            {searching
                                ? `該当 ${students.length}件／全${total}件`
                                : `全${total}件`}
                        </p>
                        {withdrawnLink}
                    </div>

                    {students.length === 0 ? (
                        <div className="grid gap-1 px-3 py-10 text-center">
                            <p className="text-base font-semibold">
                                「{search}」に一致する
                                {withdrawn ? '退会者' : '生徒'}はいません
                            </p>
                            <p className="text-sm text-muted-foreground">
                                生徒・保護者の名前で検索できます。名前はひらがなでも探せます。
                                {!withdrawn &&
                                    '退会した生徒は「退会者」から探せます。'}
                            </p>
                        </div>
                    ) : (
                        <ul
                            aria-label={title}
                            className="border-t border-border"
                        >
                            {students.map((student) => (
                                <li
                                    key={student.id}
                                    className="border-b border-border"
                                >
                                    <StudentRow
                                        student={student}
                                        today={today}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
        </>
    );
}

// 別の画面（編集）へ進む行。行全体を押せるようにし、右に灰色の「›」
function StudentRow({
    student,
    today,
}: {
    student: StudentListItem;
    today: string;
}) {
    const tags = studentTags(student, today);

    return (
        <Link
            href={edit(student.id).url}
            className="flex min-h-11 items-center gap-2 bg-card px-3 py-2.5"
        >
            <div className="grid min-w-0 flex-1 gap-0.5">
                {/* 入りきらないときは、曜日を右に残し、カナを折り返す */}
                <div className="flex items-start justify-between gap-3">
                    <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                        <span className="text-base font-semibold">
                            {student.name}
                        </span>
                        <span className="text-sm text-muted-foreground">
                            {student.name_kana}
                        </span>
                    </p>
                    {student.weekday !== null && (
                        <span className="shrink-0 text-sm text-muted-foreground">
                            {student.weekday}曜
                        </span>
                    )}
                </div>
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
                    <span>
                        {[student.grade, student.school_class]
                            .filter(Boolean)
                            .join('・')}
                    </span>
                    {tags.map((tag) =>
                        tag.kind === 'badge' ? (
                            <span
                                key={tag.label}
                                className="flex items-baseline gap-1"
                            >
                                <span className="rounded-sm bg-status-pending-bg px-1.5 py-0.5 text-xs font-semibold text-status-pending-text">
                                    {tag.label}
                                </span>
                                {tag.note !== undefined && (
                                    <span className="text-xs text-muted-foreground">
                                        {tag.note}
                                    </span>
                                )}
                            </span>
                        ) : (
                            <span
                                key={tag.label}
                                className="rounded-sm border border-border bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground"
                            >
                                {tag.label}
                            </span>
                        ),
                    )}
                </p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-text-faint" />
        </Link>
    );
}
