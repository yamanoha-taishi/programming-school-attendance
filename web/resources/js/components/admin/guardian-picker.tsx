import { Check, Search } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import { formatStudentNames } from '@/lib/guardian';
import { normalizeForSearch, splitByFamilyName } from '@/lib/student';
import { cn } from '@/lib/utils';
import type { GuardianOption } from '@/types';

/**
 * 選びたい保護者がまだ登録されていないときの案内。生徒の登録画面のボタンの下と、シートの検索が0件のときに出す。
 * 「保護者一覧」（かぎかっこを含む）は、途中で折り返さない
 */
export function GuardianMissingHint({ className }: { className?: string }) {
    return (
        <p className={cn('text-sm text-muted-foreground', className)}>
            保護者がまだ登録されていないときは、先に
            <span className="whitespace-nowrap">「保護者一覧」</span>
            から登録してください。
        </p>
    );
}

/**
 * 生徒の保護者を選ぶ。押すと下からシートが出て、検索して選ぶ（デザイントークン定義書「保護者を選ぶ部品」）。
 * 保護者の全員を、画面を開いたときにまとめて受け取っているので、検索は画面の中で絞り込む。
 * 検索していないときは、入力中の生徒と苗字が同じ保護者を「候補」として一番上にまとめる
 */
export default function GuardianPicker({
    guardians,
    value,
    onChange,
    studentName,
    studentKana,
    ...errorProps
}: {
    guardians: GuardianOption[];
    value: number | null;
    onChange: (guardianId: number) => void;
    // 入力中の生徒の名前・名前カナ（苗字が同じ保護者を先に出すため）
    studentName: string;
    studentKana: string;
    // エラーがあるとき、「保護者を選ぶ」のボタン（選んだあとは「変更」のボタン）に付ける（fieldErrorProps() の値）
    'aria-invalid'?: true;
    'aria-describedby'?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const selected = guardians.find((guardian) => guardian.id === value);

    const keyword = normalizeForSearch(query);
    const matched =
        keyword === ''
            ? guardians
            : guardians.filter((guardian) =>
                  [
                      guardian.name,
                      guardian.name_kana ?? '',
                      guardian.member_code,
                      ...guardian.students,
                  ].some((text) => normalizeForSearch(text).includes(keyword)),
              );

    // 検索しているときは、小見出しも並べ替えもせず、絞り込むだけにする
    const { candidates, others } =
        keyword === ''
            ? splitByFamilyName(guardians, studentName, studentKana)
            : { candidates: [], others: matched };

    function openSheet() {
        setQuery('');
        setOpen(true);
    }

    function choose(guardianId: number) {
        onChange(guardianId);
        setOpen(false);
    }

    return (
        <>
            {selected === undefined ? (
                <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={openSheet}
                    {...errorProps}
                >
                    保護者を選ぶ
                </Button>
            ) : (
                <div className="flex min-h-11 items-center gap-3 rounded-lg border border-input bg-card px-3 py-2">
                    <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
                        <span className="text-base">{selected.name}</span>
                        <span className="text-sm text-muted-foreground tabular-nums">
                            {selected.member_code}
                        </span>
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9"
                        onClick={openSheet}
                        aria-label="保護者を変更"
                        {...errorProps}
                    >
                        変更
                    </Button>
                </div>
            )}

            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent
                    side="bottom"
                    className="max-h-[85vh] gap-0 rounded-t-xl bg-background"
                >
                    <div className="grid gap-3 border-b border-border bg-card p-3 pr-12">
                        <SheetTitle className="text-base">
                            保護者を選ぶ
                        </SheetTitle>
                        <SheetDescription className="sr-only">
                            名前・生徒名・会員番号で探せます。
                        </SheetDescription>
                    </div>
                    <div className="grid gap-2 p-3">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-faint" />
                            <Input
                                type="search"
                                aria-label="保護者を検索"
                                placeholder="名前・生徒名・会員番号"
                                enterKeyHint="search"
                                value={query}
                                onChange={(event) =>
                                    setQuery(event.target.value)
                                }
                                className="pl-9"
                            />
                        </div>
                        <p className="text-sm text-muted-foreground">
                            {keyword === ''
                                ? `全${guardians.length}件`
                                : `該当 ${matched.length}件／全${guardians.length}件`}
                        </p>
                    </div>
                    <div className="overflow-y-auto">
                        {keyword !== '' && matched.length === 0 ? (
                            // 検索して0件のときは、一覧が0件のときと同じ形で、保護者が未登録のときの案内を出す
                            <div className="grid gap-1 px-3 py-10 text-center">
                                <p className="text-base font-semibold">
                                    「{query.trim()}」に一致する保護者はいません
                                </p>
                                <GuardianMissingHint />
                            </div>
                        ) : candidates.length === 0 ? (
                            <GuardianList
                                label="保護者"
                                guardians={others}
                                value={value}
                                onChoose={choose}
                            />
                        ) : (
                            <>
                                <GroupHeading id="guardian-candidates">
                                    候補
                                </GroupHeading>
                                <GuardianList
                                    labelledBy="guardian-candidates"
                                    guardians={candidates}
                                    value={value}
                                    onChoose={choose}
                                />
                                {others.length > 0 && (
                                    <>
                                        <GroupHeading id="guardian-others">
                                            ほかの保護者
                                        </GroupHeading>
                                        <GuardianList
                                            labelledBy="guardian-others"
                                            guardians={others}
                                            value={value}
                                            onChoose={choose}
                                        />
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}

// 「候補」「ほかの保護者」の小見出し。背景は page-bg、上に線
function GroupHeading({ id, children }: { id: string; children: string }) {
    return (
        <h3
            id={id}
            className="border-t border-border bg-background px-3 py-2 text-sm font-bold text-muted-foreground"
        >
            {children}
        </h3>
    );
}

// 保護者の行の並び。行の形は保護者一覧と同じ（名前・カナ・会員番号・「生徒：…」）
function GuardianList({
    label,
    labelledBy,
    guardians,
    value,
    onChoose,
}: {
    label?: string;
    labelledBy?: string;
    guardians: GuardianOption[];
    value: number | null;
    onChoose: (guardianId: number) => void;
}) {
    return (
        <ul
            aria-label={label}
            aria-labelledby={labelledBy}
            className="border-t border-border"
        >
            {guardians.map((guardian) => {
                const isSelected = guardian.id === value;

                return (
                    <li key={guardian.id} className="border-b border-border">
                        <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => onChoose(guardian.id)}
                            className={cn(
                                'flex min-h-11 w-full items-center gap-2 bg-card px-3 py-2.5 text-left',
                                isSelected &&
                                    'ring-2 ring-foreground ring-inset',
                            )}
                        >
                            <div className="grid min-w-0 flex-1 gap-0.5">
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
                                        生徒：
                                        {formatStudentNames(guardian.students)}
                                    </p>
                                ) : (
                                    <p className="text-sm text-text-faint">
                                        生徒：未登録
                                    </p>
                                )}
                            </div>
                            <span className="flex size-5 shrink-0 items-center justify-center">
                                {isSelected && (
                                    <Check
                                        className="size-5"
                                        aria-label="選んでいる保護者"
                                    />
                                )}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
