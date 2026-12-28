# 断頭台のアンコール｜チカ戦・ムム戦・ヴォックス戦90秒

小道具の行き先を選ぶ、リヴァとチカのボス戦です。90秒以内にチカの余裕を削り切ると勝利。熱狂が尽きた時点で敗北です。

ムム戦では盾で返球を抑えられるので、観客を沸かせて静寂を崩し、黙祷中に反撃します。[ムム戦の仕様・9シードの検証・画面](verification/mumu/README.md)。

ヴォックス戦では、観客の反応を手掛かりに、本物の指示に従うか罠に逆らうかを選びます。[ヴォックス戦の仕様・9シードの検証・画面](verification/vox/README.md)。

## 遊ぶ

[GitHub Pagesの試作](https://nightyknite.github.io/encore-chika-preview/prototype/)を開きます。ローカルの場合はリポジトリ直下で次を実行し、[試作を開く](http://127.0.0.1:8765/prototype/)を選びます。

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

[シード42](https://nightyknite.github.io/encore-chika-preview/prototype/?seed=42)と「同じシード」で同じ乱数列になります。チカの狙いは試合中のリヴァの位置にも反応します。

| 操作 | キーボード | マウス／タッチ |
| --- | --- | --- |
| 移動・ダッシュ | ← →／A・D、Shift | タッチの移動・ダッシュボタン |
| キック | Z／J。↑で山なり、↓で転がし、チカと逆方向で客席 | マウス左クリック、タッチはキックボタン。舞台タップで直接照準 |
| 狙い切替（タッチ） | — | キックを←へスワイプで客席、→でチカ、↑で山なり、↓で転がす。短く押すと前回の狙い |
| キャッチ・投げ | X／K。もう一度押して投げる | 右クリックでキャッチ／カーソル方向へ投げ。タッチはキャッチボタン |
| 決めポーズ | C／L 長押し | ポーズボタン長押し |
| アンコール | 熱狂100%でSpace | 満タン時に舞台に出るアンコールボタン |
| 一時停止 | Esc／P | 右上のⅡ |

光の中で C または「ポーズ」を押しっぱなしにすると、キーと照明が満ちて決めポーズになります。練習では最大6秒で次に進みます。戦闘中の操作ガイドは右上の一時停止から見られます。

チカの構えと床に落ちる影で飛び道具を読みます。チカが返球を見切っても、ポーズ・キャッチ投げ・配達・連鎖などで目盛を戻せます。低い熱狂からは観客席への配達で立て直せます。結果画面の「ログをコピー」でシードから行動回数までをJSONとして共有できます。

## 検証

[初見向けの仕上げと再検証](verification/usability/README.md)に今回の結果と画面をまとめました。[前回のバランス調整](verification/balance.md)では調整数値と27試合を確認できます。

```sh
node --test stage.test.cjs prototype/sim.test.mjs
node prototype/verification/playtest.mjs
```

PlaywrightとChromeがある環境では、試作サーバー起動後に `node prototype/verification/usability.cjs` で、今回の練習と見切り表示を含むブラウザー検証を再実行できます。インストール済みモジュールのパスは `ENCORE_PLAYWRIGHT`、Chrome実行ファイルは `ENCORE_CHROME` で指定できます。

## 構成

[data.mjs](data.mjs) にパターンと調整数値を集約し、[sim.mjs](sim.mjs) はDOMに依存せず120Hzで更新します。[view.mjs](view.mjs) はCanvas描画、[main.mjs](main.mjs) は入力と画面、[audio.mjs](audio.mjs) は既存BGMと合成効果音です。リヴァとチカには公開版の素材を使っています。
