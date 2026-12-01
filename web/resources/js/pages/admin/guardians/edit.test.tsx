import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import GuardiansEdit from '@/pages/admin/guardians/edit';
import type { GuardianDetail, IssuedPassword } from '@/types';

const mocks = vi.hoisted(() => ({
    flash: {} as { issuedPassword?: IssuedPassword },
    post: vi.fn(),
    delete: vi.fn(),
    visit: vi.fn(),
}));

// Head・usePage は Inertia のアプリの中でしか動かないため、テストでは置き換える。
// 送信（router）は、呼ばれたかだけを確かめる
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return {
        ...original,
        Head: () => null,
        usePage: () => ({ flash: mocks.flash, props: {} }),
        router: {
            ...original.router,
            post: mocks.post,
            delete: mocks.delete,
            visit: mocks.visit,
            on: () => () => {},
        },
    };
});

function guardian(overrides: Partial<GuardianDetail> = {}): GuardianDetail {
    return {
        id: 1,
        member_code: '0001',
        name: '佐藤 陽子',
        name_kana: 'サトウ ヨウコ',
        email: null,
        students: [
            {
                id: 10,
                name: '佐藤 はると',
                school_class: '基礎クラス1組',
                grade: '小4',
            },
        ],
        ...overrides,
    };
}

describe('保護者の編集画面', () => {
    beforeEach(() => {
        mocks.flash = {};
        mocks.post.mockClear();
        mocks.delete.mockClear();
        mocks.visit.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it('確認の箱に、名前・カナ・会員番号と、生徒（クラス・学年）を出す', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        const info = screen.getByRole('region', { name: '保護者の情報' });

        expect(info.textContent).toContain('佐藤 陽子');
        expect(info.textContent).toContain('サトウ ヨウコ');
        expect(info.textContent).toContain('会員番号 0001');
        expect(info.textContent).toContain('佐藤 はると');
        expect(info.textContent).toContain('基礎クラス1組・小4');
        // 生徒の編集画面ができるまでは、押せない行にする
        expect(screen.queryByRole('link', { name: /佐藤 はると/ })).toBeNull();
    });

    it('名前に「必須」、カナ・メールアドレスに「（任意）」を付ける', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        expect(screen.getByLabelText(/名前必須/)).toBeTruthy();
        expect(screen.getByLabelText('名前カナ（任意）')).toBeTruthy();
        expect(screen.getByLabelText('メールアドレス（任意）')).toBeTruthy();
    });

    it('生徒がいる保護者は、削除の代わりに先に生徒を削除するよう出す', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        expect(
            screen.queryByRole('button', { name: 'この保護者を削除する' }),
        ).toBeNull();
        expect(
            screen.getByText(
                '生徒がいる保護者は削除できません。先に生徒を削除してください。',
            ),
        ).toBeTruthy();
    });

    it('生徒がいない保護者は、確認してから削除する', async () => {
        const user = userEvent.setup();
        render(<GuardiansEdit guardian={guardian({ students: [] })} />);

        await user.click(
            screen.getByRole('button', { name: 'この保護者を削除する' }),
        );

        expect(
            screen.getByRole('heading', { name: 'この保護者を削除しますか？' }),
        ).toBeTruthy();
        expect(mocks.delete).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: '削除する' }));

        expect(mocks.delete).toHaveBeenCalledWith(
            '/admin/guardians/1',
            expect.anything(),
        );
    });

    it('パスワードの再発行は、誰のものかを見せて確認してから送る', async () => {
        const user = userEvent.setup();
        render(<GuardiansEdit guardian={guardian()} />);

        await user.click(
            screen.getByRole('button', { name: 'パスワードを再発行' }),
        );

        expect(
            screen.getByText(
                '佐藤 陽子さん（佐藤 はるとさんの保護者）・会員番号 0001',
            ),
        ).toBeTruthy();

        await user.click(screen.getByRole('button', { name: '再発行する' }));

        expect(mocks.post).toHaveBeenCalledWith(
            '/admin/guardians/1/reissue-password',
            {},
            // 入力中の基本情報を消さないよう、画面の状態を残して送る
            expect.objectContaining({ preserveState: true }),
        );
    });

    it('発行した初期パスワードを一度だけ見せ、コピーするとボタンの文字が変わる', async () => {
        const user = userEvent.setup();
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
            value: { writeText },
            configurable: true,
        });
        mocks.flash = {
            issuedPassword: { kind: 'created', password: 'Ab3dEf7hJk' },
        };

        render(<GuardiansEdit guardian={guardian()} />);

        expect(
            screen.getByRole('heading', { name: '保護者を登録しました' }),
        ).toBeTruthy();
        expect(screen.getByTestId('issued-password').textContent).toBe(
            'Ab3dEf7hJk',
        );
        // 押し間違えで閉じないよう、右上の×は出さない
        expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();

        await user.click(screen.getByRole('button', { name: 'コピー' }));

        expect(writeText).toHaveBeenCalledWith('Ab3dEf7hJk');

        // 閉じるまで「✓ コピーしました」のまま。押せるままで、押せばもう一度コピーできる
        const copied = screen.getByRole('button', { name: '✓ コピーしました' });
        expect((copied as HTMLButtonElement).disabled).toBe(false);

        await user.click(copied);

        expect(writeText).toHaveBeenCalledTimes(2);
        expect(
            screen.getByRole('button', { name: '✓ コピーしました' }),
        ).toBeTruthy();

        await user.click(screen.getByRole('button', { name: '閉じる' }));

        expect(screen.queryByTestId('issued-password')).toBeNull();
    });

    it('未保存の変更があるときに「戻る」を押すと、確認してから戻る', async () => {
        const user = userEvent.setup();
        render(<GuardiansEdit guardian={guardian()} />);

        await user.type(screen.getByLabelText('名前カナ（任意）'), 'ー');
        await user.click(screen.getByRole('link', { name: '戻る' }));

        expect(
            screen.getByRole('heading', { name: '保存せずに戻りますか？' }),
        ).toBeTruthy();

        await user.click(screen.getByRole('button', { name: '編集を続ける' }));
        expect(mocks.visit).not.toHaveBeenCalled();

        await user.click(screen.getByRole('link', { name: 'キャンセル' }));
        await user.click(
            screen.getByRole('button', { name: '保存せずに戻る' }),
        );

        expect(mocks.visit).toHaveBeenCalledWith('/admin/guardians');
    });
});
