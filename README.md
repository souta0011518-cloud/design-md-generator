# DESIGN.md Generator

Free, no-signup browser tools (Japanese UI) for writing a DESIGN.md that tells AI coding agents which colors, spacing, radii and motion to use, and for checking generated CSS/HTML against it.

入力からDESIGN.mdを生成する静的アプリ。実験リポジトリ cc-monetize-app から公開用に切り出したもの。

- 公開URL: https://souta0011518-cloud.github.io/design-md-generator/
- 入力はブラウザ内だけで処理され、外部には送信されません。
- 共有URL: 設定をURLの`#`以降に入れて渡せます（サーバーには送られませんが、URLを知る人は中身を読めます）。
- 書き方と見本: https://souta0011518-cloud.github.io/design-md-generator/guide.html
- チェッカー: https://souta0011518-cloud.github.io/design-md-generator/check.html （CSS/HTMLを貼ると、DESIGN.mdにない色・余白・角丸・動きの値を行番号つきで出し、直し依頼文を作ります）
- パーツ名一覧: https://souta0011518-cloud.github.io/design-md-generator/parts.html （画面パーツ16種を絵と困りごとから探し、AIへの依頼文をコピーできます）
- 画面ごとの決まり: 設定画面・エラー/空の画面・入力フォームを選んで追記できます。
- 用途別プリセット: LP（無料）。管理画面・モバイルは準備中（要望はIssuesへ）。
- 感想・要望: Issues（タイトル先頭が `[欲しい]` / `[感想]`）
