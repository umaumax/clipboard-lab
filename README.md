# Clipboard Lab

クリップボードの MIME タイプを観察・編集・実験する、Vanilla JavaScript 製の小さな PWA(予定) です。

※AIによる作りかけです。

[Clipboard Lab]( https://umaumax.github.io/clipboard-lab/ )

<img width="1122" height="780" alt="image" src="https://github.com/user-attachments/assets/fa01cbc6-7f60-46e7-9bc7-9762ab549e06" />

## 起動

ブラウザの Clipboard API と Service Worker を使うため、`file://` ではなく localhost または HTTPS で開いてください。

```bash
python3 -m http.server 8080
```

`http://localhost:8080/` を開きます。

## GitHub Pages への公開

1. このフォルダの内容を GitHub リポジトリのルートへ配置
2. GitHub の Settings → Pages で GitHub Actions または main ブランチの公開を設定
3. HTTPS でアクセス

## 機能

- Inspector: ペーストイベント / Async Clipboard API で形式を確認
- ⭐️Playground: MIME データを編集し、複数形式をまとめて書き込み <= 編集可能でクリップボードへコピーできる
- Compare: 取得したキャプチャの形式と内容を比較
- History: セッション内履歴。永続保存は明示的に ON にした場合のみ IndexedDB に保存
- Learn: MIME と Clipboard API の基礎
- ファイルのドラッグ＆ドロップ
- ダークテーマ / ライトテーマ切替
- PWA のアプリシェルキャッシュ

## 注意

- ブラウザが公開する MIME 形式だけを扱います。OS やアプリの全ネイティブ形式を取得できるわけではありません。
- Clipboard API は HTTPS または localhost、ユーザー操作、ブラウザ権限などの条件に左右されます。
- 書き込み可能な MIME タイプはブラウザごとに異なります。任意の独自 MIME が他アプリで利用できるとは限りません。
- HTML プレビューは sandbox 付き iframe で表示しますが、信頼できない HTML の実験には注意してください。
- クリップボードデータを外部サーバーへ送信しません。
- IndexedDB の履歴保存は初期状態で OFF です。
- この初期版の Playground はテキスト形式を編集対象とします。画像などのバイナリデータ編集は対象外です。

## 構成

- `index.html` — 画面
- `style.css` — ダーク UI
- `app.js` — 機能全体
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA 用

## tips
* `event.clipboardData`はユーザがコピーやペーストを行ったときに、ブラウザが自動的に生成するClipboardDataオブジェクトで、通常の`text/plain`以外のMIMEタイプのデータを取得することができる
* 非同期呼び出しの`await navigator.clipboard.read()`は初回にポップアップで許可を求める必要がある
  * `text/plain`のみしかコピーやペーストができない
  * 現在のブラウザの`document`にフォーカスがある必要がある(ちなみにウィンドウ上部のバーのクリックはフォーカスされていない判定である)

## 参考
- [Clipboard Inspector | Free Online Clipboard Viewer & MIME Type Checker]( https://clipboardinspector.com/ )
- [Clipboard Format Viewer]( https://tools.simonwillison.net/clipboard-viewer )
