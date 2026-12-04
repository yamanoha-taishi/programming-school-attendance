import { Form, Head } from '@inertiajs/react';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { email } from '@/routes/password';

// 欄のあるエラーのキー。続けて操作しすぎた（throttle）は、バナーに文を出す
const FIELDS = ['email'] as const;

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="パスワード再設定" />

            <Form {...email.form()} noValidate className="flex flex-col gap-6">
                {({ processing, errors, clearErrors }) => (
                    <div className="grid gap-6">
                        {status && (
                            <div
                                role="status"
                                className="rounded-lg border border-status-attend bg-status-attend-bg px-3 py-2.5 text-sm text-status-attend-text"
                            >
                                {status}
                            </div>
                        )}

                        <FormErrorSummary errors={errors} fields={FIELDS} />

                        <div className="grid gap-2">
                            <Label htmlFor="email">メールアドレス</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoFocus
                                autoComplete="email"
                                onChange={() => clearErrors('email')}
                                {...fieldErrorProps('email', errors.email)}
                            />
                            <FieldError
                                inputId="email"
                                message={errors.email}
                            />
                        </div>

                        <Button
                            type="submit"
                            className="w-full"
                            disabled={processing}
                            data-test="email-password-reset-link-button"
                        >
                            {processing && <Spinner />}
                            再設定メールを送信
                        </Button>

                        <p className="text-center text-sm text-muted-foreground">
                            メールアドレスを登録していない方は、
                            <br />
                            運営にお問い合わせください。
                        </p>

                        <TextLink
                            href={login()}
                            className="mx-auto text-sm text-primary"
                        >
                            ログイン画面に戻る
                        </TextLink>
                    </div>
                )}
            </Form>
        </>
    );
}

ForgotPassword.layout = {
    title: 'パスワード再設定',
    description: '再設定用のリンクをメールでお送りします',
};
