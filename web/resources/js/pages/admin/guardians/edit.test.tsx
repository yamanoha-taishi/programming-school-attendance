import { router as coreRouter } from '@inertiajs/core';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as InertiaReact from '@inertiajs/react';
import GuardiansEdit from '@/pages/admin/guardians/edit';
import type { GuardianDetail, IssuedPassword } from '@/types';

const mocks = vi.hoisted(() => ({
    post: vi.fn(),
    delete: vi.fn(),
    visit: vi.fn(),
    // router.on('flash', …) で登録された受け取り方。テストから知らせを送るために取っておく
    flashListeners: [] as ((event: {
        detail: { flash: { issuedPassword?: IssuedPassword } };
    }) => void)[],
}));

// Head は Inertia のアプリの中でしか動かないため、テストでは置き換える。
// 送信（router）は、呼ばれたかだけを確かめる。編集画面は初期パスワードを、
// 開いたときのフラッシュではなく、フラッシュの知らせ（router.on）だけで受け取る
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
            on: (
                name: string,
                listener: (typeof mocks.flashListeners)[number],
            ) => {
                if (name !== 'flash') {
                    return () => {};
                }

                mocks.flashListeners.push(listener);

                return () => {
                    mocks.flashListeners = mocks.flashListeners.filter(
                        (registered) => registered !== listener,
                    );
                };
            },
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
                withdrawn_on: null,
                withdrawn: false,
            },
        ],
        ...overrides,
    };
}

