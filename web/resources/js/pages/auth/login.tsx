import { Form, Head } from '@inertiajs/react';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AuthenticatedSessionController from '@/actions/App/Http/Controllers/Auth/AuthenticatedSessionController';
import { request } from '@/routes/password';

// 欄のあるエラーのキー。会員番号またはパスワードが正しくないとき（login）・続けて失敗したとき（throttle）は、バナーに文を出す
const FIELDS = ['member_code', 'password'] as const;

type Props = {
    status?: string;
};

export default function Login({ status }: Props) {
    return (
        <>
            <Head title="ログイン" />

            <Form
                {...AuthenticatedSessionController.store.form()}
                resetOnSuccess={['password']}
                noValidate
                className="flex flex-col gap-6"
            >
                {({ processing, errors, clearErrors }) => {
                    return (
                        <>
                            <div className="grid gap-6">
                                {status && (
                                    <div
                                        role="status"
                                        className="rounded-lg border border-status-attend bg-status-attend-bg px-3 py-2.5 text-sm text-status-attend-text"
                                    >
                                        {status}
                                    </div>
                                )}

                                <FormErrorSummary
                                    errors={errors}
                                    fields={FIELDS}
                                />

                                <div className="grid gap-2">
                                    <Label htmlFor="member_code">
                                        会員番号
                                    </Label>
                                    <Input
                                        id="member_code"
                                        type="text"
                                        name="member_code"
                                        required
                                        autoFocus
                                        tabIndex={1}
                                        autoComplete="username"
                                        placeholder="例：0001"
                                        inputMode="numeric"
                                        maxLength={4}
                                        // 打ち直したら、この欄のエラーと「会員番号またはパスワードが正しくありません。」を消す
                                        // （続けて失敗したときの throttle は、待つ秒数を知らせるので消さない）
                                        onChange={() =>
                                            clearErrors('member_code', 'login')
                                        }
                                        {...fieldErrorProps(
                                            'member_code',
                                            errors.member_code,
                                        )}
                                    />
                                    <FieldError
                                        inputId="member_code"
                                        message={errors.member_code}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="password">パスワード</Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        required
                                        tabIndex={2}
                                        autoComplete="current-password"
                                        onChange={() =>
                                            clearErrors('password', 'login')
                                        }
                                        {...fieldErrorProps(
                                            'password',
                                            errors.password,
                                        )}
                                    />
                                    <FieldError
                                        inputId="password"
                                        message={errors.password}
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    className="w-full"
                                    tabIndex={3}
                                    disabled={processing}
                                    data-test="login-button"
                                >
                                    {processing && <Spinner />}
                                    ログイン
                                </Button>

                                <TextLink
                                    href={request()}
                                    className="mx-auto text-sm text-primary"
                                    tabIndex={4}
                                >
                                    パスワードをお忘れの方はこちら
                                </TextLink>
                            </div>
                        </>
                    );
                }}
            </Form>
        </>
    );
}
