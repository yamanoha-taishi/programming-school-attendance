import { Link } from '@inertiajs/react';
import type { InertiaFormProps } from '@inertiajs/react';
import { CalendarDays, Info } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, MouseEvent, ReactNode } from 'react';
import DayCalendar from '@/components/admin/day-calendar';
import GuardianPicker, {
    NEW_FAMILY_HINT,
} from '@/components/admin/guardian-picker';
import SectionPicker from '@/components/admin/section-picker';
import FieldLabel, { RequiredBadge } from '@/components/field-label';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
    GENDER_OPTIONS,
    formatDateWithWeekday,
    formatMonth,
    formatWithdrawalDate,
} from '@/lib/student';
import type {
    StudentFormData,
    StudentFormOptions,
    UpcomingAttendance,
} from '@/types';

// select の「未設定」の値（Radix の Select は空の文字を選択肢の値にできないため）
const NONE = 'none';
// 退会日の「日付を指定する」の値
const CUSTOM = 'custom';
// 休会の開始月の「もっと前の月」の値
const EARLIER = 'earlier';

// 欄のあるエラーのキー。ほかのキー（再入会で「この生徒は退会していません」など）は、バナーに文を出す
const STUDENT_FIELDS = [
    'name',
    'name_kana',
    'grade',
    'gender',
    'note',
    'school_class_id',
    'section_id',
    'guardian_id',
    'leave_from',
    'leave_until',
    'withdrawn_on',
] as const;

// 退会日の選び方（編集で、在籍中の生徒のときだけ）
export type WithdrawalOptions = {
    // 月末の選択肢（"2026-12-31" の形）
    monthEnds: string[];
    // 「日付を指定する」で選べる範囲（先月末〜1年先の月末）
    range: [string, string];
    today: string;
};

/**
 * 生徒の登録・編集の入力欄と、［キャンセル］［保存］。
 * 見出しと線で「基本情報」「授業」「保護者」「休会」「退会」に区切る（デザイントークン定義書「生徒の登録・編集画面の並び」）。
 * 退会した生徒の編集（withdrawn）では、「授業」「休会」「退会」を出さない（再入会で選び直す）
 */
