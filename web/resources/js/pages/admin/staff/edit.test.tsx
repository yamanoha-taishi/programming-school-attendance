import { router as coreRouter } from '@inertiajs/core';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import StaffCreate from '@/pages/admin/staff/create';
import StaffEdit from '@/pages/admin/staff/edit';
import type { StaffDetail } from '@/types';

const mocks = vi.hoisted(() => ({
    post: vi.fn(),
    delete: vi.fn(),
    visit: vi.fn(),
}));

// Head は Inertia のアプリの中でしか動かないため、テストでは置き換える。送信（router）は、呼ばれたかだけを確かめる
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return {
        ...original,
        Head: () => null,
        router: {
            ...original.router,
            post: mocks.post,
            delete: mocks.delete,
            visit: mocks.visit,
            on: () => () => {},
        },
    };
});

function staff(overrides: Partial<StaffDetail> = {}): StaffDetail {
    return {
        id: 2,
        member_code: '5002',
        name: '加藤 隆',
        name_kana: 'カトウ タカシ',
        email: null,
        role: 'attendance_only',
        note: null,
        is_self: false,
        ...overrides,
    };
}

describe('スタッフの編集画面', () => {
    beforeEach(() => {
        mocks.post.mockClear();
        mocks.delete.mockClear();
        mocks.visit.mockClear();
        // 未保存の確認（guardian-form.tsx）がほかのテストで先に読み込まれていると、本物の router を使うので受け止める
        vi.spyOn(coreRouter, 'visit').mockImplementation(mocks.visit);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        cleanup();
    });

    it('確認の箱に名前・カナ・会員番号を出し、権限は出さない', () => {
        render(<StaffEdit staff={staff()} />);

        const info = screen.getByRole('region', { name: 'スタッフの情報' });

        expect(info.textContent).toContain('加藤 隆');
        expect(info.textContent).toContain('カトウ タカシ');
        expect(info.textContent).toContain('会員番号 5002');
        expect(info.textContent).not.toContain('出席記録のみ');
        expect(info.textContent).not.toContain('あなた');
        expect(screen.getByRole('heading', { name: '基本情報' })).toBeTruthy();
    });

    it('名前・名前カナ・権限に「必須」、メールアドレス・特記事項に「（任意）」を付ける', () => {
        render(<StaffEdit staff={staff()} />);

        expect(screen.getByLabelText(/^名前必須/)).toBeTruthy();
        expect(screen.getByLabelText(/^名前カナ必須/)).toBeTruthy();
        expect(screen.getByLabelText('メールアドレス（任意）')).toBeTruthy();
        expect(screen.getByLabelText('特記事項（任意）')).toBeTruthy();
        expect(
            screen.getByText(
                '登録しない場合は、本人が初めてログインしたあとに自分で登録できます。',
            ),
        ).toBeTruthy();
    });

    it('権限はラジオの行で選び、それぞれに説明を出す', async () => {
        const user = userEvent.setup();
        render(<StaffEdit staff={staff()} />);

        const group = screen.getByRole('radiogroup', { name: /権限/ });
        const full = within(group).getByRole('radio', {
            name: /出席記録＋管理/,
        }) as HTMLInputElement;
        const only = within(group).getByRole('radio', {
            name: /出席記録のみ/,
        }) as HTMLInputElement;

        expect(only.checked).toBe(true);
        expect(group.textContent).toContain(
            '出席の記録だけできます。管理タブは出ません。',
        );

        await user.click(full);

        expect(full.checked).toBe(true);
        expect(only.checked).toBe(false);
    });

    it('ほかのスタッフは、確認してからパスワードを再発行する', async () => {
        const user = userEvent.setup();
        render(<StaffEdit staff={staff()} />);

        await user.click(
            screen.getByRole('button', { name: 'パスワードを再発行' }),
        );

        expect(screen.getByText('加藤 隆さん・会員番号 5002')).toBeTruthy();

        await user.click(screen.getByRole('button', { name: '再発行する' }));

        expect(mocks.post).toHaveBeenCalledWith(
            '/admin/staff/2/reissue-password',
            {},
            expect.objectContaining({ preserveState: true }),
        );
    });

    it('ほかのスタッフは、確認してから削除する', async () => {
        const user = userEvent.setup();
        render(<StaffEdit staff={staff()} />);

        await user.click(
            screen.getByRole('button', { name: 'このスタッフを削除する' }),
        );

        expect(
            screen.getByRole('heading', {
                name: 'このスタッフを削除しますか？',
            }),
        ).toBeTruthy();
        expect(
            screen.getByText(
                '削除すると元に戻せません。このスタッフはログインできなくなります。これまでの出席記録には、記録した人として名前が残ります。',
            ),
        ).toBeTruthy();

        await user.click(screen.getByRole('button', { name: '削除する' }));

        expect(mocks.delete).toHaveBeenCalledWith(
            '/admin/staff/2',
            expect.anything(),
        );
    });

    describe('自分の編集画面', () => {
        it('「あなた」を付け、再発行・権限の変更・削除の代わりに案内を出す', () => {
            render(
                <StaffEdit
                    staff={staff({ role: 'full_access', is_self: true })}
                />,
            );

            const info = screen.getByRole('region', { name: 'スタッフの情報' });
            expect(info.textContent).toContain('あなた');

            expect(
                screen.queryByRole('button', { name: 'パスワードを再発行' }),
            ).toBeNull();
            expect(
                screen
                    .getByRole('link', { name: 'プロフィール設定' })
                    .getAttribute('href'),
            ).toBe('/settings/profile');

            // 権限は表示だけ
            expect(screen.queryByRole('radiogroup')).toBeNull();
            expect(screen.getByText('出席記録＋管理')).toBeTruthy();
            expect(
                screen.getByText('自分の権限は変えられません。'),
            ).toBeTruthy();

            expect(
                screen.queryByRole('button', {
                    name: 'このスタッフを削除する',
                }),
            ).toBeNull();
            expect(screen.getByText('自分は削除できません。')).toBeTruthy();
        });

        it('未保存の変更があるときにプロフィール設定へ進むと、確認を出す', async () => {
            const user = userEvent.setup();
            render(<StaffEdit staff={staff({ is_self: true })} />);

            await user.type(screen.getByLabelText(/^名前必須/), '一');
            await user.click(
                screen.getByRole('link', { name: 'プロフィール設定' }),
            );

            expect(
                screen.getByRole('heading', { name: '保存せずに戻りますか？' }),
            ).toBeTruthy();

            await user.click(
                screen.getByRole('button', { name: '保存せずに戻る' }),
            );

            expect(mocks.visit).toHaveBeenCalledWith('/settings/profile');
        });
    });
});

describe('スタッフの登録画面', () => {
    afterEach(() => {
        cleanup();
    });

    it('お知らせを出し、権限は「出席記録のみ」を選んだ状態から始める', () => {
        render(<StaffCreate />);

        expect(
            screen.getByText(
                '保存すると、会員番号と初期パスワードが発行されます。',
            ),
        ).toBeTruthy();
        expect(
            (
                screen.getByRole('radio', {
                    name: /出席記録のみ/,
                }) as HTMLInputElement
            ).checked,
        ).toBe(true);
        // 確認の箱・パスワード・削除は出さない
        expect(
            screen.queryByRole('region', { name: 'スタッフの情報' }),
        ).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'パスワードを再発行' }),
        ).toBeNull();
        expect(
            screen.queryByRole('button', { name: 'このスタッフを削除する' }),
        ).toBeNull();
    });
});
