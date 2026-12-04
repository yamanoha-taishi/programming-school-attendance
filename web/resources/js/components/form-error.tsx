import { TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * フォームのエラーの出し方（デザイントークン定義書「フォームのエラー」）。
 * - 欄のすぐ下に文（FieldError）。欄には fieldErrorProps() で aria-invalid と aria-describedby を付ける
 * - フォームの上に「入力内容を確認してください（2件）」の1行だけのバナー（FormErrorSummary）。
 *   欄に結び付かないエラー（fields に無いもの）は、バナーに文をそのまま出す
 * - 保存したあと、上から見て最初のエラーの欄までスクロールし、その欄にカーソルを置く（FormErrorSummary が行う）
 * - エラーのある欄を入力し直したら、フォームの側で clearErrors(欄の名前) を呼んで、枠と文を消す
 */

type Errors = Partial<Record<string, string | undefined>>;

// 欄の下の文の id（欄の id から作る。同じ画面に同じ名前の欄があっても重ならないように、名前ではなく id を使う）
export function fieldErrorId(inputId: string): string {
    return `${inputId}-error`;
}

/**
 * 欄に付ける aria-invalid と aria-describedby。
 * describedBy には、エラーが無くても読む説明（欄の下の補足）の id を渡す
 */
export function fieldErrorProps(
    inputId: string,
    message: string | undefined,
    describedBy?: string,
): {
    'aria-invalid': true | undefined;
    'aria-describedby': string | undefined;
} {
    // エラーの文を先に読ませ、続けて補足を読ませる
    const ids = [message ? fieldErrorId(inputId) : undefined, describedBy]
        .filter(Boolean)
        .join(' ');

    return {
        'aria-invalid': message ? true : undefined,
        'aria-describedby': ids === '' ? undefined : ids,
    };
}

// 欄のすぐ下の文（14px・text-status-absent-text、頭に⚠。色だけで示さない）
export function FieldError({
    inputId,
    message,
}: {
    // つなぐ欄の id（文の id は fieldErrorId(inputId)）
    inputId: string;
    message: string | undefined;
}) {
    if (!message) {
        return null;
    }

    return (
        <p
            id={fieldErrorId(inputId)}
            className="flex items-start gap-1 text-sm text-status-absent-text"
        >
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{message}</span>
        </p>
    );
}

/**
 * フォームの上のバナー。欄のエラーは件数だけ、欄に結び付かないエラーは文をそのまま出す。
 * フォームの中（<form> の子孫）に置く。保存したあとに最初のエラーの欄へ移る動きも、ここで行う
 */
export function FormErrorSummary({
    errors,
    fields,
}: {
    errors: Errors;
    // このフォームにある欄の名前（errors のキー）。ここに無いキーのエラーは、バナーに文を出す
    fields: readonly string[];
}) {
    const anchor = useRef<HTMLSpanElement>(null);
    const fieldCount = fields.filter((field) => Boolean(errors[field])).length;
    const others = Object.entries(errors)
        .filter(([key, message]) => Boolean(message) && !fields.includes(key))
        .map(([, message]) => message as string);

    useMoveToFirstErrorAfterSubmit(anchor, errors);

    return (
        <>
            {/* 置かれたフォームを見つけるための目印（画面には出ない） */}
            <span ref={anchor} hidden />
            {(fieldCount > 0 || others.length > 0) && (
                <div
                    role="alert"
                    data-form-error-summary
                    // 欄に結び付かないエラーだけのとき、保存したあとにカーソルを置けるようにする（Tab では止まらない）
                    tabIndex={-1}
                    className="rounded-lg border border-status-absent bg-status-absent-bg px-3 py-2.5 text-sm text-status-absent-text outline-none"
                >
                    {fieldCount > 0 && (
                        <p>入力内容を確認してください（{fieldCount}件）</p>
                    )}
                    {others.map((message) => (
                        <p key={message}>{message}</p>
                    ))}
                </div>
            )}
        </>
    );
}

/**
 * フォームを送ったあと（submit のあと）にエラーが出たら、上から見て最初のエラーの欄へ移る。
 * 欄のエラーが無く、欄に結び付かないエラーだけのときは、バナーまで移り、バナーにカーソルを置く（読み上げソフトが文を読む）。
 * 入力し直して clearErrors() したときは動かない（submit のあとの1回だけ）
 */
function useMoveToFirstErrorAfterSubmit(
    anchor: RefObject<HTMLElement | null>,
    errors: Errors,
) {
    const submitted = useRef(false);

    useEffect(() => {
        const form = anchor.current?.closest('form');

        if (!form) {
            return;
        }

        const onSubmit = () => {
            submitted.current = true;
        };

        form.addEventListener('submit', onSubmit);

        return () => form.removeEventListener('submit', onSubmit);
    }, [anchor]);

    useEffect(() => {
        if (!submitted.current) {
            return;
        }

        const form = anchor.current?.closest('form');
        const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]');

        if (field) {
            submitted.current = false;
            moveToField(field);

            return;
        }

        const summary = form?.querySelector<HTMLElement>(
            '[data-form-error-summary]',
        );

        if (summary) {
            submitted.current = false;
            scrollToTop(summary);
            summary.focus({ preventScroll: true });
        }
    }, [anchor, errors]);
}

// 上に固定した見出し（48px）と、欄の上のラベルが隠れないように、欄の上に空ける余白
const SCROLL_MARGIN = '6rem';

function scrollToTop(element: HTMLElement) {
    // 画面のテストで使う happy-dom などには scrollIntoView が無いことがある
    if (typeof element.scrollIntoView !== 'function') {
        return;
    }

    element.style.scrollMarginTop = SCROLL_MARGIN;
    element.scrollIntoView({ block: 'start' });
}

const FOCUSABLE =
    'input:not([disabled]):not([type="hidden"]), button:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// エラーの欄までスクロールし、カーソルを置く。ラジオの並びなら、選んでいる行（無ければ最初の行）に置く
function moveToField(field: HTMLElement) {
    const target = field.matches(FOCUSABLE)
        ? field
        : (field.querySelector<HTMLElement>('input:checked:not([disabled])') ??
          field.querySelector<HTMLElement>(FOCUSABLE));

    scrollToTop(field);
    target?.focus({ preventScroll: true });
}