describe('保護者の編集画面', () => {
    beforeEach(() => {
        mocks.flashListeners = [];
        mocks.post.mockClear();
        mocks.delete.mockClear();
        mocks.visit.mockClear();
        // テストは1つの作業用スレッドで続けて動かす（vitest.config.ts の isolate: false）。
        // 未保存の確認（guardian-form.tsx）がほかのテストのファイルで先に読み込まれていると、
        // ここで置き換えた router ではなく、Inertia の本物の router を使うので、そちらの visit も受け止める
        vi.spyOn(coreRouter, 'visit').mockImplementation(mocks.visit);
    });

    afterEach(() => {
        vi.restoreAllMocks();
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
        // 生徒の行は、生徒の編集画面へ進む（戻ったときにこの画面へ戻れるよう from=guardian を付ける）
        expect(
            screen
                .getByRole('link', { name: /佐藤 はると/ })
                .getAttribute('href'),
        ).toBe('/admin/students/10/edit?from=guardian&guardian=1');
    });

    it('退会した生徒には「退会」のバッジを付け、「＋ 生徒を追加」でこの保護者を選んだ登録画面へ進む', () => {
        render(
            <GuardiansEdit
                guardian={guardian({
                    students: [
                        {
                            id: 11,
                            name: '佐藤 あかり',
                            school_class: '応用クラス1組',
                            grade: '小5',
                            withdrawn_on: '2026-09-30',
                            withdrawn: true,
                        },
                    ],
                })}
            />,
        );

        const row = screen.getByRole('link', { name: /佐藤 あかり/ });

        expect(row.textContent).toContain('退会');
        expect(
            screen
                .getByRole('link', { name: '生徒を追加' })
                .getAttribute('href'),
        ).toBe('/admin/students/create?guardian=1&from=guardian');
    });

    it('名前に「必須」、カナ・メールアドレスに「（任意）」を付ける', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        expect(screen.getByLabelText(/名前必須/)).toBeTruthy();
        expect(screen.getByLabelText('名前カナ（任意）')).toBeTruthy();
        expect(screen.getByLabelText('メールアドレス（任意）')).toBeTruthy();
        // 見出しは、保護者・生徒・スタッフで「基本情報」にそろえる
        expect(screen.getByRole('heading', { name: '基本情報' })).toBeTruthy();
    });

    it('生徒（退会した生徒を含む）がいる保護者は、削除の代わりに削除できないことを出す', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        expect(
            screen.queryByRole('button', { name: 'この保護者を削除する' }),
        ).toBeNull();
        expect(
            screen.getByText(
                '生徒（退会した生徒を含む）がいる保護者は削除できません。',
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

    describe('初期パスワードのダイアログ', () => {
        let writeText: ReturnType<typeof vi.fn>;

        beforeEach(() => {
            writeText = vi.fn().mockResolvedValue(undefined);
            Object.defineProperty(navigator, 'clipboard', {
                value: { writeText },
                configurable: true,
            });
        });

        // 編集画面を開き、再発行した初期パスワードの知らせを届ける（再発行は画面を開き直さないため）
        function renderWithReissuedPassword() {
            render(<GuardiansEdit guardian={guardian()} />);

            act(() => {
                for (const listener of mocks.flashListeners) {
                    listener({
                        detail: {
                            flash: {
                                issuedPassword: {
                                    kind: 'reissued',
                                    password: 'Ab3dEf7hJk',
                                    member_code: '0001',
                                    name: '佐藤 陽子',
                                },
                            },
                        },
                    });
                }
            });
        }

        afterEach(() => {
            vi.useRealTimers();
        });

        // コピーのボタンを押す（クリップボードへの書き込みが終わるまで待つ）
        async function clickCopy(name: string) {
            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name }));
            });
        }

        it('発行した初期パスワードを一度だけ見せ、コピーすると文字を変えて読み上げソフトにも知らせる', async () => {
            renderWithReissuedPassword();

            expect(
                screen.getByRole('heading', {
                    name: 'パスワードを再発行しました',
                }),
            ).toBeTruthy();
            expect(screen.getByTestId('issued-password').textContent).toBe(
                'Ab3dEf7hJk',
            );
            // 押し間違えで閉じないよう、右上の×は出さない
            expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
            // 読み上げソフト向けの知らせの場所は、押す前は空
            expect(screen.getByRole('status').textContent).toBe('');

            // userEvent はクリップボードを自分のものに置き換えるので、ここでは fireEvent で押す
            await clickCopy('コピー');

            expect(writeText).toHaveBeenCalledWith('Ab3dEf7hJk');
            expect(
                screen.getByRole('button', { name: '✓ コピーしました' }),
            ).toBeTruthy();
            expect(screen.getByRole('status').getAttribute('aria-live')).toBe(
                'polite',
            );
            expect(screen.getByRole('status').textContent).toBe(
                'コピーしました',
            );

            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
            });

            expect(screen.queryByTestId('issued-password')).toBeNull();
        });

        it('「✓ コピーしました」は3秒で「コピー」に戻る', async () => {
            vi.useFakeTimers();
            renderWithReissuedPassword();

            await clickCopy('コピー');
            expect(
                screen.getByRole('button', { name: '✓ コピーしました' }),
            ).toBeTruthy();

            await act(() => vi.advanceTimersByTimeAsync(2999));
            expect(
                screen.getByRole('button', { name: '✓ コピーしました' }),
            ).toBeTruthy();

            await act(() => vi.advanceTimersByTimeAsync(1));
            expect(screen.getByRole('button', { name: 'コピー' })).toBeTruthy();
            expect(screen.getByRole('status').textContent).toBe('');
        });

        it('3秒の間にもう一度押すと、コピーし直して3秒を数え直す', async () => {
            vi.useFakeTimers();
            renderWithReissuedPassword();

            await clickCopy('コピー');
            await act(() => vi.advanceTimersByTimeAsync(2000));

            // まだ「✓ コピーしました」の間に、もう一度押す（ボタンは押せるまま）
            await clickCopy('✓ コピーしました');
            expect(writeText).toHaveBeenCalledTimes(2);

            // 最初に押してから3秒たっても、数え直したのでまだ戻らない
            await act(() => vi.advanceTimersByTimeAsync(2000));
            expect(
                screen.getByRole('button', { name: '✓ コピーしました' }),
            ).toBeTruthy();

            // 2回目に押してから3秒で戻る
            await act(() => vi.advanceTimersByTimeAsync(1000));
            expect(screen.getByRole('button', { name: 'コピー' })).toBeTruthy();
        });

        it('閉じたら、タイマーを止める', async () => {
            vi.useFakeTimers();
            renderWithReissuedPassword();

            await clickCopy('コピー');
            expect(vi.getTimerCount()).toBeGreaterThan(0);
            const before = vi.getTimerCount();

            await act(async () => {
                fireEvent.click(screen.getByRole('button', { name: '閉じる' }));
            });

            expect(screen.queryByTestId('issued-password')).toBeNull();
            // コピーの3秒のタイマーが残っていない
            expect(vi.getTimerCount()).toBeLessThan(before);
        });
    });

    it('再発行のあと、画面を開き直さずに届いた知らせで初期パスワードのダイアログを出し、入力中の内容は残す', async () => {
        const user = userEvent.setup();
        render(<GuardiansEdit guardian={guardian()} />);

        // 基本情報を書き換えて、保存しないまま再発行した（画面の状態は残して送る）
        await user.type(screen.getByLabelText('名前カナ（任意）'), 'ー');
        expect(screen.queryByTestId('issued-password')).toBeNull();

        act(() => {
            for (const listener of mocks.flashListeners) {
                listener({
                    detail: {
                        flash: {
                            issuedPassword: {
                                kind: 'reissued',
                                password: 'Xy4zAb7cDe',
                                member_code: '0001',
                                name: '佐藤 陽子',
                            },
                        },
                    },
                });
            }
        });

        expect(
            screen.getByRole('heading', { name: 'パスワードを再発行しました' }),
        ).toBeTruthy();
        expect(screen.getByTestId('issued-password').textContent).toBe(
            'Xy4zAb7cDe',
        );
        expect(
            (screen.getByLabelText('名前カナ（任意）') as HTMLInputElement)
                .value,
        ).toBe('サトウ ヨウコー');
    });

    it('知らせに初期パスワードが無いとき（トーストだけなど）は、ダイアログを出さない', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        act(() => {
            for (const listener of mocks.flashListeners) {
                listener({ detail: { flash: {} } });
            }
        });

        expect(screen.queryByTestId('issued-password')).toBeNull();
    });

    it('登録の初期パスワードが届いても、編集画面では「再発行しました」のダイアログを出さない', () => {
        render(<GuardiansEdit guardian={guardian()} />);

        act(() => {
            for (const listener of mocks.flashListeners) {
                listener({
                    detail: {
                        flash: {
                            issuedPassword: {
                                kind: 'created',
                                password: 'Ab3dEf7hJk',
                                member_code: '0001',
                                name: '佐藤 陽子',
                            },
                        },
                    },
                });
            }
        });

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
