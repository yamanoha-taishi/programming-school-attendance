import {
    cleanup,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import GuardiansIndex from '@/pages/admin/guardians/index';
import type { GuardianListItem } from '@/types';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));

// Head は Inertia のアプリの中でしか動かないため、テストでは何も出さないものに置き換える。
// 検索で読み直す router.get は、呼ばれたかだけを確かめる
vi.mock('@inertiajs/react', async (importOriginal) => {
    const original = await importOriginal<typeof InertiaReact>();

    return {
        ...original,
        Head: () => null,
        router: { ...original.router, get: mocks.get },
    };
});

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
    afterEach(() => {
        cleanup();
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
