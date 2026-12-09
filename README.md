# CraftLine

ブラウザで遊ぶ、タスク型の工場自動化ゲーム。原始時代から中世まで、限られた人手・道具・食料の割り振りで生産ラインを組み、クラフトツリーを進める。

**▶ 遊ぶ：https://torte3.github.io/craftline/**

- タスクは押した回数だけ積まれ、空いた人手と道具で同時に進む。ループにすると回り続ける。
- 地図の地点へチームを派遣して素材を集める。往復の移動・作業回数・人数を決めて送り出す。
- 発明で人口や食料の上限を広げ、各時代の関門（土器・青銅器・水車）を越えて次の時代へ進む。
- 実時間で進み、閉じている間の進行（最大8時間）も次に開いたときに反映される。

## 開発

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # エンジンの単体テスト
npm run check   # 型チェック（.svelte を含む）
npm run build   # dist/ に出力
```

サーバーは使わない。セーブはブラウザの localStorage に保存する。

`main` に push すると、GitHub Actions がテストとビルドを通してから GitHub Pages に公開する（リポジトリの Settings → Pages で Source を「GitHub Actions」にしておく）。

## 構成

```
src/
  engine/            ゲームのルール。UI に依存しない純粋な TypeScript
    content/         時代ごとの資源・道具・タスク・地点のデータ（era1〜3）
    advance.ts       時間を進める唯一の入口（画面表示中もオフライン分も同じ処理）
    tasks.ts         拠点のタスク（積む・始める・終える）
    expeditions.ts   地図への派遣（往路 → 作業 → 復路 → 搬入）
    state.ts         初期状態・クリア済み状態・解放と関門の判定
  persistence/       localStorage への保存
  ui/                Svelte のコンポーネント
  store.ts           ゲームループ・自動保存・UI からの操作
```

エンジンの関数は状態を受け取って新しい状態を返し、乱数は状態に持たせた種から引く。同じ操作をすれば同じ結果になるので、テストでは時間を進めて結果を確かめている。

時代を足すときは `src/engine/content/` に `eraN.ts` を作り、`content/index.ts` の `eraDefs` に加える。前の時代の地点に作業を足すときは `nodeModes` に書く。
