import { describe, expect, it } from 'vitest';
import {
    formatWithdrawalDate,
    isMonthEnd,
    normalizeForSearch,
    splitByFamilyName,
    studentTags,
} from '@/lib/student';

const TODAY = '2026-12-02';

function tags(student: {
    leave_from?: string | null;
    leave_until?: string | null;
    withdrawn_on?: string | null;
}) {
    return studentTags(
        {
            leave_from: student.leave_from ?? null,
            leave_until: student.leave_until ?? null,
            withdrawn_on: student.withdrawn_on ?? null,
        },
        TODAY,
    );
}

describe('studentTags（生徒一覧の休会・退会の表示）', () => {
    it('休会も退会も無ければ、何も出さない', () => {
        expect(tags({})).toEqual([]);
    });

    it('休会中は灰色のバッジ「休会中」。終了月が決まっていれば「3月まで」', () => {
        expect(tags({ leave_from: '2026-11-01' })).toEqual([
            { kind: 'badge', label: '休会中', note: undefined },
        ]);
        expect(
            tags({ leave_from: '2026-11-01', leave_until: '2027-03-31' }),
        ).toEqual([{ kind: 'badge', label: '休会中', note: '3月まで' }]);
    });

    it('これから休会する生徒は、枠線のタグ「1月から休会」。1年以上先の月にだけ年を付ける', () => {
        expect(tags({ leave_from: '2027-01-01' })).toEqual([
            { kind: 'outline', label: '1月から休会' },
        ]);
        expect(tags({ leave_from: '2027-12-01' })).toEqual([
            { kind: 'outline', label: '2027年12月から休会' },
        ]);
    });

    it('休会の終了月が過ぎた生徒には、何も出さない', () => {
        expect(
            tags({ leave_from: '2026-08-01', leave_until: '2026-10-31' }),
        ).toEqual([]);
    });

    it('退会予定は「3月末で退会」、日付を指定したときは「12月15日で退会」', () => {
        expect(tags({ withdrawn_on: '2027-03-31' })).toEqual([
            { kind: 'outline', label: '3月末で退会' },
        ]);
        expect(tags({ withdrawn_on: '2026-12-15' })).toEqual([
            { kind: 'outline', label: '12月15日で退会' },
        ]);
        // 退会日の当日は、まだ在籍している
        expect(tags({ withdrawn_on: TODAY })).toEqual([
            { kind: 'outline', label: '12月2日で退会' },
        ]);
    });

    it('休会中で退会予定なら、両方を並べる', () => {
        expect(
            tags({ leave_from: '2026-11-01', withdrawn_on: '2027-03-31' }),
        ).toEqual([
            { kind: 'badge', label: '休会中', note: undefined },
            { kind: 'outline', label: '3月末で退会' },
        ]);
    });

    it('退会した生徒は、灰色のバッジ「退会」と退会日だけ', () => {
        expect(
            tags({ leave_from: '2026-07-01', withdrawn_on: '2026-09-30' }),
        ).toEqual([{ kind: 'badge', label: '退会', note: '2026年9月末' }]);
        expect(tags({ withdrawn_on: '2026-11-12' })).toEqual([
            { kind: 'badge', label: '退会', note: '2026年11月12日' },
        ]);
    });
});

describe('退会日の表示', () => {
    it('月末かどうかを、うるう年も含めて見分ける', () => {
        expect(isMonthEnd('2027-02-28')).toBe(true);
        expect(isMonthEnd('2028-02-28')).toBe(false);
        expect(isMonthEnd('2028-02-29')).toBe(true);
    });

    it('月末は「2026年12月末」、それ以外は日付', () => {
        expect(formatWithdrawalDate('2026-12-31')).toBe('2026年12月末');
        expect(formatWithdrawalDate('2026-12-15')).toBe('2026年12月15日');
    });
});

describe('splitByFamilyName（保護者を選ぶシートの候補）', () => {
    const guardians = [
        { id: 1, name: '伊藤 美咲', name_kana: 'イトウ ミサキ' },
        { id: 2, name: '佐藤 陽子', name_kana: 'サトウ ヨウコ' },
        { id: 3, name: '加藤 健一', name_kana: null },
        // 漢字は違うが、カナの苗字が同じ
        { id: 4, name: '左藤 誠', name_kana: 'サトウ マコト' },
        // カナが未登録なので、漢字だけで比べる
        { id: 5, name: '佐藤 真', name_kana: null },
    ];
    const ids = (list: { id: number }[]) => list.map((item) => item.id);

    it('名前・カナの苗字のどちらかが同じ保護者を候補にし、並びは受け取った順のまま', () => {
        const { candidates, others } = splitByFamilyName(
            guardians,
            '佐藤 はると',
            'サトウ ハルト',
        );

        expect(ids(candidates)).toEqual([2, 4, 5]);
        expect(ids(others)).toEqual([1, 3]);
    });

    it('全角の空白・ひらがなのカナで入力していても比べられる', () => {
        expect(
            ids(
                splitByFamilyName(guardians, '左藤　ゆうま', 'さとう ゆうま')
                    .candidates,
            ),
        ).toEqual([2, 4]);
    });

    it('生徒の名前に空白が無い・未入力のときは分けない（カナに空白があっても）', () => {
        for (const name of ['佐藤はると', '', '   ']) {
            const { candidates, others } = splitByFamilyName(
                guardians,
                name,
                'サトウ ハルト',
            );

            expect(candidates).toEqual([]);
            expect(ids(others)).toEqual([1, 2, 3, 4, 5]);
        }
    });

    it('苗字が同じ保護者がいなければ、候補は空', () => {
        expect(
            splitByFamilyName(guardians, '森 つむぎ', 'モリ ツムギ').candidates,
        ).toEqual([]);
    });
});

describe('normalizeForSearch（保護者を選ぶシートの検索）', () => {
    it('空白を除き、ひらがな・半角カナを全角カタカナにそろえる', () => {
        expect(normalizeForSearch('さとう　ようこ')).toBe('サトウヨウコ');
        expect(normalizeForSearch('ｻﾄｳ ﾖｳｺ')).toBe('サトウヨウコ');
        expect(normalizeForSearch('佐藤 陽子')).toBe('佐藤陽子');
    });
});
