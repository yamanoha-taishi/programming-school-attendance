import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import StudentsIndex from '@/pages/admin/students/index';
import type { StudentListItem } from '@/types';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
}));

// Head は Inertia のアプリの中でしか動かないため、テストでは置き換える。
// 検索で読み直す router.get は、呼ばれたかだけを確かめる
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return {
        ...original,
        Head: () => null,
        router: {
            ...original.router,
            get: mocks.get,
            on: () => () => {},
        },
    };
});

const TODAY = '2026-12-02';

function student(overrides: Partial<StudentListItem> = {}): StudentListItem {
    return {
        id: 1,
        name: '佐藤 はると',
        name_kana: 'サトウ ハルト',
        grade: '小2',
        school_class: '基礎クラス1組',
        weekday: '火',
        leave_from: null,
        leave_until: null,
        withdrawn_on: null,
        ...overrides,
    };
}

function renderIndex(props: Partial<Parameters<typeof StudentsIndex>[0]> = {}) {
    return render(
        <StudentsIndex
            students={[student()]}
            status="enrolled"
            total={1}
            withdrawnTotal={0}
            search=""
            today={TODAY}
            {...props}
        />,
    );
}

describe('生徒一覧画面', () => {
    beforeEach(() => {
        mocks.get.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it('行に名前・カナ・曜日と、学年・授業クラスを出し、編集画面へ進む', () => {
        renderIndex();

        const row = screen.getByRole('link', { name: /佐藤 はると/ });

        expect(row.getAttribute('href')).toBe('/admin/students/1/edit');
        expect(row.textContent).toContain('サトウ ハルト');
        expect(row.textContent).toContain('火曜');
        expect(row.textContent).toContain('小2・基礎クラス1組');
        expect(screen.getByText('全1件')).toBeTruthy();
    });

    it('休会中・これから休会・退会予定を、2行目の後ろに出す', () => {
        renderIndex({
            students: [
                student({
                    id: 1,
                    leave_from: '2026-11-01',
                    leave_until: '2027-03-31',
                }),
                student({
                    id: 2,
                    name: '鈴木 ゆい',
                    leave_from: '2027-01-01',
                    withdrawn_on: '2027-03-31',
                }),
            ],
            total: 2,
        });

        const first = screen.getByRole('link', { name: /佐藤 はると/ });
        const second = screen.getByRole('link', { name: /鈴木 ゆい/ });

        expect(first.textContent).toContain('休会中');
        expect(first.textContent).toContain('3月まで');
        expect(second.textContent).toContain('1月から休会');
        expect(second.textContent).toContain('3月末で退会');
    });

    it('退会者がいれば、件数の行の右に「退会者 4件」を出し、退会した生徒の画面へ進む', () => {
        renderIndex({ withdrawnTotal: 4 });

        expect(
            screen
                .getByRole('link', { name: /退会者 4件/ })
                .getAttribute('href'),
        ).toBe('/admin/students?status=withdrawn');
    });

    it('退会者がいなければ、「退会者」を出さない', () => {
        renderIndex();

        expect(screen.queryByRole('link', { name: /退会者/ })).toBeNull();
    });

    it('退会した生徒の画面は、見出しが「退会した生徒」で、新規登録を出さず、戻ると生徒一覧へ', () => {
        renderIndex({
            status: 'withdrawn',
            withdrawnTotal: 1,
            students: [student({ withdrawn_on: '2026-09-30' })],
        });

        expect(
            screen.getByRole('heading', { name: '退会した生徒' }),
        ).toBeTruthy();
        expect(screen.queryByRole('link', { name: /新規登録/ })).toBeNull();
        expect(
            screen.getByRole('link', { name: '戻る' }).getAttribute('href'),
        ).toBe('/admin/students');
        const row = screen.getByRole('link', { name: /佐藤 はると/ });

        expect(row.textContent).toContain('退会');
        expect(row.textContent).toContain('2026年9月末');
    });

    it('検索して0件のときは、退会者から探せることも出す', () => {
        renderIndex({ students: [], total: 3, search: '山田' });

        expect(screen.getByText('該当 0件／全3件')).toBeTruthy();
        expect(
            screen.getByText('「山田」に一致する生徒はいません'),
        ).toBeTruthy();
        expect(
            screen.getByText(/退会した生徒は「退会者」から探せます。/),
        ).toBeTruthy();
    });

    it('退会した生徒の画面で検索して0件のときは「退会者はいません」', () => {
        renderIndex({
            status: 'withdrawn',
            students: [],
            total: 2,
            search: '山口',
        });

        expect(
            screen.getByText('「山口」に一致する退会者はいません'),
        ).toBeTruthy();
    });

    it('生徒が0人のときは、件数を出さず「生徒はまだ登録されていません」', () => {
        renderIndex({ students: [], total: 0 });

        expect(screen.getByText('生徒はまだ登録されていません')).toBeTruthy();
        expect(screen.queryByText(/全0件/)).toBeNull();
    });

    it('在籍中の生徒が0人で退会した生徒だけいるときは「在籍中の生徒はいません」と「退会者」を出す', () => {
        renderIndex({ students: [], total: 0, withdrawnTotal: 2 });

        expect(screen.getByText('在籍中の生徒はいません')).toBeTruthy();
        expect(screen.queryByText('生徒はまだ登録されていません')).toBeNull();
        expect(screen.getByRole('link', { name: /退会者 2件/ })).toBeTruthy();
    });

    it('退会した生徒の画面で検索すると、?status=withdrawn を残したまま読み直す', async () => {
        const user = userEvent.setup();
        renderIndex({ status: 'withdrawn', withdrawnTotal: 1 });

        await user.type(
            screen.getByRole('searchbox', { name: '退会した生徒を検索' }),
            '佐藤',
        );

        await waitFor(() => expect(mocks.get).toHaveBeenCalled());
        expect(mocks.get.mock.calls.at(-1)?.[0]).toBe(
            '/admin/students?status=withdrawn&q=%E4%BD%90%E8%97%A4',
        );
    });
});
