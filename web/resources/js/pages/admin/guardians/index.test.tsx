import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import GuardiansIndex from '@/pages/admin/guardians/index';
import type { GuardianListItem, IssuedPassword } from '@/types';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    flash: {} as { issuedPassword?: IssuedPassword },
    toastSuccess: vi.fn(),
}));

// Head・usePage は Inertia のアプリの中でしか動かないため、テストでは置き換える。
// 検索で読み直す router.get は、呼ばれたかだけを確かめる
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

const guardians: GuardianListItem[] = [
    {
        id: 1,
        member_code: '0001',
        name: '佐藤 直子',
        name_kana: 'サトウ ナオコ',
        students: ['佐藤はると', '佐藤あかり'],
    },
    {
        id: 2,
        member_code: '0002',
        name: '鈴木 大輔',
        name_kana: null,
        students: [],
    },
];

describe('保護者一覧画面', () => {
    beforeEach(() => {
        mocks.flash = {};
        mocks.toastSuccess.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it('登録の保存後は、一覧の上に初期パスワードのダイアログを出し、閉じたらトーストで知らせる', async () => {
        const user = userEvent.setup();
        mocks.flash = {
            issuedPassword: {
                kind: 'created',
                password: 'Ab3dEf7hJk',
                member_code: '0023',
                name: '佐藤 陽子',
            },
        };

        render(<GuardiansIndex guardians={guardians} total={2} search="" />);

        expect(
            screen.getByRole('heading', { name: '保護者を登録しました' }),
        ).toBeTruthy();
        expect(screen.getByText('佐藤 陽子さん')).toBeTruthy();
        expect(screen.getByText('0023')).toBeTruthy();
        expect(screen.getByTestId('issued-password').textContent).toBe(
            'Ab3dEf7hJk',
        );
        // 登録の直後に、もう一度再発行が要るのかと迷わせないよう、再発行のボタンは出さない
        expect(
            screen.queryByRole('button', { name: 'パスワードを再発行' }),
        ).toBeNull();
        expect(mocks.toastSuccess).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: '閉じる' }));

        expect(screen.queryByTestId('issued-password')).toBeNull();
        expect(mocks.toastSuccess).toHaveBeenCalledWith(
            '佐藤 陽子さんを登録しました',
        );
    });

    it('初期パスワードを受け取っていないときは、ダイアログを出さない', () => {
        render(<GuardiansIndex guardians={guardians} total={2} search="" />);

        expect(screen.queryByTestId('issued-password')).toBeNull();
    });

    it('再発行の初期パスワードが届いても、一覧では「登録しました」のダイアログを出さない', () => {
        mocks.flash = {
            issuedPassword: {
                kind: 'reissued',
                password: 'Ab3dEf7hJk',
                member_code: '0001',
                name: '佐藤 直子',
            },
        };

        render(<GuardiansIndex guardians={guardians} total={2} search="" />);

        expect(screen.queryByTestId('issued-password')).toBeNull();
        expect(
            screen.queryByRole('heading', { name: '保護者を登録しました' }),
        ).toBeNull();
    });

    it('見出しと「戻る」（管理メニューへ）、「＋ 新規登録」を出す', () => {
        render(<GuardiansIndex guardians={guardians} total={2} search="" />);

        expect(
            screen.getByRole('heading', { name: '保護者一覧' }),
        ).toBeTruthy();
        expect(
            screen.getByRole('link', { name: '戻る' }).getAttribute('href'),
        ).toBe('/admin/menu');
        expect(
            screen.getByRole('link', { name: '新規登録' }).getAttribute('href'),
        ).toBe('/admin/guardians/create');
    });

    it('件数と、編集画面へ進む行を出す', () => {
        render(<GuardiansIndex guardians={guardians} total={2} search="" />);

        expect(screen.getByText('全2件')).toBeTruthy();

        const list = screen.getByRole('list', { name: '保護者' });
        const links = within(list).getAllByRole('link');

        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            '/admin/guardians/1/edit',
            '/admin/guardians/2/edit',
        ]);
        expect(links[0].textContent).toContain('佐藤 直子');
        expect(links[0].textContent).toContain('サトウ ナオコ');
        expect(links[0].textContent).toContain('0001');
        expect(links[0].textContent).toContain('生徒：佐藤はると、佐藤あかり');
        // 生徒がいない保護者
        expect(links[1].textContent).toContain('生徒：未登録');

        // 押せる行の高さは44px以上
        for (const link of links) {
            expect(link.className).toContain('min-h-11');
        }
    });

    it('検索したときは「該当◯件／全◯件」を出す', () => {
        render(
            <GuardiansIndex
                guardians={[guardians[0]]}
                total={2}
                search="佐藤"
            />,
        );

        expect(screen.getByText('該当 1件／全2件')).toBeTruthy();
        expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe(
            '佐藤',
        );
        expect(screen.getByRole('searchbox').getAttribute('placeholder')).toBe(
            '名前・生徒名・会員番号',
        );
    });

    it('検索して0件のときは、一致しないことと、検索できるものを出す', () => {
        render(<GuardiansIndex guardians={[]} total={2} search="山田" />);

        expect(screen.getByText('該当 0件／全2件')).toBeTruthy();
        expect(
            screen.getByText('「山田」に一致する保護者はいません'),
        ).toBeTruthy();
        expect(
            screen.getByText(
                '保護者・生徒の名前や会員番号で検索できます。名前はひらがなでも探せます。',
            ),
        ).toBeTruthy();
        expect(screen.queryByRole('list', { name: '保護者' })).toBeNull();
    });

    it('保護者が0人のときは、件数を出さずに文だけを出す', () => {
        render(<GuardiansIndex guardians={[]} total={0} search="" />);

        expect(screen.getByText('保護者はまだ登録されていません')).toBeTruthy();
        expect(screen.queryByText(/件/)).toBeNull();
    });

    describe('検索欄に打ったとき', () => {
        afterEach(() => {
            mocks.get.mockClear();
        });

        it('入力が止まってから、?q= を付けて一覧を読み直す', async () => {
            const user = userEvent.setup();
            render(
                <GuardiansIndex guardians={guardians} total={2} search="" />,
            );

            await user.type(screen.getByRole('searchbox'), 'さとう');

            // 打ち終わった直後は、まだ読み直さない（入力が止まって 300ms たってから）
            expect(mocks.get).not.toHaveBeenCalled();

            await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(1));
            expect(mocks.get).toHaveBeenCalledWith(
                `/admin/guardians?q=${encodeURIComponent('さとう')}`,
                {},
                expect.objectContaining({
                    preserveState: true,
                    replace: true,
                }),
            );
        });

        it('検索欄を空にすると、?q= を付けずに読み直す', async () => {
            const user = userEvent.setup();
            render(
                <GuardiansIndex
                    guardians={guardians}
                    total={2}
                    search="佐藤"
                />,
            );

            await user.clear(screen.getByRole('searchbox'));

            await waitFor(() =>
                expect(mocks.get).toHaveBeenCalledWith(
                    '/admin/guardians',
                    {},
                    expect.anything(),
                ),
            );
        });
    });
});
