# CLAUDE.md

子供向けプログラミング教室の出席管理アプリ（ポートフォリオ用）。運営スタッフと保護者が使う。スマホ対応を優先する。

## 言葉

- 返事・途中の報告・コミットメッセージ・PR の説明文は、日本語（平易な日本語）で書く

## フォルダ構成

- `web/`：Laravel + Inertia + React のソース一式
- `docs/design/`：設計書（要件定義書・テーブル定義書・画面一覧・遷移図・ルーティング設計・デザイントークン定義書・モックアップ）
- `docs/guides/`：実装ロードマップ・環境構築手順書・開発コマンド一覧
- `memo/`：作業メモ（Git管理対象外）

仕様で迷ったら、まず `docs/` の該当ドキュメントを読む。推測で決めずに、書かれていなければ確認する。

### どの資料を優先するか

- 仕様は、要件定義書・ルーティング設計・テーブル定義書を優先する
- 見た目は、デザイントークン定義書と、実装済みの画面（出席記録・一覧画面など）を優先する
- `docs/design/wireframes/`（WF）と `docs/design/mockups/`（モックアップ）は実装前に作った参考で、古いところがある。上の資料と食い違ったら上を優先し、新しく決めたことは設計書に書く

## 技術構成

- Laravel 13（PHP 8.4）、Inertia.js + React 19（TypeScript）、Tailwind 4
- PostgreSQL 16（ローカルはDocker、本番はNeon）
- 認証は `guardian`（保護者）と `staff`（スタッフ）の2つのguard。会員番号（member_code）＋パスワードでログインする
- スターターキット由来の `User` モデル・`users` テーブル・`web` ガードは使っていない（整理は別PRで行うので、今は触らない）

## コマンド

- コマンドは `web/` フォルダで実行する
- PHP・Laravelは `app` コンテナ、npmは `node` コンテナで実行する。**Windows側で直接 `npm` や `php` を実行しない**（パッケージはコンテナの中にしか無い）

```bash
docker compose exec app php artisan test                      # テスト
docker compose exec app php artisan test --filter=クラス名     # テストの絞り込み
docker compose exec app php artisan route:list --name=admin.attendances
```

- `composer ci:check` は `app` コンテナに npm が無いため失敗する。ローカルでは使わない
- `php artisan migrate:fresh --seed` はDBのデータが全部消えるので、実行する前に確認を取る

## 変更したあとの確認（全部通るまで直す）

`web/` フォルダで次を実行する。自動で直せるもの（Pint・Prettier・ESLint）を直してから、PHPStan・テスト・型チェック・画面のテスト（Vitest）までまとめて確認する。

```bash
bash scripts/check.sh          # PHP・フロント両方
bash scripts/check.sh php      # PHPだけ変更したとき
bash scripts/check.sh front    # フロントだけ変更したとき
```

最後に「✓ すべて通りました」と出れば完了。失敗したものは最後に一覧で出るので、直してからもう一度実行する。

## 用語

- 「クラス」ではなく **授業クラス**（school_classes）。「授業実施単位」（sections）、「授業回」（lessons）、「授業内容」（lesson_plans）と区別する
- 基礎クラス＝クラスA（A1〜A3）、応用クラス＝クラスB（B1〜B6）。内部コードはハイフンなし（`A1`、`B3`）
- 振替・30分前補講で、補講先の授業回に来る生徒を「来る側」と呼ぶ

## 実装上の決まり

- 出席ステータス（6種類）の判定順は、テーブル定義書の `attendances` の「画面表示ステータスとの対応」に従う
- 補講先での出欠（`makeup_status`）は、補講先に別レコードを作らず、元の欠席レコードに持たせる
- 出席記録の保存は `updateOrCreate()`（student_id・lesson_idの複合キー）。削除ルートは作らない。出欠を未記録に戻す操作も作らない
- ルート・コントローラー・Inertiaページの対応は `docs/design/ルーティング設計.md` に従う。新しいルートを足すときは、このドキュメントも更新する
- 名前（`name`）・名前カナ（`name_kana`）は、保存の前に次のようにそろえる
  - 名前・名前カナとも、全角の空白は半角にし、続いた空白は1つにまとめ、前後の空白を取る
  - 名前カナは、ひらがな・半角カナで入力されても、全角カタカナにそろえる
  - 処理は `app/Support/PersonName.php` にまとめてある。FormRequest では `App\Http\Requests\Concerns\NormalizesPersonName` トレイトを使う（`GuardianRequest` が使っている）
  - 次の画面でも、このトレイトを使って同じようにそろえる：生徒の登録・編集、スタッフの登録・編集、プロフィール設定（運営向け・保護者向け）

## デザインの決まり

詳しくは `docs/design/デザイントークン定義書.md`。特に間違えやすいもの：

- オレンジは `brand-accent` 系を使う。`bg-accent` はスターターキットのホバー用の薄いグレーなので別物
- 淡い背景（`-bg`、`-tint`）の上に文字を置くときは、濃い文字色（`-text`）を使う（コントラスト比のため）
- フォームのエラーは `components/form-error.tsx` を使い、欄の下に文（⚠付き・`text-status-absent-text`）、上に件数だけのバナー（`bg-status-absent-bg` `border-status-absent` `text-status-absent-text`）を出す。`text-destructive` は使わない
- 状態は色だけで示さず、必ずラベルの文字と一緒に出す
- ライトモードのみ。Webフォントは使わない
- ボタン・入力欄の高さは44px（`h-11`）が基準

## コミット・push・PR の説明文

- 実装の変更が済み、テスト・lint などの確認（`bash scripts/check.sh`）が通ったら、ユーザーに聞かずに役割ごとにコミットし（`role-commit` スキル）、作業中のブランチに push する。`main` には直接コミット・push しない
- そのブランチの PR があるときは、push のたびに PR の説明文を見直し、実装と食い違うところ（主な変更、仕様、並び順や文言、動作確認の項目など）があれば、聞かずに直す（`pr-description` スキル）
- 先に聞くのは、次のときだけ
  - 確認が通らないとき（直しても通らない、直し方が決まらない）
  - 仕様が決まっていないとき
  - 元に戻せない操作のとき（`main` へのマージ、ブランチの削除、force push など）
- コミットや PR の説明文を直したときは、何をしたかを1〜2行で伝える

## PR を作るとき

- PR を作るとき・説明文を直すときは、`pr-description` スキルを使う。`.github/pull_request_template.md` に沿って、動作確認の項目（確かめたもの・確かめていないもの）を書く
- 画面の確認は、PC の Chrome のデベロッパーツールで幅 375px にして行う。スマホの実機では確かめない
- PR のレビューは、ユーザーに頼まれたときだけ `pr-review` スキルで行う。PR を作ったあとなどに、頼まれずにレビューしない
- 「画面での確認」は、ブラウザで確かめた項目だけ `[x]` にし、テストでだけ確かめた項目は `[ ]` にする
- ユーザーが自分で動作確認して、説明文の `[x]` を付けることがある。ユーザーが付けた `[x]` は外さない。項目の中や「確かめていないこと」の書き方と食い違うときは、説明文の書き方のほうを直す。レビューでも、`[x]` の項目を「ブラウザで確かめていないのに `[x]`」と指摘しない
- 手順の変更（`.claude/skills`・`.claude/agents`・`CLAUDE.md` など）は、画面・機能の PR に混ぜず、別のブランチ・別の PR にする

## ドキュメントを更新するとき

- 冒頭の「更新日：」は日付だけ書く。変更内容の説明は付けない
- 文章は平易な日本語で書く
