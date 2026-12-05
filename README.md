# XunsRollingGirlMv

《Rolling Girl（ローリンガール）》非官方同人 PV 制作项目。用 AI 辅助生成美术素材，用 React / Remotion 编排分镜、动画和音乐时间轴。

**项目状态：前期筹备。** 当前仓库只包含制作文档，还没有可运行的 Remotion 工程、正式素材或成片。详细设计见 [PLAN.md](./PLAN.md)。可先查看 [10 秒时间轴示例](./public/data/timeline.example.json)，其中没有正式音源和歌词。

## 先做什么

先验证一段 **8–12 秒的尾声**：黑白线稿中的角色停下，一只手伸进画面；颜色从指尖一点点铺向坡地。同一构图保留线稿与色彩两层，减少过渡时的画面跳动。通过后，再验证完整翻滚循环和首段副歌。

成片计划为 1920×1080、60 fps。镜头和遮罩按 60 fps 渲染，纸片角色刻意保留 12 fps 的手书节奏。

## 仓库与素材

- 计划公开的是代码、文档和可自由分享的占位素材，不包含原曲、歌词、参考手书帧或未公开美术。
- 原曲和工作图分别保存在本地的 `public/audio/`、`public/assets/`；`public/data/timeline.json` 是本地时间轴。首次使用时自行创建这些目录。
- 未来的公开模板使用独立的 `public/demo-assets/` 和 `public/data/timeline.example.json`，只放确认可分发的占位内容。

## 作品信息

参考曲目：《ローリンガール》，词曲 wowaka，歌声 初音未来。角色相关参考 [Piapro Character License](https://piapro.jp/license/pcl/summary)。角色许可不等同于使用词曲或录音的许可；发布使用的版本需另行核实。项目非官方，与原权利人无隶属关系。
