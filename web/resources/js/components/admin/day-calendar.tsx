import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import {
    addDays,
    addMonths,
    formatYearMonth,
    startOfMonth,
    startOfWeek,
} from '@/lib/date-format';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['月', '火', '水', '木', '金', '土', '日'];

/**
 * 日付を1日選ぶカレンダー（生徒の退会日の「日付を指定する」で使う）。
 * 見た目は出席記録・一覧の日付選択のカレンダーとそろえる（月曜始まり、選べる日は淡い青、選んだ日は青の塗り、今日は下に点）
 */
export default function DayCalendar({
    value,
    onSelect,
    today,
    min,
    max,
    label,
}: {
    value: string; // 選んでいる日（"2026-12-15"。まだなら空）
    onSelect: (date: string) => void;
    today: string;
    min: string; // 選べる最初の日
    max: string; // 選べる最後の日
    label: string; // 読み上げ用の名前
}) {
    const [month, setMonth] = useState(startOfMonth(value || today));
    const prevMonth = addMonths(month, -1);
    const nextMonth = addMonths(month, 1);

    const weeks: string[] = [];

    for (
        let weekStart = startOfWeek(month);
        weekStart < nextMonth;
        weekStart = addDays(weekStart, 7)
    ) {
        weeks.push(weekStart);
    }

    const arrowClass =
        'flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground disabled:opacity-40';

    return (
        <div
            role="group"
            aria-label={label}
            className="rounded-lg border border-border bg-card p-3"
        >
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    className={arrowClass}
                    disabled={prevMonth < startOfMonth(min)}
                    onClick={() => setMonth(prevMonth)}
                    aria-label="前の月"
                >
                    <ChevronLeft className="size-4" />
                </button>
                <span className="text-sm font-bold">
                    {formatYearMonth(month)}
                </span>
                <button
                    type="button"
                    className={arrowClass}
                    disabled={nextMonth > max}
                    onClick={() => setMonth(nextMonth)}
                    aria-label="次の月"
                >
                    <ChevronRight className="size-4" />
                </button>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((weekday) => (
                    <span
                        key={weekday}
                        className="py-1 text-[11px] text-muted-foreground"
                    >
                        {weekday}
                    </span>
                ))}
                {weeks.flatMap((weekStart) =>
                    Array.from({ length: 7 }, (_, i) => {
                        const day = addDays(weekStart, i);
                        const inMonth = day.slice(0, 7) === month.slice(0, 7);
                        const selectable = inMonth && day >= min && day <= max;
                        const selected = day === value;

                        if (!inMonth) {
                            return <span key={day} />;
                        }

                        return (
                            <button
                                key={day}
                                type="button"
                                disabled={!selectable}
                                aria-pressed={selected}
                                aria-label={`${Number(day.slice(5, 7))}月${Number(day.slice(8))}日`}
                                onClick={() => onSelect(day)}
                                className={cn(
                                    'relative flex h-10 items-center justify-center rounded-lg text-sm',
                                    selectable
                                        ? 'bg-primary-tint font-bold text-primary'
                                        : 'text-text-faint',
                                    selected &&
                                        'bg-primary font-bold text-primary-foreground',
                                )}
                            >
                                {Number(day.slice(8))}
                                {day === today && (
                                    <span
                                        className={cn(
                                            'absolute bottom-1 size-1 rounded-full',
                                            selected
                                                ? 'bg-primary-foreground'
                                                : 'bg-primary',
                                        )}
                                    />
                                )}
                            </button>
                        );
                    }),
                )}
            </div>
        </div>
    );
}
