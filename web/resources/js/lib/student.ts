// 生徒の画面（一覧・登録編集）で使う、表示の文と判定
import { addDays } from '@/lib/date-format';
import type { StudentListItem } from '@/types';

// 性別の選択肢（値と画面に出す言葉）
export const GENDER_OPTIONS = [
    { value: 'male', label: '男の子' },
    { value: 'female', label: '女の子' },
] as const;

// 年月・日付を年・月・日の数に分ける（"2026-12" も "2026-12-15" も受け付ける）
function parts(date: string): { year: number; month: number; day: number } {
    const [year, month, day] = date.split('-').map(Number);

    return { year, month, day: day ?? 1 };
}

// 月末の日か。"2026-12-31" → true、"2026-12-15" → false
export function isMonthEnd(date: string): boolean {
    return addDays(date, 1).endsWith('-01');
}

// "2026-12" → "2026年12月"
export function formatMonth(month: string): string {
    const { year, month: m } = parts(month);

    return `${year}年${m}月`;
}

// 退会日の選択肢・表示。月末は「2026年12月末」、それ以外は「2026年12月15日」
export function formatWithdrawalDate(date: string): string {
    const { year, month, day } = parts(date);

    return isMonthEnd(date)
        ? `${year}年${month}月末`
        : `${year}年${month}月${day}日`;
}

// "2026-09-30" → "2026年9月30日"
export function formatFullDate(date: string): string {
    const { year, month, day } = parts(date);

    return `${year}年${month}月${day}日`;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

// 退会日の日付の欄に出す形。"2026-12-12" → "2026年12月12日（土）"
export function formatDateWithWeekday(date: string): string {
    const { year, month, day } = parts(date);
    const weekday = WEEKDAYS[new Date(year, month - 1, day).getDay()];

    return `${year}年${month}月${day}日（${weekday}）`;
}

// 一覧のタグの月。1年以上先の月にだけ年を付ける（今日が 2026-12-02 なら "2027-03" → "3月"、"2027-12" → "2027年12月"）
function shortMonth(date: string, today: string): string {
    const target = parts(date);
    const now = parts(today);
    const monthsAhead =
        (target.year - now.year) * 12 + (target.month - now.month);

    return monthsAhead >= 12
        ? `${target.year}年${target.month}月`
        : `${target.month}月`;
}

// 一覧の2行目の後ろに並べる、休会・退会の表示
export type StudentTag =
    // 灰色のバッジ（休会中・退会）と、後ろに小さな補足
    | { kind: 'badge'; label: string; note?: string }
    // 白地に枠線のタグ（これから休会・退会予定）
    | { kind: 'outline'; label: string };

export function studentTags(
    student: Pick<
        StudentListItem,
        'leave_from' | 'leave_until' | 'withdrawn_on'
    >,
    today: string,
): StudentTag[] {
    const {
        leave_from: from,
        leave_until: until,
        withdrawn_on: withdrawn,
    } = student;

    // 退会した生徒：「退会」と退会日
    if (withdrawn !== null && withdrawn < today) {
        return [
            {
                kind: 'badge',
                label: '退会',
                note: isMonthEnd(withdrawn)
                    ? formatWithdrawalDate(withdrawn)
                    : formatFullDate(withdrawn),
            },
        ];
    }

    const tags: StudentTag[] = [];

    if (from !== null) {
        if (from <= today && (until === null || until >= today)) {
            // 休会中。終了月が決まっていれば「3月まで」
            tags.push({
                kind: 'badge',
                label: '休会中',
                note:
                    until === null
                        ? undefined
                        : `${shortMonth(until, today)}まで`,
            });
        } else if (from > today) {
            tags.push({
                kind: 'outline',
                label: `${shortMonth(from, today)}から休会`,
            });
        }
        // 休会の終了月が過ぎた生徒には何も出さない
    }

    // 退会予定：月末なら「3月末で退会」、日付を指定したなら「12月15日で退会」
    if (withdrawn !== null) {
        const { day } = parts(withdrawn);
        const month = shortMonth(withdrawn, today);

        tags.push({
            kind: 'outline',
            label: isMonthEnd(withdrawn)
                ? `${month}末で退会`
                : `${month}${day}日で退会`,
        });
    }

    return tags;
}

// 検索で比べるための形。空白を除き、半角カナを全角に、ひらがなをカタカナにする
export function normalizeForSearch(value: string): string {
    return value
        .normalize('NFKC')
        .replace(/\s+/g, '')
        .replace(/[ぁ-ゖ]/g, (char) =>
            String.fromCharCode(char.charCodeAt(0) + 0x60),
        );
}

// 送らない項目を除いたコピー（登録では退会日を、退会した生徒の編集では授業・休会・退会日を送らない）
export function omitKeys<T extends object, K extends keyof T>(
    data: T,
    keys: readonly K[],
): Omit<T, K> {
    const copy = { ...data };

    for (const key of keys) {
        delete copy[key];
    }

    return copy;
}

// 名前の苗字（空白の前）。全角の空白・半角カナもそろえ、ひらがなはカタカナにして比べられる形にする。
// 空白が無い・未入力なら null。"佐藤 はると"（全角の空白でもよい）→ "佐藤"、"さとう はると" → "サトウ"
export function familyName(value: string | null | undefined): string | null {
    const parts = (value ?? '').normalize('NFKC').trim().split(/\s+/);

    if (parts.length < 2) {
        return null;
    }

    return parts[0].replace(/[ぁ-ゖ]/g, (char) =>
        String.fromCharCode(char.charCodeAt(0) + 0x60),
    );
}

/**
 * 保護者を選ぶシートで、入力中の生徒と苗字が同じ保護者（候補）と、ほかの保護者に分ける。
 * 生徒の名前・名前カナの苗字を、保護者の名前・名前カナの苗字と比べ、どちらかが一致すれば候補にする
 * （カナが未登録の保護者は漢字だけで比べる）。並びは受け取った順（会員番号の順）のまま。
 * 生徒の名前に空白が無い・未入力のときは分けない（candidates が空）
 */
export function splitByFamilyName<
    T extends { name: string; name_kana: string | null },
>(
    guardians: T[],
    studentName: string,
    studentKana: string,
): { candidates: T[]; others: T[] } {
    const name = familyName(studentName);

    if (name === null) {
        return { candidates: [], others: guardians };
    }

    const kana = familyName(studentKana);
    const candidates: T[] = [];
    const others: T[] = [];

    for (const guardian of guardians) {
        const guardianKana = familyName(guardian.name_kana);
        const matched =
            familyName(guardian.name) === name ||
            (kana !== null && guardianKana !== null && guardianKana === kana);

        (matched ? candidates : others).push(guardian);
    }

    return { candidates, others };
}

// 保護者の編集画面から開いたときに、戻り先（開いた元の保護者）を送信先へ持ち回すクエリ
export function fromGuardianQuery(
    fromGuardianId: number | null,
): Record<string, string | number> {
    return fromGuardianId === null
        ? {}
        : { from: 'guardian', guardian: fromGuardianId };
}
