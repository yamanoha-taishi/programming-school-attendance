import { Form, Head, usePage } from '@inertiajs/react';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import {
    FieldError,
    FormErrorSummary,
    fieldErrorProps,
} from '@/components/form-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Auth } from '@/types';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { edit } from '@/routes/profile';

// 欄のあるエラーのキー（プロフィール・パスワードの変更）
const PROFILE_FIELDS = ['name', 'email'] as const;
const PASSWORD_FIELDS = [
    'current_password',
    'password',
    'password_confirmation',
] as const;

type PageProps = {
    auth: Auth;
    passwordRules: string;
};

export default function Profile() {
    const { auth, passwordRules } = usePage<PageProps>().props;

    // このページはauth:guardian,staffミドルウェアで保護されているため
    // 実際にはauth.userがnullになることはないが、Auth型がゲスト時のnullを
    // 許容する型になったため、ここで明示的に絞り込んでおく。
    if (!auth.user) {
        return null;
    }

    const user = auth.user;

    return (
        <>
            <Head title="Profile settings" />

            <h1 className="sr-only">Profile settings</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Profile"
                    description="Update your name and email address"
                />

                <Form
                    {...ProfileController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    className="space-y-6"
                >
                    {({ processing, errors, clearErrors }) => (
                        <>
                            <FormErrorSummary
                                errors={errors}
                                fields={PROFILE_FIELDS}
                            />

                            <div className="grid gap-2">
                                <Label htmlFor="name">Name</Label>

                                <Input
                                    id="name"
                                    className="mt-1 block w-full"
                                    defaultValue={user.name}
                                    name="name"
                                    required
                                    autoComplete="name"
                                    placeholder="Full name"
                                    onChange={() => clearErrors('name')}
                                    {...fieldErrorProps('name', errors.name)}
                                />

                                <FieldError
                                    inputId="name"
                                    message={errors.name}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">Email address</Label>

                                <Input
                                    id="email"
                                    type="email"
                                    className="mt-1 block w-full"
                                    defaultValue={user.email ?? undefined}
                                    name="email"
                                    required
                                    autoComplete="username"
                                    placeholder="Email address"
                                    onChange={() => clearErrors('email')}
                                    {...fieldErrorProps('email', errors.email)}
                                />

                                <FieldError
                                    inputId="email"
                                    message={errors.email}
                                />
                            </div>

                            <div className="flex items-center gap-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-profile-button"
                                >
                                    Save
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Update password"
                    description="Ensure your account is using a long, random password to stay secure"
                />

                <Form
                    {...ProfileController.updatePassword.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnError={[
                        'password',
                        'password_confirmation',
                        'current_password',
                    ]}
                    resetOnSuccess
                    className="space-y-6"
                >
                    {({ errors, processing, clearErrors }) => (
                        <>
                            <FormErrorSummary
                                errors={errors}
                                fields={PASSWORD_FIELDS}
                            />

                            <div className="grid gap-2">
                                <Label htmlFor="current_password">
                                    Current password
                                </Label>

                                <PasswordInput
                                    id="current_password"
                                    name="current_password"
                                    className="mt-1 block w-full"
                                    autoComplete="current-password"
                                    placeholder="Current password"
                                    onChange={() =>
                                        clearErrors('current_password')
                                    }
                                    {...fieldErrorProps(
                                        'current_password',
                                        errors.current_password,
                                    )}
                                />

                                <FieldError
                                    inputId="current_password"
                                    message={errors.current_password}
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password">New password</Label>

                                <PasswordInput
                                    id="password"
                                    name="password"
                                    className="mt-1 block w-full"
                                    autoComplete="new-password"
                                    placeholder="New password"
                                    passwordrules={passwordRules}
                                    onChange={() => clearErrors('password')}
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

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    Confirm password
                                </Label>

                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    className="mt-1 block w-full"
                                    autoComplete="new-password"
                                    placeholder="Confirm password"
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

                            <div className="flex items-center gap-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-password-button"
                                >
                                    Save
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>

            <DeleteUser />
        </>
    );
}

Profile.layout = {
    breadcrumbs: [
        {
            title: 'Profile settings',
            href: edit(),
        },
    ],
};
