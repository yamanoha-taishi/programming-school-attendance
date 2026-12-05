import { router } from '@inertiajs/core';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import StudentsCreate from '@/pages/admin/students/create';
import StudentsEdit from '@/pages/admin/students/edit';
import type {
    StudentDetail,
    StudentFormOptions,
    UpcomingAttendance,
} from '@/types';

// Head は Inertia のアプリの中でしか動かないため、テストでは置き換える
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return { ...original, Head: () => null };
});

const TODAY = '2026-12-02';

// 保護者が未登録のときの案内（「保護者一覧」を折り返さないよう、文の途中を span で囲んでいる）
const GUARDIAN_MISSING_HINT =
    '保護者がまだ登録されていないときは、先に「保護者一覧」から登録してください。';

function guardianMissingHint(_content: string, element: Element | null) {
    return (
        element?.tagName === 'P' &&
        element.textContent === GUARDIAN_MISSING_HINT
    );
}

const options: StudentFormOptions = {
    guardians: [
        {
            id: 1,
            member_code: '0001',
            name: '佐藤 陽子',
            name_kana: 'サトウ ヨウコ',
            students: ['佐藤 はると'],
        },
        {
            id: 2,
            member_code: '0002',
            name: '鈴木 大輔',
            name_kana: 'スズキ ダイスケ',
            students: [],
        },
    ],
    schoolClasses: [
        {
            id: 1,
            display_name: '基礎クラス1組',
            sections: [
                {
                    id: 3,
                    weekday: '火',
                    start_time: '15:00',
                    end_time: '16:00',
                    count: 6,
                },
                {
                    id: 8,
                    weekday: '金',
                    start_time: '15:00',
                    end_time: '16:00',
                    count: 6,
                },
                {
                    id: 11,
                    weekday: '土',
                    start_time: '10:00',
                    end_time: '11:00',
                    count: 4,
                },
            ],
        },
        {
            id: 2,
            display_name: '基礎クラス2組',
            sections: [
                {
                    id: 1,
                    weekday: '月',
                    start_time: '15:00',
                    end_time: '16:00',
                    count: 2,
                },
            ],
        },
    ],
    grades: ['年中', '年長', '小1', '小2'],
    capacity: 6,
    leaveFromMonths: ['2026-11', '2026-12', '2027-01'],
    leaveEarlierMonths: ['2026-08', '2026-09', '2026-10'],
    leaveUntilMonths: ['2026-11', '2026-12', '2027-01'],
};

function student(overrides: Partial<StudentDetail> = {}): StudentDetail {
    return {
        id: 10,
        name: '佐藤 はると',
        name_kana: 'サトウ ハルト',
        grade: '小2',
        gender: null,
        guardian_id: 1,
        school_class_id: 1,
        section_id: 3,
        note: null,
        leave_from: null,
        leave_until: null,
        withdrawn_on: null,
        withdrawn: false,
        ...overrides,
    };
}

// 出席記録1件（元の授業回の日付と、補講先の日付）
function upcoming(
    lessonDate: string,
    makeupLessonDate: string | null = null,
): UpcomingAttendance {
    return { lesson_date: lessonDate, makeup_lesson_date: makeupLessonDate };
}

function renderEdit(
    detail: StudentDetail = student(),
    props: {
        upcomingAttendanceDates?: UpcomingAttendance[];
        fromGuardianId?: number | null;
    } = {},
) {
    return render(
        <StudentsEdit
            {...options}
            student={detail}
            upcomingAttendanceDates={props.upcomingAttendanceDates ?? []}
            fromGuardianId={props.fromGuardianId ?? null}
            withdrawalMonthEnds={['2026-11-30', '2026-12-31', '2027-01-31']}
            withdrawalRange={['2026-11-30', '2027-01-31']}
            today={TODAY}
        />,
    );
}

