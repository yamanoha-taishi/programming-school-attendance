<?php

// 入力チェックの文（Laravel の標準の決まり）。どの決まりで止まっても英語が出ないように、
// アプリで使っている決まりと、使いそうな決まりの日本語の文を置く。
// 選ぶ欄（保護者・授業クラスなど）は、各 FormRequest の messages() で専用の文を出す
return [
    'required' => ':attributeを入力してください。',
    'string' => ':attributeは文字列で入力してください。',
    'digits' => ':attributeは:digits桁の数字で入力してください。',
    'email' => ':attributeの形式が正しくありません。',
    'confirmed' => ':attributeと確認用の入力が一致しません。',
    'min' => [
        'string' => ':attributeは:min文字以上で入力してください。',
        'numeric' => ':attributeは:min以上にしてください。',
        'array' => ':attributeは:min個以上にしてください。',
    ],
    'max' => [
        'string' => ':attributeは:max文字以内で入力してください。',
        'numeric' => ':attributeは:max以下にしてください。',
        'array' => ':attributeは:max個以下にしてください。',
    ],
    'unique' => 'この:attributeはすでに使われています。',
    'required_if' => ':attributeを入力してください。',
    'required_with' => ':attributeを入力してください。',
    'prohibited' => ':attributeは入力できません。',
    'in' => ':attributeは、選択肢の中から選んでください。',
    'not_in' => 'この:attributeは選べません。',
    'exists' => '選んだ:attributeは見つかりません。選び直してください。',
    'integer' => ':attributeは整数で入力してください。',
    'numeric' => ':attributeは数字で入力してください。',
    'boolean' => ':attributeの値が正しくありません。',
    'array' => ':attributeの値が正しくありません。',
    'regex' => ':attributeの形式が正しくありません。',
    'date' => ':attributeは正しい日付で入力してください。',
    // 書式の記号（Y-m-d など）は使う人に分からないので、文に出さない
    'date_format' => ':attributeは正しい日付の形で入力してください。',
    'after' => ':attributeは、:dateより後の日付にしてください。',
    'after_or_equal' => ':attributeは、:dateと同じか後の日付にしてください。',
    'before' => ':attributeは、:dateより前の日付にしてください。',
    'before_or_equal' => ':attributeは、:dateと同じか前の日付にしてください。',
    'same' => ':attributeと:otherが一致しません。',
    'different' => ':attributeと:otherには、違う値を入力してください。',
    'current_password' => 'パスワードが正しくありません。',
    'digits_between' => ':attributeは:min桁から:max桁の数字で入力してください。',
    'size' => [
        'string' => ':attributeは:size文字で入力してください。',
        'numeric' => ':attributeは:sizeにしてください。',
        'array' => ':attributeは:size個にしてください。',
    ],
    'between' => [
        'string' => ':attributeは:min文字から:max文字で入力してください。',
        'numeric' => ':attributeは:minから:maxの間で入力してください。',
        'array' => ':attributeは:min個から:max個にしてください。',
    ],
    'enum' => ':attributeは、選択肢の中から選んでください。',
    'password' => [
        'letters' => ':attributeには英字を1文字以上含めてください。',
        'numbers' => ':attributeには数字を1文字以上含めてください。',
        'mixed' => ':attributeには英字の大文字と小文字を1文字以上ずつ含めてください。',
        'symbols' => ':attributeには記号を1文字以上含めてください。',
        'uncompromised' => 'この:attributeはよく使われていて安全性が低いため使用できません。別の:attributeを入力してください。',
    ],

    'attributes' => [
        'member_code' => '会員番号',
        'name' => '名前',
        'current_password' => '今のパスワード',
        'email' => 'メールアドレス',
        'password' => 'パスワード',
        'password_confirmation' => '確認用パスワード',
    ],

    'custom' => [
        'password_confirmation' => [
            'same' => 'パスワードが一致しません。',
        ],
    ],
];
