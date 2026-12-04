import { router } from '@inertiajs/core';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import Login from '@/pages/auth/login';

// Head は Inertia のアプリの中でしか動かないため、テストでは置き換える
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return { ...original, Head: () => null };
});

// ログインを送ると、サーバーが errors を返したことにする（Inertia の Form に onError を呼ばせる）
function respondWith(errors: Record<string, string>) {
    vi.mocked(router.post).mockImplementation((_url, _data, options) => {
        options?.onError?.(errors);
        options?.onFinish?.(
            {} as Parameters<
                NonNullable<NonNullable<typeof options>['onFinish']>
            >[0],
        );
    });
}

describe('ログイン画面', () => {
    beforeEach(() => {
        vi.spyOn(router, 'post').mockImplementation(() => {});
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('会員番号またはパスワードが違うときは、バナーにだけ文を出し、欄は赤くしない。欄を打ち直すとバナーを消す', async () => {
        const user = userEvent.setup();
        respondWith({ login: '会員番号またはパスワードが正しくありません。' });
        render(<Login />);

        const memberCode = screen.getByLabelText('会員番号');
        const password = screen.getByLabelText('パスワード');
        await user.type(memberCode, '0001');
        await user.type(password, 'wrong-password');
        await user.click(screen.getByRole('button', { name: 'ログイン' }));

        expect(screen.getByRole('alert').textContent).toBe(
            '会員番号またはパスワードが正しくありません。',
        );
        expect(memberCode.getAttribute('aria-invalid')).toBeNull();
        expect(password.getAttribute('aria-invalid')).toBeNull();

        // パスワードを打ち直すと、バナーを消す
        await user.type(password, 'x');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('欄に結び付かないエラーだけのときは、カーソルをバナーへ移す', async () => {
        const user = userEvent.setup();
        respondWith({ login: '会員番号またはパスワードが正しくありません。' });
        render(<Login />);

        await user.type(screen.getByLabelText('会員番号'), '0001');
        await user.type(screen.getByLabelText('パスワード'), 'wrong-password');
        await user.click(screen.getByRole('button', { name: 'ログイン' }));

        expect(document.activeElement).toBe(screen.getByRole('alert'));
    });

    it('続けて失敗したときのエラーは、欄を打ち直しても消さない', async () => {
        const user = userEvent.setup();
        respondWith({
            throttle:
                'ログインの試行回数が上限に達しました。60秒後に再度お試しください。',
        });
        render(<Login />);

        await user.type(screen.getByLabelText('会員番号'), '0001');
        await user.type(screen.getByLabelText('パスワード'), 'password');
        await user.click(screen.getByRole('button', { name: 'ログイン' }));
        await user.type(screen.getByLabelText('パスワード'), 'x');

        expect(screen.getByRole('alert').textContent).toBe(
            'ログインの試行回数が上限に達しました。60秒後に再度お試しください。',
        );
    });
});
