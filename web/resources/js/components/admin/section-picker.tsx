import { FieldError, fieldErrorProps } from '@/components/form-error';
import { cn } from '@/lib/utils';
import type { SectionOption } from '@/types';

/**
 * 授業クラスの曜日・時間（授業実施単位）を1つ選ぶ、ラジオの行。
 * 行は「水曜」＋時間、右端に人数「4/6名」。満員の行は選べなくし、人数のかわりに「満員」のバッジ。
 * 選択中は濃い枠と黒丸にし、青は使わない（デザイントークン定義書「授業クラスと曜日・時間」）
 */
export default function SectionPicker({
    name,
    id,
    labelledBy,
    sections,
    value,
    onChange,
    capacity,
    ownSectionId = null,
    error,
}: {
    name: string;
    // ラジオの並びの id と、それを名付けるラベルの id（ラベル「曜日・時間」と aria-labelledby でつなぐ）
    id: string;
    labelledBy: string;
    // 選んだ授業クラスの曜日・時間。授業クラスを選ぶ前は null
    sections: SectionOption[] | null;
    value: number | null;
    onChange: (sectionId: number) => void;
    capacity: number;
    // 編集している生徒が今いる回。その生徒自身も数に入っているので、満員でも選んだままにできる
    ownSectionId?: number | null;
    // エラーの文（ラジオの並びのすぐ下に出す）
    error?: string;
}) {
    return (
        <div className="grid gap-2">
            {sections === null ? (
                <p className="text-sm text-muted-foreground">
                    授業クラスを選ぶと表示されます
                </p>
            ) : (
                <div
                    id={id}
                    role="radiogroup"
                    aria-labelledby={labelledBy}
                    {...fieldErrorProps(id, error)}
                    className="grid gap-2"
                >
                    {sections.map((section) => {
                        const full =
                            section.count >= capacity &&
                            section.id !== ownSectionId;
                        const checked = section.id === value;

                        return (
                            <label
                                key={section.id}
                                className={cn(
                                    'flex h-12 items-center gap-3 rounded-lg border border-input bg-card px-3',
                                    checked &&
                                        'border-foreground ring-2 ring-foreground',
                                    full
                                        ? 'cursor-not-allowed text-text-faint'
                                        : 'cursor-pointer',
                                )}
                            >
                                <input
                                    type="radio"
                                    name={name}
                                    value={section.id}
                                    checked={checked}
                                    disabled={full}
                                    onChange={() => onChange(section.id)}
                                    className="sr-only"
                                />
                                {/* 丸。選択中は黒丸 */}
                                <span
                                    aria-hidden
                                    className={cn(
                                        'flex size-5 shrink-0 items-center justify-center rounded-full border-2',
                                        checked
                                            ? 'border-foreground'
                                            : 'border-input',
                                    )}
                                >
                                    {checked && (
                                        <span className="size-2.5 rounded-full bg-foreground" />
                                    )}
                                </span>
                                <span className="flex flex-1 items-baseline gap-2">
                                    <span className="text-base">
                                        {section.weekday}曜
                                    </span>
                                    <span
                                        className={cn(
                                            'text-sm',
                                            !full && 'text-muted-foreground',
                                        )}
                                    >
                                        {section.start_time}〜{section.end_time}
                                    </span>
                                </span>
                                {full ? (
                                    <span className="rounded-sm bg-status-pending-bg px-1.5 py-0.5 text-xs font-semibold text-status-pending-text">
                                        満員
                                    </span>
                                ) : (
                                    <span className="text-sm text-muted-foreground tabular-nums">
                                        {section.count}/{capacity}名
                                    </span>
                                )}
                            </label>
                        );
                    })}
                </div>
            )}
            <FieldError inputId={id} message={error} />
            <p className="text-sm text-muted-foreground">
                1つの回の定員は{capacity}名です。満員の回は選べません。
            </p>
        </div>
    );
}