describe('生徒の編集画面', () => {
    beforeEach(() => {
        vi.spyOn(router, 'patch').mockImplementation(() => {});
        vi.spyOn(router, 'post').mockImplementation(() => {});
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('見出しで「基本情報」「授業」「保護者」「休会」「退会」に区切る', () => {
        renderEdit();

        for (const title of ['基本情報', '授業', '保護者', '休会', '退会']) {
            expect(
                screen.getByRole('heading', { name: new RegExp(`^${title}`) }),
            ).toBeTruthy();
        }

        expect(
            screen.getByRole('button', { name: 'この生徒を削除' }),
        ).toBeTruthy();
    });

    it('曜日・時間に人数を出し、満員の回は選べない。今の回は、満員でも自分を数えて選んだまま', () => {
        renderEdit();

        const group = screen.getByRole('radiogroup', { name: /^曜日・時間/ });
        const tuesday = within(group).getByRole('radio', { name: /火曜/ });
        const friday = within(group).getByRole('radio', { name: /金曜/ });
        const saturday = within(group).getByRole('radio', { name: /土曜/ });

        expect((tuesday as HTMLInputElement).checked).toBe(true);
        expect((tuesday as HTMLInputElement).disabled).toBe(false);
        expect(tuesday.closest('label')?.textContent).toContain('6/6名');
        expect((friday as HTMLInputElement).disabled).toBe(true);
        expect(friday.closest('label')?.textContent).toContain('満員');
        expect(saturday.closest('label')?.textContent).toContain('4/6名');
    });

    it('曜日・時間を変えたとき、これからの記録があればお知らせを出す', async () => {
        const user = userEvent.setup();
        renderEdit(student(), {
            upcomingAttendanceDates: [upcoming('2026-12-08')],
        });

        expect(screen.queryByText(/これからの欠席連絡など/)).toBeNull();

        await user.click(screen.getByRole('radio', { name: /土曜/ }));

        expect(
            screen.getByText(
                '今の曜日・時間に、これからの欠席連絡などが1件あります。変えると出席記録・一覧に出なくなります。',
            ),
        ).toBeTruthy();
    });

    it('保護者はシートで探して選び直せる', async () => {
        const user = userEvent.setup();
        renderEdit();

        expect(screen.getByText('佐藤 陽子')).toBeTruthy();

        await user.click(screen.getByRole('button', { name: '保護者を変更' }));
        await user.type(
            screen.getByRole('searchbox', { name: '保護者を検索' }),
            'すずき',
        );

        expect(screen.getByText('該当 1件／全2件')).toBeTruthy();

        await user.click(screen.getByRole('button', { name: /鈴木 大輔/ }));

        expect(
            screen.queryByRole('searchbox', { name: '保護者を検索' }),
        ).toBeNull();
        expect(screen.getByText('鈴木 大輔')).toBeTruthy();
        expect(screen.getByText('0002')).toBeTruthy();
        // 編集画面には、保護者が未登録のときの案内を出さない
        expect(screen.queryByText(guardianMissingHint)).toBeNull();
    });

    it('保護者を選ぶシートで検索して0件のときは、一致しないことと保護者が未登録のときの案内を出す', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(screen.getByRole('button', { name: '保護者を変更' }));
        await user.type(
            screen.getByRole('searchbox', { name: '保護者を検索' }),
            '高橋',
        );

        expect(screen.getByText('該当 0件／全2件')).toBeTruthy();
        expect(
            screen.getByText('「高橋」に一致する保護者はいません'),
        ).toBeTruthy();
        expect(screen.getByText(guardianMissingHint)).toBeTruthy();
    });

    it('保護者を選ぶシートで、苗字が同じ保護者を「候補」にまとめて上に出し、検索したら小見出しを出さない', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(screen.getByRole('button', { name: '保護者を変更' }));

        const candidates = screen.getByRole('list', { name: '候補' });
        const others = screen.getByRole('list', { name: 'ほかの保護者' });

        expect(within(candidates).getByText('佐藤 陽子')).toBeTruthy();
        expect(within(others).getByText('鈴木 大輔')).toBeTruthy();

        await user.type(
            screen.getByRole('searchbox', { name: '保護者を検索' }),
            '0',
        );

        expect(screen.queryByRole('heading', { name: '候補' })).toBeNull();
        expect(
            screen.queryByRole('heading', { name: 'ほかの保護者' }),
        ).toBeNull();
        expect(screen.getByRole('list', { name: '保護者' })).toBeTruthy();
    });

    it('生徒の名前に空白が無いときは、保護者を選ぶシートに小見出しを出さない', async () => {
        const user = userEvent.setup();
        renderEdit(student({ name: '佐藤はると' }));

        await user.click(screen.getByRole('button', { name: '保護者を変更' }));

        expect(screen.queryByRole('heading', { name: '候補' })).toBeNull();
        expect(
            within(screen.getByRole('list', { name: '保護者' })).getAllByRole(
                'button',
            ),
        ).toHaveLength(2);
    });

    it('保存すると、保護者の編集画面から来たときは from=guardian を付けて送る', async () => {
        const user = userEvent.setup();
        renderEdit(student(), { fromGuardianId: 1 });

        expect(
            screen.getByRole('link', { name: '戻る' }).getAttribute('href'),
        ).toBe('/admin/guardians/1/edit');

        await user.click(screen.getByRole('button', { name: '保存' }));

        expect(router.patch).toHaveBeenCalledWith(
            '/admin/students/10?from=guardian&guardian=1',
            expect.objectContaining({ section_id: 3, withdrawn_on: '' }),
            expect.anything(),
        );
    });

    it('保護者の編集画面から開いた生徒の保護者を変えても、戻り先は開いた元の保護者', async () => {
        const user = userEvent.setup();
        // 開いた元は保護者1。生徒の保護者は、すでに保護者2に変えて保存してある
        renderEdit(student({ guardian_id: 2 }), { fromGuardianId: 1 });

        expect(
            screen.getByRole('link', { name: '戻る' }).getAttribute('href'),
        ).toBe('/admin/guardians/1/edit');
        expect(
            screen
                .getByRole('link', { name: 'キャンセル' })
                .getAttribute('href'),
        ).toBe('/admin/guardians/1/edit');

        await user.click(screen.getByRole('button', { name: '保存' }));

        expect(router.patch).toHaveBeenCalledWith(
            '/admin/students/10?from=guardian&guardian=1',
            expect.objectContaining({ guardian_id: 2 }),
            expect.anything(),
        );
    });

    it('「… 日付を指定する」で日を選ばずに保存すると、送らずに「退会日を選んでください。」を出す', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(screen.getByRole('combobox', { name: /退会日/ }));
        await user.click(
            screen.getByRole('option', { name: '… 日付を指定する' }),
        );
        await user.click(screen.getByRole('button', { name: '保存' }));

        // 上のバナーは件数だけ。文は日付の欄のすぐ下に出し、欄とつなぎ、カーソルを置く
        expect(screen.getByRole('alert').textContent).toBe(
            '入力内容を確認してください（1件）',
        );
        const dateField = screen.getByRole('button', { name: /退会日：/ });

        expect(dateField.getAttribute('aria-invalid')).toBe('true');
        expect(
            document.getElementById(
                dateField.getAttribute('aria-describedby') ?? '',
            )?.textContent,
        ).toBe('退会日を選んでください。');
        expect(document.activeElement).toBe(dateField);
        expect(router.patch).not.toHaveBeenCalled();

        // 日を選ぶとエラーが消え、送れる
        await user.click(screen.getByRole('button', { name: '12月20日' }));
        expect(screen.queryByRole('alert')).toBeNull();
        await user.click(screen.getByRole('button', { name: '保存' }));

        expect(router.patch).toHaveBeenCalledWith(
            '/admin/students/10',
            expect.objectContaining({ withdrawn_on: '2026-12-20' }),
            expect.anything(),
        );
    });

    it('保護者を選んだ状態で保護者のエラーが返ると、「変更」のボタンを赤い枠にして文とつなぎ、カーソルを移す', async () => {
        const user = userEvent.setup();
        // 選んだ保護者が保存の直前に削除されたときなど
        vi.mocked(router.patch).mockImplementation((_url, _data, options) => {
            options?.onError?.({
                guardian_id:
                    '選んだ保護者は削除されています。保護者を選び直してください。',
            });
            options?.onFinish?.(
                {} as Parameters<
                    NonNullable<NonNullable<typeof options>['onFinish']>
                >[0],
            );
        });
        renderEdit();

        await user.click(screen.getByRole('button', { name: '保存' }));

        const change = screen.getByRole('button', { name: '保護者を変更' });
        expect(change.getAttribute('aria-invalid')).toBe('true');
        expect(
            document.getElementById(
                change.getAttribute('aria-describedby') ?? '',
            )?.textContent,
        ).toBe('選んだ保護者は削除されています。保護者を選び直してください。');
        expect(document.activeElement).toBe(change);
    });

    it('保存してエラーが返ると、欄の下に文を出し、バナーは件数と欄に結び付かない文だけにして、最初のエラーの欄にカーソルを置く', async () => {
        const user = userEvent.setup();
        // サーバーが入力チェックのエラーを返したときの動き（Inertia の useForm に onError を呼ばせる）
        vi.mocked(router.patch).mockImplementation((_url, _data, options) => {
            options?.onError?.({
                section_id:
                    '選んだ曜日・時間は満員です。ほかの曜日・時間を選んでください。',
                name_kana: '名前カナは全角カタカナで入力してください。',
                student: 'ほかの人が先に保存しました。',
            });
            options?.onFinish?.(
                {} as Parameters<
                    NonNullable<NonNullable<typeof options>['onFinish']>
                >[0],
            );
        });
        renderEdit();

        await user.click(screen.getByRole('button', { name: '保存' }));

        // 件数は欄のエラーの数。欄に結び付かないエラーは、バナーに文をそのまま出す
        const banner = screen.getByRole('alert');
        expect(
            Array.from(banner.querySelectorAll('p')).map((p) => p.textContent),
        ).toEqual([
            '入力内容を確認してください（2件）',
            'ほかの人が先に保存しました。',
        ]);

        // 欄の下の文は、欄と aria-describedby でつなぐ
        const kana = screen.getByRole('textbox', { name: /^名前カナ/ });
        expect(kana.getAttribute('aria-invalid')).toBe('true');
        expect(
            document.getElementById(kana.getAttribute('aria-describedby') ?? '')
                ?.textContent,
        ).toBe('名前カナは全角カタカナで入力してください。');
        const sections = screen.getByRole('radiogroup', {
            name: /^曜日・時間/,
        });
        expect(sections.getAttribute('aria-invalid')).toBe('true');
        expect(
            document.getElementById(
                sections.getAttribute('aria-describedby') ?? '',
            )?.textContent,
        ).toBe(
            '選んだ曜日・時間は満員です。ほかの曜日・時間を選んでください。',
        );

        // 上から見て最初のエラーの欄（名前カナ）にカーソルを置く
        expect(document.activeElement).toBe(kana);

        // 入力し直すと、その欄の枠と文を消し、件数を減らす
        await user.type(kana, 'ア');
        expect(kana.getAttribute('aria-invalid')).toBeNull();
        expect(kana.getAttribute('aria-describedby')).toBeNull();
        expect(
            screen.queryByText('名前カナは全角カタカナで入力してください。'),
        ).toBeNull();
        expect(screen.getByRole('alert').textContent).toContain(
            '入力内容を確認してください（1件）',
        );
    });

    it('退会日より後に今日以降の記録があれば、その件数でお知らせを出す（授業の変更とは別の文）', async () => {
        const user = userEvent.setup();
        renderEdit(student(), {
            upcomingAttendanceDates: [
                upcoming('2026-12-08'),
                upcoming('2026-12-15'),
                upcoming('2027-01-12'),
            ],
        });

        expect(screen.queryByText(/退会日より後に/)).toBeNull();

        await user.click(screen.getByRole('combobox', { name: /退会日/ }));
        await user.click(screen.getByRole('option', { name: '2026年12月末' }));

        expect(
            screen.getByText(
                '退会日より後に、欠席連絡などが1件あります。出席記録・一覧に出なくなります。',
            ),
        ).toBeTruthy();
        expect(screen.queryByText(/今の曜日・時間に/)).toBeNull();
    });

    it('退会日のお知らせは、補講先の日付も数える。元の授業回と補講先の両方が退会日より後でも1件', async () => {
        const user = userEvent.setup();
        renderEdit(student(), {
            upcomingAttendanceDates: [
                // 元の授業回も補講先も退会日（12/31）より前：数えない
                upcoming('2026-12-08', '2026-12-19'),
                // 補講先だけが退会日より後：数える
                upcoming('2026-12-15', '2027-01-12'),
                // 元の授業回が今日より前で、補講先が退会日より後：数える
                upcoming('2026-11-25', '2027-01-19'),
                // 元の授業回と補講先の両方が退会日より後：1件と数える
                upcoming('2027-01-05', '2027-01-26'),
            ],
        });

        await user.click(screen.getByRole('combobox', { name: /退会日/ }));
        await user.click(screen.getByRole('option', { name: '2026年12月末' }));

        expect(
            screen.getByText(
                '退会日より後に、欠席連絡などが3件あります。出席記録・一覧に出なくなります。',
            ),
        ).toBeTruthy();
    });

    it('曜日・時間を変えたときのお知らせは、元の授業回が今日以降の記録だけを数える', async () => {
        const user = userEvent.setup();
        renderEdit(student(), {
            upcomingAttendanceDates: [
                upcoming('2026-11-25', '2026-12-12'),
                upcoming('2026-12-08'),
            ],
        });

        await user.click(screen.getByRole('radio', { name: /土曜/ }));

        expect(
            screen.getByText(
                '今の曜日・時間に、これからの欠席連絡などが1件あります。変えると出席記録・一覧に出なくなります。',
            ),
        ).toBeTruthy();
    });

    it('休会の開始月は「未設定」「… もっと前の月」の下に、先月からの月を古い順に並べる', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(
            screen.getByRole('combobox', { name: '開始月（任意）' }),
        );

        expect(
            screen.getAllByRole('option').map((option) => option.textContent),
        ).toEqual([
            '未設定',
            '… もっと前の月',
            '2026年11月',
            '2026年12月',
            '2027年1月',
        ]);
    });

    it('「… もっと前の月」を選ぶと2つ目の select を出し、月を選ばずに保存すると「開始月を選んでください。」', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(
            screen.getByRole('combobox', { name: '開始月（任意）' }),
        );
        await user.click(
            screen.getByRole('option', { name: '… もっと前の月' }),
        );

        expect(
            screen.getByRole('combobox', { name: '開始月（任意）' })
                .textContent,
        ).toBe('もっと前の月');
        const earlier = screen.getByRole('combobox', {
            name: 'もっと前の開始月',
        });

        expect(earlier.textContent).toBe('月を選ぶ');

        await user.click(screen.getByRole('button', { name: '保存' }));

        // 上のバナーは件数だけ。文は2つ目の select のすぐ下に出し、その select とつなぎ、カーソルを置く
        expect(screen.getByRole('alert').textContent).toBe(
            '入力内容を確認してください（1件）',
        );
        expect(earlier.getAttribute('aria-invalid')).toBe('true');
        expect(
            document.getElementById(
                earlier.getAttribute('aria-describedby') ?? '',
            )?.textContent,
        ).toBe('開始月を選んでください。');
        expect(
            screen
                .getByRole('combobox', { name: '開始月（任意）' })
                .getAttribute('aria-invalid'),
        ).toBeNull();
        expect(document.activeElement).toBe(earlier);
        expect(router.patch).not.toHaveBeenCalled();

        // 2つ目の select は、ほかの月の欄と同じく古い順
        await user.click(earlier);
        expect(
            screen.getAllByRole('option').map((option) => option.textContent),
        ).toEqual(['2026年8月', '2026年9月', '2026年10月']);
        await user.click(screen.getByRole('option', { name: '2026年9月' }));
        await user.click(screen.getByRole('button', { name: '保存' }));

        expect(router.patch).toHaveBeenCalledWith(
            '/admin/students/10',
            expect.objectContaining({ leave_from: '2026-09' }),
            expect.anything(),
        );
    });

    it('保存した開始月が先々月以前なら、「もっと前の月」とその月で出し、先月以降に戻すと2つ目の select を消す', async () => {
        const user = userEvent.setup();
        renderEdit(student({ leave_from: '2026-08' }));

        expect(
            screen.getByRole('combobox', { name: '開始月（任意）' })
                .textContent,
        ).toBe('もっと前の月');
        expect(
            screen.getByRole('combobox', { name: 'もっと前の開始月' })
                .textContent,
        ).toBe('2026年8月');

        await user.click(
            screen.getByRole('combobox', { name: '開始月（任意）' }),
        );
        await user.click(screen.getByRole('option', { name: '2026年12月' }));

        expect(
            screen.queryByRole('combobox', { name: 'もっと前の開始月' }),
        ).toBeNull();
    });

    it('退会日は「未設定」「… 日付を指定する」の下に月末を並べる', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(screen.getByRole('combobox', { name: /退会日/ }));

        expect(
            screen.getAllByRole('option').map((option) => option.textContent),
        ).toEqual([
            '未設定',
            '… 日付を指定する',
            '2026年11月末',
            '2026年12月末',
            '2027年1月末',
        ]);
    });

    it('保存した退会日が月の途中なら、「日付を指定する」と日付の欄に出し、欄を押すとカレンダーを開き、日を選ぶと閉じる', async () => {
        const user = userEvent.setup();
        renderEdit(student({ withdrawn_on: '2026-12-15' }));

        expect(
            screen.getByRole('combobox', { name: /退会日/ }).textContent,
        ).toContain('日付を指定する');
        const field = screen.getByRole('button', { name: /^退会日：/ });

        expect(field.textContent).toBe('退会日：2026年12月15日（火）');
        // 保存した日があるときは、カレンダーを閉じた状態で出す
        expect(
            screen.queryByRole('group', { name: '退会日を選ぶ' }),
        ).toBeNull();

        await user.click(field);

        expect(
            screen
                .getByRole('button', { name: '12月15日' })
                .getAttribute('aria-pressed'),
        ).toBe('true');

        await user.click(screen.getByRole('button', { name: '12月20日' }));

        expect(
            screen.queryByRole('group', { name: '退会日を選ぶ' }),
        ).toBeNull();
        expect(field.textContent).toBe('退会日：2026年12月20日（日）');
    });

    it('「… 日付を指定する」を選んだ直後は、空の日付の欄の下にカレンダーを開いて出す', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(screen.getByRole('combobox', { name: /退会日/ }));
        await user.click(
            screen.getByRole('option', { name: '… 日付を指定する' }),
        );

        expect(
            screen.getByRole('button', { name: /^退会日：/ }).textContent,
        ).toBe('退会日：日付を選ぶ');
        expect(
            screen.getByRole('group', { name: '退会日を選ぶ' }),
        ).toBeTruthy();
    });

    it('月末を選んだあとに「… 日付を指定する」を選ぶと、その日を消さずに日付の欄に出し、カレンダーは開かない', async () => {
        const user = userEvent.setup();
        renderEdit();

        await user.click(screen.getByRole('combobox', { name: /退会日/ }));
        await user.click(screen.getByRole('option', { name: '2026年12月末' }));
        await user.click(screen.getByRole('combobox', { name: /退会日/ }));
        await user.click(
            screen.getByRole('option', { name: '… 日付を指定する' }),
        );

        expect(
            screen.getByRole('button', { name: /^退会日：/ }).textContent,
        ).toBe('退会日：2026年12月31日（木）');
        expect(
            screen.queryByRole('group', { name: '退会日を選ぶ' }),
        ).toBeNull();

        // そのまま保存すると、その日で送る
        await user.click(screen.getByRole('button', { name: '保存' }));

        expect(router.patch).toHaveBeenCalledWith(
            '/admin/students/10',
            expect.objectContaining({ withdrawn_on: '2026-12-31' }),
            expect.anything(),
        );
    });

    it('「保護者」の見出しの右に「必須」を付ける', () => {
        renderEdit();

        const heading = screen.getByRole('heading', { name: /^保護者/ });

        expect(heading.textContent).toBe('保護者必須');
        expect(within(heading).getByText('必須').className).toContain(
            'bg-brand-accent-tint',
        );
    });

    it('退会した生徒は、上にお知らせと［再入会する］を出し、授業・休会・退会のまとまりは出さない', async () => {
        const user = userEvent.setup();
        renderEdit(student({ withdrawn_on: '2026-09-30', withdrawn: true }));

        expect(screen.getByText('2026年9月30日で退会しました。')).toBeTruthy();
        expect(screen.queryByRole('heading', { name: '授業' })).toBeNull();
        expect(screen.queryByRole('heading', { name: '休会' })).toBeNull();
        expect(screen.queryByRole('heading', { name: '退会' })).toBeNull();
        expect(
            screen.getByRole('link', { name: '戻る' }).getAttribute('href'),
        ).toBe('/admin/students?status=withdrawn');

        await user.click(screen.getByRole('button', { name: '再入会する' }));

        const dialog = screen.getByRole('dialog', { name: '再入会しますか？' });

        expect(dialog.textContent).toContain(
            '佐藤 はるとさん（2026年9月30日で退会）',
        );

        // 退会した生徒は数に入っていないので、満員の回は今の回でも選べない
        await user.click(within(dialog).getByRole('radio', { name: /土曜/ }));
        await user.click(
            within(dialog).getByRole('button', { name: '再入会する' }),
        );

        expect(router.patch).toHaveBeenCalledWith(
            '/admin/students/10/rejoin',
            { grade: '小2', school_class_id: 1, section_id: 11 },
            expect.anything(),
        );
    });

    it('退会した生徒を保存するときは、授業・休会・退会日を送らない', async () => {
        const user = userEvent.setup();
        renderEdit(student({ withdrawn_on: '2026-09-30', withdrawn: true }));

        await user.click(screen.getByRole('button', { name: '保存' }));

        const data = vi.mocked(router.patch).mock.calls[0][1] as Record<
            string,
            unknown
        >;

        expect(data).not.toHaveProperty('section_id');
        expect(data).not.toHaveProperty('leave_from');
        expect(data).not.toHaveProperty('withdrawn_on');
        expect(data).toHaveProperty('name', '佐藤 はると');
    });
});

