import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import StaffIndex from '@/pages/admin/staff/index';
import type { IssuedPassword, StaffListItem } from '@/types';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    flash: {} as { issuedPassword?: IssuedPassword },
    toastSuccess: vi.fn(),
}));

// Head・usePage は Inertia のアプリの中でしか動かないため、テストでは置き換える
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return {
        ...original,
        Head: () => null,
        usePage: () => ({ flash: mocks.flash, props: {} }),
        router: {
            ...original.router,
            get: mocks.get,
            on: () => () => {},
        },
    };
});

// トーストは、出したかだけを確かめる
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess } }));

const staff: StaffListItem[] = [
    {
        id: 1,
        member_code: '5001',
        name: '山田 太郎',
        name_kana: 'ヤマダ タロウ',
        role: 'full_access',
        is_self: true,
    },
    {
        id: 2,
        member_code: '5002',
        name: '加藤 隆',
        name_kana: 'カトウ タカシ',
        role: 'attendance_only',
        is_self: false,
    },
];

describe('スタッフ一覧画面', () => {
    beforeEach(() => {
        mocks.flash = {};
        mocks.toastSuccess.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it('行に名前・カナ・会員番号と権限のタグを出し、自分の行に「あなた」を付ける', () => {
        render(<StaffIndex staff={staff} total={2} search="" />);

        expect(screen.getByText('全2件')).toBeTruthy();
        expect(screen.getByPlaceholderText('名前・会員番号')).toBeTruthy();

        const rows = within(
            screen.getByRole('list', { name: 'スタッフ' }),
        ).getAllByRole('link');

        expect(rows[0].getAttribute('href')).toBe('/admin/staff/1/edit');
        expect(rows[0].textContent).toContain('山田 太郎');
        expect(rows[0].textContent).toContain('あなた');
        expect(rows[0].textContent).toContain('5001');
        expect(rows[0].textContent).toContain('出席記録＋管理');

        expect(rows[1].textContent).toContain('カトウ タカシ');
        expect(rows[1].textContent).not.toContain('あなた');
        expect(rows[1].textContent).toContain('出席記録のみ');
    });

    it('検索して0件のときは、件数と一致しないことを出す', () => {
        render(<StaffIndex staff={[]} total={2} search="鈴木" />);

        expect(screen.getByText('該当 0件／全2件')).toBeTruthy();
        expect(
            screen.getByText('「鈴木」に一致するスタッフはいません'),
        ).toBeTruthy();
        expect(
            screen.getByText(
                '名前・会員番号で検索できます。名前はひらがなでも探せます。',
            ),
        ).toBeTruthy();
    });

    it('登録の保存後は、一覧の上に初期パスワードのダイアログを出し、閉じたらトーストで知らせる', async () => {
        const user = userEvent.setup();
        mocks.flash = {
            issuedPassword: {
                kind: 'created',
                password: 'Ab3dEf7hJk',
                member_code: '5003',
                name: '佐藤 健',
            },
        };

        render(<StaffIndex staff={staff} total={2} search="" />);

        expect(
            screen.getByRole('heading', { name: 'スタッフを登録しました' }),
        ).toBeTruthy();
        expect(screen.getByText('佐藤 健さん')).toBeTruthy();
        expect(screen.getByTestId('issued-password').textContent).toBe(
            'Ab3dEf7hJk',
        );

        await user.click(screen.getByRole('button', { name: '閉じる' }));

        expect(mocks.toastSuccess).toHaveBeenCalledWith(
            '佐藤 健さんを登録しました',
        );
    });
});
