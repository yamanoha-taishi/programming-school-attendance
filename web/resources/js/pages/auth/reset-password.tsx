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
import { request, update } from '@/routes/password';

// 欄のあるエラーのキー。リンクが無効・期限切れ（email）、続けて操作しすぎた（throttle）は、バナーに文を出す
// （メールアドレスの欄は読むだけで直せないため、email も欄には付けない）
const FIELDS = ['password', 'password_confirmation'] as const;

type Props = {
    token: string;
    email: string;
    passwordRules: string;
};

export default function ResetPassword({ token, email, passwordRules }: Props) {
    return (
        <>
            <Head title="パスワード再設定" />

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email })}
                resetOnSuccess={['password', 'password_confirmation']}
                noValidate
                className="flex flex-col gap-6"
            >
                {({ processing, errors, clearErrors }) => {
                    return (
                        <div className="grid gap-6">
                            <FormErrorSummary errors={errors} fields={FIELDS} />

                            <div className="grid gap-2">
                                <Label htmlFor="email">メールアドレス</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    value={email}
                                    readOnly
                                    className="bg-muted text-muted-foreground"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password">
                                    新しいパスワード
                                </Label>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    autoFocus
                                    autoComplete="new-password"
                                    passwordrules={passwordRules}
                                    onChange={() => clearErrors('password')}
                                    {...fieldErrorProps(
                                        'password',
                                        errors.password,
                                        'password-hint',
                                    )}
                                />
                                <FieldError
                                    inputId="password"
                                    message={errors.password}
                                />
                                <p
                                    id="password-hint"
                                    className="text-sm text-muted-foreground"
                                >
                                    8文字以上で、英字と数字を含めてください
                                </p>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    新しいパスワード（確認用）
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    required
                                    autoComplete="new-password"
                                    passwordrules={passwordRules}
                                    onChange={() =>
                                        clearErrors('password_confirmation')
                                    }
                                    {...fieldErrorProps(
                                        'password_confirmation',
                                        errors.password_confirmation,
                                    )}
                                />
                                <FieldError
                                    inputId="password_confirmation"
                                    message={errors.password_confirmation}
                                />
                            </div>

                            <Button
                                type="submit"
                                className="w-full"
                                disabled={processing}
                                data-test="reset-password-button"
                            >
                                {processing && <Spinner />}
                                再設定する
                            </Button>

                            {errors.email && (
                                <TextLink
                                    href={request()}
                                    className="mx-auto text-sm text-primary"
                                >
                                    再設定メールをもう一度送る
                                </TextLink>
                            )}
                        </div>
                    );
                }}
            </Form>
        </>
    );
}

ResetPassword.layout = {
    title: 'パスワード再設定',
};