export default function StudentForm({
    form,
    options,
    onSubmit,
    cancelHref,
    onCancelClick,
    withdrawal = null,
    withdrawn = false,
    original = null,
    upcomingAttendanceDates = [],
    creating = false,
}: {
    form: InertiaFormProps<StudentFormData>;
    options: StudentFormOptions;
    onSubmit: () => void;
    cancelHref: string;
    onCancelClick: (event: MouseEvent) => void;
    // 渡したときだけ「退会」のまとまりを出す（編集で、在籍中の生徒）
    withdrawal?: WithdrawalOptions | null;
    withdrawn?: boolean;
    // 編集する前の授業クラス・曜日・時間（編集のときだけ）
    original?: { schoolClassId: number; sectionId: number } | null;
    // その生徒の、元の授業回か補講先の日付が今日以降の出席記録（編集のときだけ。元の授業回の日付の古い順）
    upcomingAttendanceDates?: UpcomingAttendance[];
    // 登録画面。保護者のボタンの下に、新しい家族の案内を出す
    creating?: boolean;
}) {
    const { data, setData, errors } = form;

    // 欄を入力し直したら、その欄のエラーを消す
    function update<K extends keyof StudentFormData>(
        key: K,
        value: StudentFormData[K],
    ) {
        setData((current) => ({ ...current, [key]: value }));
        form.clearErrors(key);
    }

    const schoolClass = options.schoolClasses.find(
        (item) => item.id === data.school_class_id,
    );

    // 授業を変えたとき、消えずに残る記録があることを知らせる（保存は止めない）
    const placementChanged =
        original !== null &&
        (data.school_class_id !== original.schoolClassId ||
            data.section_id !== original.sectionId);
    // 今の曜日・時間の、これからの記録（元の授業回が今日以降のもの）の件数
    const upcomingInPlacement = upcomingAttendanceDates.filter(
        (item) => item.lesson_date >= (withdrawal?.today ?? ''),
    ).length;

    // 休会の開始月で「もっと前の月」を選んでいるか。保存した開始月が先々月以前なら、開いたときから選んだ形にする
    const [leaveEarlier, setLeaveEarlier] = useState(
        data.leave_from !== '' &&
            options.leaveEarlierMonths.includes(data.leave_from),
    );

    // 退会日で「日付を指定する」を選んでいるか。保存した退会日が月末でなければ、開いたときから選んだ形にする
    const [withdrawalCustom, setWithdrawalCustom] = useState(
        withdrawal !== null &&
            data.withdrawn_on !== '' &&
            !withdrawal.monthEnds.includes(data.withdrawn_on),
    );

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        // 「もっと前の月」「日付を指定する」を選んだまま月・日を選んでいなければ、送らずに知らせる
        // （送ると「休会なし」「退会日なし」で保存されるため）
        const missing: Partial<Record<keyof StudentFormData, string>> = {};

        if (leaveEarlier && data.leave_from === '') {
            missing.leave_from = '開始月を選んでください。';
        }

        if (
            !withdrawn &&
            withdrawal !== null &&
            withdrawalCustom &&
            data.withdrawn_on === ''
        ) {
            missing.withdrawn_on = '退会日を選んでください。';
        }

        if (Object.keys(missing).length > 0) {
            form.clearErrors();
            form.setError(missing);

            return;
        }

        onSubmit();
    }

    function changeSchoolClass(value: string) {
        const id = Number(value);
        const next = options.schoolClasses.find((item) => item.id === id);

        // 応用クラスどうし（同じ「B」の回）なら、選んだ曜日・時間をそのまま使う
        const keepSection = next?.sections.some(
            (section) => section.id === data.section_id,
        );

        setData((current) => ({
            ...current,
            school_class_id: id,
            section_id: keepSection ? current.section_id : null,
        }));
        form.clearErrors('school_class_id');
    }

    return (
        <form onSubmit={submit} noValidate className="grid gap-6">
            <FormErrorSummary errors={errors} fields={STUDENT_FIELDS} />

            <FormSection id="basic" title="基本情報" first>
                <div className="grid gap-2">
                    <FieldLabel htmlFor="name" required>
                        名前
                    </FieldLabel>
                    <Input
                        id="name"
                        name="name"
                        value={data.name}
                        onChange={(event) => update('name', event.target.value)}
                        autoComplete="off"
                        placeholder="例：佐藤 はると"
                        {...fieldErrorProps('name', errors.name)}
                    />
                    <FieldError inputId="name" message={errors.name} />
                </div>

                <div className="grid gap-2">
                    <FieldLabel htmlFor="name_kana" required>
                        名前カナ
                    </FieldLabel>
                    <Input
                        id="name_kana"
                        name="name_kana"
                        value={data.name_kana}
                        onChange={(event) =>
                            update('name_kana', event.target.value)
                        }
                        autoComplete="off"
                        placeholder="例：サトウ ハルト"
                        {...fieldErrorProps('name_kana', errors.name_kana)}
                    />
                    <FieldError
                        inputId="name_kana"
                        message={errors.name_kana}
                    />
                </div>

                {/* 学年と性別は横に並べる。片方の下にだけエラーの文が出ても、上にそろえたままにする */}
                <div className="grid grid-cols-2 items-start gap-3">
                    <div className="grid gap-2">
                        <FieldLabel htmlFor="grade" required>
                            学年
                        </FieldLabel>
                        <Select
                            value={data.grade}
                            onValueChange={(value) => update('grade', value)}
                        >
                            <SelectTrigger
                                id="grade"
                                className="w-full"
                                {...fieldErrorProps('grade', errors.grade)}
                            >
                                <SelectValue placeholder="選んでください" />
                            </SelectTrigger>
                            <SelectContent>
                                {options.grades.map((grade) => (
                                    <SelectItem key={grade} value={grade}>
                                        {grade}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError inputId="grade" message={errors.grade} />
                    </div>
                    <div className="grid gap-2">
                        <FieldLabel htmlFor="gender">性別</FieldLabel>
                        <Select
                            value={data.gender === '' ? NONE : data.gender}
                            onValueChange={(value) =>
                                update('gender', value === NONE ? '' : value)
                            }
                        >
                            <SelectTrigger
                                id="gender"
                                className="w-full data-[unset]:text-text-faint"
                                data-unset={data.gender === '' || undefined}
                                {...fieldErrorProps('gender', errors.gender)}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={NONE}>未設定</SelectItem>
                                {GENDER_OPTIONS.map((gender) => (
                                    <SelectItem
                                        key={gender.value}
                                        value={gender.value}
                                    >
                                        {gender.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError inputId="gender" message={errors.gender} />
                    </div>
                </div>

                <div className="grid gap-2">
                    <FieldLabel htmlFor="note">特記事項</FieldLabel>
                    <Textarea
                        id="note"
                        name="note"
                        value={data.note}
                        onChange={(event) => update('note', event.target.value)}
                        maxLength={1000}
                        {...fieldErrorProps('note', errors.note)}
                    />
                    <FieldError inputId="note" message={errors.note} />
                </div>
            </FormSection>

            {!withdrawn && (
                <FormSection id="placement" title="授業">
                    <div className="grid gap-2">
                        <FieldLabel htmlFor="school_class_id" required>
                            授業クラス
                        </FieldLabel>
                        <Select
                            value={
                                data.school_class_id === null
                                    ? ''
                                    : String(data.school_class_id)
                            }
                            onValueChange={changeSchoolClass}
                        >
                            <SelectTrigger
                                id="school_class_id"
                                className="w-full"
                                {...fieldErrorProps(
                                    'school_class_id',
                                    errors.school_class_id,
                                )}
                            >
                                <SelectValue placeholder="選んでください" />
                            </SelectTrigger>
                            <SelectContent>
                                {options.schoolClasses.map((item) => (
                                    <SelectItem
                                        key={item.id}
                                        value={String(item.id)}
                                    >
                                        {item.display_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <FieldError
                            inputId="school_class_id"
                            message={errors.school_class_id}
                        />
                    </div>

                    <div className="grid gap-2">
                        <FieldLabel
                            htmlFor="section_id"
                            id="section_id-label"
                            required
                        >
                            曜日・時間
                        </FieldLabel>
                        <SectionPicker
                            name="section_id"
                            id="section_id"
                            labelledBy="section_id-label"
                            sections={schoolClass?.sections ?? null}
                            value={data.section_id}
                            onChange={(id) => update('section_id', id)}
                            capacity={options.capacity}
                            ownSectionId={original?.sectionId ?? null}
                            error={errors.section_id}
                        />
                        {placementChanged && upcomingInPlacement > 0 && (
                            <Notice>
                                今の曜日・時間に、これからの欠席連絡などが
                                {upcomingInPlacement}
                                件あります。変えると出席記録・一覧に出なくなります。
                            </Notice>
                        )}
                    </div>
                </FormSection>
            )}

            <FormSection id="guardian" title="保護者" required>
                <div className="grid gap-2">
                    <GuardianPicker
                        guardians={options.guardians}
                        value={data.guardian_id}
                        onChange={(id) => update('guardian_id', id)}
                        studentName={data.name}
                        studentKana={data.name_kana}
                        {...fieldErrorProps('guardian_id', errors.guardian_id)}
                    />
                    <FieldError
                        inputId="guardian_id"
                        message={errors.guardian_id}
                    />
                    {creating && (
                        <p className="text-sm text-muted-foreground">
                            {NEW_FAMILY_HINT}
                        </p>
                    )}
                </div>
            </FormSection>

            {!withdrawn && (
                <FormSection id="leave" title="休会">
                    <div className="grid grid-cols-2 items-start gap-3">
                        <LeaveFromField
                            months={options.leaveFromMonths}
                            earlierMonths={options.leaveEarlierMonths}
                            value={data.leave_from}
                            earlier={leaveEarlier}
                            onChange={(value, earlier) => {
                                setLeaveEarlier(earlier);
                                setData('leave_from', value);
                                form.clearErrors('leave_from');
                            }}
                            error={errors.leave_from}
                        />
                        <MonthSelect
                            id="leave_until"
                            label="終了月"
                            months={options.leaveUntilMonths}
                            value={data.leave_until}
                            onChange={(value) => update('leave_until', value)}
                            error={errors.leave_until}
                        />
                    </div>
                    <p className="text-sm text-muted-foreground">
                        開始月だけ入力すると、終了月が決まるまで休会が続きます。
                    </p>
                </FormSection>
            )}

            {!withdrawn && withdrawal !== null && (
                <FormSection id="withdrawal" title="退会">
                    <WithdrawalField
                        value={data.withdrawn_on}
                        custom={withdrawalCustom}
                        onChange={(value, custom) => {
                            setWithdrawalCustom(custom);
                            setData('withdrawn_on', value);
                            form.clearErrors('withdrawn_on');
                        }}
                        options={withdrawal}
                        error={errors.withdrawn_on}
                        upcomingAttendanceDates={upcomingAttendanceDates}
                    />
                </FormSection>
            )}

            <div className="flex gap-2">
                <Button asChild variant="outline">
                    <Link href={cancelHref} onClick={onCancelClick}>
                        キャンセル
                    </Link>
                </Button>
                <Button
                    type="submit"
                    className="flex-1"
                    disabled={form.processing}
                >
                    保存
                </Button>
            </div>
        </form>
    );
}

// 見出し（14px・700）と線で区切ったまとまり
function FormSection({
    id,
    title,
    first = false,
    required = false,
    children,
}: {
    id: string;
    title: string;
    first?: boolean;
    // 入力が1つだけでラベルを置かないまとまり（保護者）は、見出しの右に「必須」を付ける
    required?: boolean;
    children: ReactNode;
}) {
    return (
        <section
            aria-labelledby={`${id}-heading`}
            className={
                first ? 'grid gap-4' : 'grid gap-4 border-t border-border pt-5'
            }
        >
            <h2
                id={`${id}-heading`}
                className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground"
            >
                {title}
                {required && <RequiredBadge />}
            </h2>
            {children}
        </section>
    );
}

// お知らせ（灰色の背景＋ⓘ）
export function Notice({ children }: { children: ReactNode }) {
    return (
        <p className="flex items-start gap-1.5 rounded-lg bg-muted px-3 py-2 text-sm text-foreground">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span>{children}</span>
        </p>
    );
}

/**
 * 控えめな特別な選び方（休会の開始月の「… もっと前の月」、退会日の「… 日付を指定する」）。
 * 「未設定」のすぐ下に置き、14px・灰色で頭に「… 」を付け、下に線を引いて普通の選択肢と分ける。
 * 押せる高さ・キーボード・読み上げソフトでの選び方は、普通の選択肢と同じ（デザイントークン定義書「選ぶ欄（select）」）
 */
function SpecialSelectItem({
    value,
    children,
}: {
    value: string;
    children: string;
}) {
    return (
        <>
            <SelectItem value={value} className="text-sm text-muted-foreground">
                … {children}
            </SelectItem>
            <SelectSeparator />
        </>
    );
}

// 休会の開始月。ふだんは先月からの月を選び、それより前は「… もっと前の月」から2つ目の select で選ぶ
function LeaveFromField({
    months,
    earlierMonths,
    value,
    earlier,
    onChange,
    error,
}: {
    months: string[];
    // 1年前から先々月まで（古い順）
    earlierMonths: string[];
    value: string;
    earlier: boolean;
    // 開始月（"2026-12"。未設定なら空）と、「もっと前の月」を選んでいるか
    onChange: (value: string, earlier: boolean) => void;
    error: string | undefined;
}) {
    const selectValue = earlier ? EARLIER : value === '' ? NONE : value;
    // エラーは、選び直す欄（「もっと前の月」を選んでいれば2つ目の select）に付ける
    const errorProps = fieldErrorProps('leave_from', error);

    return (
        <div className="grid content-start gap-2">
            <FieldLabel htmlFor="leave_from">開始月</FieldLabel>
            <Select
                value={selectValue}
                onValueChange={(next) => {
                    if (next === EARLIER) {
                        // 2つ目の select で月を選ぶまでは空にする
                        onChange(earlier ? value : '', true);

                        return;
                    }

                    onChange(next === NONE ? '' : next, false);
                }}
            >
                <SelectTrigger
                    id="leave_from"
                    className="w-full data-[unset]:text-text-faint"
                    data-unset={selectValue === NONE || undefined}
                    {...(earlier ? {} : errorProps)}
                >
                    <SelectValue>
                        {earlier ? 'もっと前の月' : undefined}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={NONE}>未設定</SelectItem>
                    <SpecialSelectItem value={EARLIER}>
                        もっと前の月
                    </SpecialSelectItem>
                    {months.map((month) => (
                        <SelectItem key={month} value={month}>
                            {formatMonth(month)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {earlier && (
                <Select
                    value={value}
                    onValueChange={(next) => onChange(next, true)}
                >
                    <SelectTrigger
                        className="w-full"
                        aria-label="もっと前の開始月"
                        {...(earlier ? errorProps : {})}
                    >
                        <SelectValue placeholder="月を選ぶ" />
                    </SelectTrigger>
                    <SelectContent>
                        {earlierMonths.map((month) => (
                            <SelectItem key={month} value={month}>
                                {formatMonth(month)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
            <FieldError inputId="leave_from" message={error} />
        </div>
    );
}

// 休会の月を選ぶ（任意。先頭に「未設定」）
function MonthSelect({
    id,
    label,
    months,
    value,
    onChange,
    error,
}: {
    id: string;
    label: string;
    months: string[];
    value: string;
    onChange: (value: string) => void;
    error: string | undefined;
}) {
    return (
        // 隣の開始月の下に2つ目の select が出ても、上にそろえたままにする
        <div className="grid content-start gap-2">
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <Select
                value={value === '' ? NONE : value}
                onValueChange={(next) => onChange(next === NONE ? '' : next)}
            >
                <SelectTrigger
                    id={id}
                    className="w-full data-[unset]:text-text-faint"
                    data-unset={value === '' || undefined}
                    {...fieldErrorProps(id, error)}
                >
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={NONE}>未設定</SelectItem>
                    {months.map((month) => (
                        <SelectItem key={month} value={month}>
                            {formatMonth(month)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <FieldError inputId={id} message={error} />
        </div>
    );
}

// 退会日。ふだんは月末を選び、月の途中は「日付を指定する」でカレンダーから選ぶ
function WithdrawalField({
    value,
    custom,
    onChange,
    options,
    error,
    upcomingAttendanceDates,
}: {
    value: string;
    // 「日付を指定する」を選んでいるか（選んだまま日が無いと保存できないので、フォームの側で持つ）
    custom: boolean;
    // 退会日（"2026-12-31"。未設定なら空）と、「日付を指定する」を選んでいるか
    onChange: (value: string, custom: boolean) => void;
    options: WithdrawalOptions;
    error: string | undefined;
    // その生徒の、元の授業回か補講先の日付が今日以降の出席記録
    upcomingAttendanceDates: UpcomingAttendance[];
}) {
    // 日付の欄の下のカレンダーを開いているか（押すと開き、日を選ぶと閉じる）
    const [calendarOpen, setCalendarOpen] = useState(false);
    const selectValue = custom ? CUSTOM : value === '' ? NONE : value;
    // エラーは、選び直す欄（「日付を指定する」を選んでいれば日付の欄）に付ける
    const errorProps = fieldErrorProps('withdrawn_on', error);
    // 退会日より後で今日以降の日（出席記録・一覧に出なくなる）か
    const isAfterWithdrawal = (date: string | null) =>
        date !== null && date > value && date >= options.today;
    // 退会日より後の記録の件数。元の授業回か補講先のどちらかが退会日より後なら、1件と数える
    const afterWithdrawal =
        value === ''
            ? 0
            : upcomingAttendanceDates.filter(
                  (item) =>
                      isAfterWithdrawal(item.lesson_date) ||
                      isAfterWithdrawal(item.makeup_lesson_date),
              ).length;

    return (
        <div className="grid gap-2">
            <FieldLabel htmlFor="withdrawn_on">退会日</FieldLabel>
            <Select
                value={selectValue}
                onValueChange={(next) => {
                    if (next === CUSTOM) {
                        // すでに退会日があれば（月末の日でも）消さずに、日付の欄にその日を出す
                        onChange(value, true);
                        // まだ日が無いときだけ、すぐ選べるようにカレンダーを開いて出す
                        setCalendarOpen(value === '');

                        return;
                    }

                    setCalendarOpen(false);
                    onChange(next === NONE ? '' : next, false);
                }}
            >
                <SelectTrigger
                    id="withdrawn_on"
                    className="w-full data-[unset]:text-text-faint"
                    data-unset={selectValue === NONE || undefined}
                    {...(custom ? {} : errorProps)}
                >
                    <SelectValue>
                        {custom ? '日付を指定する' : undefined}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value={NONE}>未設定</SelectItem>
                    <SpecialSelectItem value={CUSTOM}>
                        日付を指定する
                    </SpecialSelectItem>
                    {options.monthEnds.map((date) => (
                        <SelectItem key={date} value={date}>
                            {formatWithdrawalDate(date)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {!custom && <FieldError inputId="withdrawn_on" message={error} />}

            {custom && (
                <>
                    {/* 日付の欄。入力欄と同じ形（白い枠・高さ44px・16px）で、押すとカレンダーを開く。
                        読み上げソフトでは「退会日：2026年12月12日（土）」のように、選んだ日も読む */}
                    <button
                        type="button"
                        aria-expanded={calendarOpen}
                        {...errorProps}
                        onClick={() => setCalendarOpen((open) => !open)}
                        className="flex h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-left text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
                    >
                        <span>
                            <span className="sr-only">退会日：</span>
                            {value === '' ? (
                                <span className="text-text-faint">
                                    日付を選ぶ
                                </span>
                            ) : (
                                formatDateWithWeekday(value)
                            )}
                        </span>
                        <CalendarDays
                            aria-hidden
                            className="size-5 shrink-0 text-muted-foreground"
                        />
                    </button>
                    <FieldError inputId="withdrawn_on" message={error} />
                    {calendarOpen && (
                        <DayCalendar
                            label="退会日を選ぶ"
                            value={value}
                            onSelect={(date) => {
                                onChange(date, true);
                                setCalendarOpen(false);
                            }}
                            today={options.today}
                            min={options.range[0]}
                            max={options.range[1]}
                        />
                    )}
                </>
            )}

            <p className="text-sm text-muted-foreground">
                この日まで在籍し、次の日から出席記録・一覧に出なくなります。
            </p>

            {afterWithdrawal > 0 && (
                <Notice>
                    退会日より後に、欠席連絡などが{afterWithdrawal}
                    件あります。出席記録・一覧に出なくなります。
                </Notice>
            )}
        </div>
    );
}