describe('生徒の登録画面', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation(() => {});
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('退会・削除を出さず、授業クラスを選ぶまでは曜日・時間を出さない', () => {
        render(
            <StudentsCreate
                {...options}
                guardianId={null}
                fromGuardianId={null}
            />,
        );

        expect(screen.queryByRole('heading', { name: '退会' })).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'この生徒を削除' }),
        ).toBeNull();
        expect(screen.getByText('授業クラスを選ぶと表示されます')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: '保護者を選ぶ' }),
        ).toBeTruthy();
        // 登録画面だけ、保護者のボタンの下に保護者が未登録のときの案内を出す
        expect(screen.getByText(guardianMissingHint)).toBeTruthy();
        // 「保護者一覧」（かぎかっこを含む）は途中で折り返さない
        expect(
            screen
                .getByText('「保護者一覧」')
                .classList.contains('whitespace-nowrap'),
        ).toBe(true);
    });

    it('保護者の編集画面から来たときは、その保護者を選んだ状態で始め、退会日を送らずに from=guardian で保存する', async () => {
        const user = userEvent.setup();
        render(
            <StudentsCreate {...options} guardianId={2} fromGuardianId={2} />,
        );

        expect(screen.getByText('鈴木 大輔')).toBeTruthy();
        expect(
            screen.getByRole('link', { name: '戻る' }).getAttribute('href'),
        ).toBe('/admin/guardians/2/edit');

        await user.click(screen.getByRole('button', { name: '保存' }));

        const [url, data] = vi.mocked(router.post).mock.calls[0];

        expect(url).toBe('/admin/students?from=guardian&guardian=2');
        expect(data).toHaveProperty('guardian_id', 2);
        expect(data).not.toHaveProperty('withdrawn_on');
    });
});
