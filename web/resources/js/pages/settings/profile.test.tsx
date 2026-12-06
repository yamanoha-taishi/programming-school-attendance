import { router as coreRouter } from '@inertiajs/core';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import StaffLayout from '@/layouts/staff-layout';
import Profile from '@/pages/settings/profile';

const mocks = vi.hoisted(() => ({
    post: vi.fn(),
    visit: vi.fn(),
}));

// Head・usePage は Inertia のアプリの中でしか動かないため、テストでは置き換える。送信（router）は、呼ばれたかだけを確かめる
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return {
        ...original,
        Head: () => null,
        usePage: () => ({
            url: '/settings/profile',
            props: { auth: { role: 'full_access' } },
        }),
        router: {
            ...original.router,
            post: mocks.post,
            visit: mocks.visit,
        },
    };
});

type ProfileProps = Parameters<typeof Profile>[0]['profile'];

function profile(overrides: Partial<ProfileProps> = {}): ProfileProps {
    return {
        name: '加藤 隆',
        name_kana: 'カトウ タカシ',
        email: null,
        member_code: '5002',
        role: 'attendance_only',
        ...overrides,
    };
}

// 下のタブバーも確かめるため、スタッフのレイアウトの中に置く
function renderProfile(overrides: Partial<ProfileProps> = {}) {
    return render(
        <StaffLayout>
            <Profile profile={profile(overrides)} passwordRules="" />
        </StaffLayout>,
    );
}

describe('プロフィール設定画面（運営）', () => {
    beforeEach(() => {
        mocks.post.mockClear();
        mocks.visit.mockClear();
        // タブバーのリンク・未保存の確認（guardian-form.tsx）は本物の router を使うので受け止める
        vi.spyOn(coreRouter, 'visit').mockImplementation(mocks.visit);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        cleanup();
    });

    it('見出しと、確認の箱に名前・カナ・会員番号・権限を出す', () => {
        renderProfile();

        expect(
            screen.getByRole('heading', { level: 1, name: 'プロフィール設定' }),
        ).toBeTruthy();
        expect(screen.queryByRole('link', { name: /戻る/ })).toBeNull();

        const info = screen.getByRole('region', { name: 'あなたの情報' });

        expect(info.textContent).toContain('加藤 隆');
        expect(info.textContent).toContain('カトウ タカシ');
        expect(info.textContent).toContain('会員番号 5002');
        expect(info.textContent).toContain('出席記録のみ');
        expect(info.textContent).not.toContain('あなた');
    });

    it('上から基本情報・パスワードを変更・ログアウトの順に並べる', () => {
        renderProfile();

        const headings = screen
            .getAllByRole('heading', { level: 2 })
            .map((heading) => heading.textContent);

        expect(headings).toEqual(['基本情報', 'パスワードを変更']);

        const save = screen.getByRole('button', { name: '保存する' });
        const change = screen.getByRole('button', { name: '変更する' });
        const logout = screen.getByRole('button', { name: 'ログアウトする' });

        expect(
            save.compareDocumentPosition(change) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(
            change.compareDocumentPosition(logout) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it('基本情報は名前・名前カナに「必須」、メールアドレスに「（任意）」を付け、案内を出す', () => {
        renderProfile({ email: 'kato@example.com' });

        expect(
            (screen.getByLabelText(/^名前必須/) as HTMLInputElement).value,
        ).toBe('加藤 隆');
        expect(
            (screen.getByLabelText(/^名前カナ必須/) as HTMLInputElement).value,
        ).toBe('カトウ タカシ');
        expect(
            (
                screen.getByLabelText(
                    'メールアドレス（任意）',
                ) as HTMLInputElement
            ).value,
        ).toBe('kato@example.com');
        expect(
            screen.getByText(
                '登録すると、パスワードを忘れたときに、自分でメールから再設定できます。登録しない場合は、教室の責任者に再発行を頼んでください。',
            ),
        ).toBeTruthy();
    });

    it('パスワードの欄には「必須」を付けず、新しいパスワードの下に決まりを出す', () => {
        renderProfile();

        expect(screen.getByLabelText('今のパスワード')).toBeTruthy();
        expect(screen.getByLabelText('新しいパスワード')).toBeTruthy();
        expect(
            screen.getByLabelText('新しいパスワード（確認用）'),
        ).toBeTruthy();
        expect(
            screen.getByText('8文字以上で、英字と数字を含めてください'),
        ).toBeTruthy();
    });

    it('確認してからログアウトする。変更が無ければ説明は出さない', async () => {
        const user = userEvent.setup();
        renderProfile();

        await user.click(
            screen.getByRole('button', { name: 'ログアウトする' }),
        );

        const dialog = screen.getByRole('dialog', {
            name: 'ログアウトしますか？',
        });

        expect(dialog.textContent).not.toContain(
            '保存していない変更は消えます。',
        );

        // ダイアログの中の［ログアウトする］
        const buttons = screen.getAllByRole('button', {
            name: 'ログアウトする',
        });
        await user.click(buttons[buttons.length - 1]);

        expect(mocks.post).toHaveBeenCalledWith(
            '/logout',
            {},
            expect.anything(),
        );
    });

    it('基本情報を変えて保存していないときは、ログアウトのダイアログに消えることを出す', async () => {
        const user = userEvent.setup();
        renderProfile();

        await user.type(screen.getByLabelText(/^名前必須/), '太');
        await user.click(
            screen.getByRole('button', { name: 'ログアウトする' }),
        );

        expect(
            screen.getByRole('dialog', { name: 'ログアウトしますか？' })
                .textContent,
        ).toContain('保存していない変更は消えます。');
        expect(screen.queryByText('保存せずに移りますか？')).toBeNull();
    });

    it('基本情報を変えて保存していないときに、タブバーで移ろうとしたら確認を出す', async () => {
        const user = userEvent.setup();
        renderProfile();

        await user.type(screen.getByLabelText(/^名前必須/), '太');
        await user.click(screen.getByRole('link', { name: '出席記録' }));

        expect(mocks.visit).not.toHaveBeenCalled();
        expect(
            screen.getByRole('dialog', { name: '保存せずに移りますか？' })
                .textContent,
        ).toContain('入力した内容は消えます。');

        await user.click(screen.getByRole('button', { name: '編集を続ける' }));

        expect(mocks.visit).not.toHaveBeenCalled();

        await user.click(screen.getByRole('link', { name: '出席記録' }));
        await user.click(
            screen.getByRole('button', { name: '保存せずに移る' }),
        );

        expect(mocks.visit).toHaveBeenCalledWith('/admin/attendances');
    });

    it('パスワードの欄だけを入力したときは、タブバーで移っても確認を出さない', async () => {
        const user = userEvent.setup();
        renderProfile();

        await user.type(screen.getByLabelText('今のパスワード'), 'password');
        await user.click(screen.getByRole('link', { name: '出席記録' }));

        expect(screen.queryByText('保存せずに移りますか？')).toBeNull();
        expect(mocks.visit).toHaveBeenCalled();
    });
});
