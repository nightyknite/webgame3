<div align="center">

![断頭台のアンコール — COUNTER KICK](docs/banner.png)

### 処刑まで、あと60秒。最後の花束、取る？ 蹴る？

舞台を走り、刃を蹴り返し、観客からアンコールを勝ち取れ。<br>
PC・スマホ対応の反撃アクション。

**[▶ 今すぐプレイ](https://nightyknite.github.io/webgame3/)** · [操作方法](#操作方法) · [出演者と全3幕](#出演者と全3幕) · [開発とテスト](#開発とテスト)

![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-f7df1e?style=flat-square&logo=javascript&logoColor=171b2e)
![Canvas 2D](https://img.shields.io/badge/Rendering-Canvas_2D-ff4659?style=flat-square)
![Hosting](https://img.shields.io/badge/Hosting-GitHub_Pages-e7ff30?style=flat-square&logo=github)
![Build](https://img.shields.io/badge/Build-Not_required-c29af7?style=flat-square)

</div>

---

## 最初の10秒

1. 舞台の **▲** が落下地点。左右に走って先回りします。
2. 小道具が黄緑に光ったらキック。花束は蹴らずに足元で待つと受け取れます。
3. 熱狂度は35%からスタート。**60秒後に70%以上** で処刑延期です。スコアは別に記録されます。

<p align="center">
  <img src="docs/stage.jpg" width="73%" alt="第1幕。チカのナイフを大きな横蹴りで弾いた瞬間">
  <img src="docs/mobile.jpg" width="22.7%" alt="第2幕。スマホでムムの花束とナイフの落下地点を見比べる">
</p>

## 操作方法

| 操作 | キーボード | マウス | タッチ |
| --- | --- | --- | --- |
| 移動 | <kbd>←</kbd> <kbd>→</kbd> または <kbd>A</kbd> <kbd>D</kbd> | 舞台の上でカーソルを動かす | ◀ ▶ を押す |
| キック | <kbd>Space</kbd> <kbd>Z</kbd> <kbd>J</kbd> <kbd>↓</kbd> | 舞台を左クリック | キックをタップ |
| アンコール | <kbd>Shift</kbd> | ENCORE | ENCORE |
| 一時停止・再開 | <kbd>Esc</kbd> | 「Ⅱ」→「再開」 | 「Ⅱ」→「再開」 |
| BGM切り替え | — | 音 ON / OFF | 音 ON / OFF |

方向キーは短く押すと小さく動き、押し続けると加速します。離すとすぐに止まります。左右のキック範囲は足元の黄緑の線が目安です。少し早い入力は短時間保持され、近くの小道具には自動で踏み込みます。

## 小道具と駆け引き

ナイフは速い直線で飛び、外れると床に刺さります。花束は揺れながら降り、蹴れば花びらが散ります。爆弾は放物線で落下して跳ね、転がっている間も蹴れます。点滅と導火線の音が速くなったら爆発直前です。

| 小道具 | 蹴ったとき | 蹴らなかったとき |
| --- | --- | --- |
| 🔪 ナイフ | 150点・熱狂＋2 | 離れれば無傷。直撃で熱狂−12 |
| 💐 花束 | **500点** | 受け取ると **熱狂＋22**。見送りは変化なし |
| 💣 爆弾 | 熱狂＋7 | 舞台のどこに落ちても爆発で熱狂−11 |

- **観客リクエスト**　開幕から9秒ごとに更新。お題を直接達成すると1回につき400点。未達成でも減点はありません。最後のお題は残り6秒です。
- **連鎖**　蹴り返した小道具が飛来中の別の小道具と衝突すると、当たった方が跳ね返って350点。連鎖で消した小道具には通常のキック報酬は付きません。
- **アンコール**　熱狂100%で飛来中の小道具があるときに発動できます。熱狂を40消費して全弾を一掃し、1個につき500点。花束も消えるので、回復の機会を残しておきましょう。

たとえば残り5秒、熱狂100%で花束と爆弾が飛んできたら、アンコールで1,000点を稼げます。ただし発動直後の熱狂は60%。次の花束に間に合わなければ、ハイスコアでも脱出に失敗します。

## 出演者と全3幕

![左からリヴァ、チカ、ムム、ヴォックス](encore-cast-v5.png)

**RIVA｜リヴァ**　手錠を引きちぎった今夜の主役。頼れるのは星印のスニーカーと、あなたの判断だけ。

| 経過時間 | 相手 | 投げ方と攻略のヒント |
| --- | --- | --- |
| 0〜20秒 | 処刑人 **CHIKA** | 投げた瞬間のリヴァの位置を狙う。ナイフを引きつけ、次の一投にぶつけよう。 |
| 20〜40秒 | 葬儀屋 **MUMU** | 高さの違う放物線で左右に同時投げ。低い球が先に着く。 |
| 40〜60秒 | 司会者 **VOX** | 舞台の両袖から交差する連投。点線の先の▲を見て、どちらへ走るか決めよう。 |

## 開発とテスト

外部ライブラリやビルドは不要です。HTTPで確認する場合はリポジトリ直下で次を実行し、[ローカル版](http://127.0.0.1:8000/)を開きます。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Node.jsのテストランナーで、花束の分岐、被弾と回避、爆発、連鎖、アンコール、全3幕の進行、定位置での連打を検証できます。

```sh
node --test stage.test.cjs
```

| ファイル | 内容 |
| --- | --- |
| [index.html](index.html) ・ [game.css](game.css) | 画面構成、タッチ操作用ボタン、レイアウト |
| [stage.js](stage.js) ・ [stage.test.cjs](stage.test.cjs) | 投球パターン、移動、衝突判定、得点とテスト |
| [game.js](game.js) | Canvas描画、キーボード・マウス・タッチ入力、BGM、記録 |
| [riva.png](riva.png) ・ [encore-cast-v5.png](encore-cast-v5.png) | 画像生成ツールで制作したリヴァと4人の集合絵 |
| [feedback.js](feedback.js) ・ [riva-kick.png](riva-kick.png) | 小道具別の効果音とキックの姿勢差分 |
| [show.mp3](show.mp3) | Soundで制作した60秒のオリジナルBGM |

ベストスコアはブラウザの `localStorage` に保存します。旧版とは別のキーを使用します。

---

<div align="center">

**VOX「処刑は延期！ 次の公演もよろしくね！」**

[▶ 舞台へ戻る](https://nightyknite.github.io/webgame3/) · [旧版のソース](https://github.com/nightyknite/webgame3/tree/6a4ac838589d97a0335cbd1104a7133022401211)

</div>
