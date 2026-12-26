# STARDUST — Gravity of the Universe（星尘引力）

**Original project by Soo Wai Lun · © 2026**  
[Original GitHub repository](https://github.com/waylone123/star-dust)

## License / 使用许可

This project is source-available under the [STARDUST Source-Available Attribution License](LICENSE). Study and modify the original project material freely under its terms; published derivative games must retain visible author credit and the project link. Unchanged republication is restricted. Third-party dependencies retain their own licenses.

允许学习、参考和修改；公开发布衍生版时，必须在主菜单或易于找到的 Credits 页面清晰保留原作者及项目链接。禁止未经许可原样重新发布（平台条款及法律允许的行为除外）。

Vite + TypeScript + Three.js（WebGL2）。粒子位置与速度在 GPU 上用浮点纹理 ping-pong 计算。

## 直接玩
双击 `dist/index.html`（单文件，无外部资源）。需要支持 WebGL2 与浮点渲染目标的浏览器。
如果直接打开文件时设置/最高分没有保存，请改用下面的本地服务器方式。

## 本地运行
    npm install
    npm run dev        # 开发模式
    npm run build      # 类型检查 + 生成 dist/index.html
    npm run preview    # 预览构建结果

## 部署
`dist/index.html` 是完整游戏，任何静态托管都可以：
- Vercel / Netlify / Cloudflare Pages：构建命令 `npm run build`，输出目录 `dist`
- GitHub Pages：把 `dist/index.html` 放到发布分支或 `docs/`
- 自有服务器：上传这一个文件即可

## 操作
鼠标移动：引导核心 · 左键按住：引力，松开：脉冲 · 右键：斥力 · 空格：跃迁
Q/E、1–7：阵型 · R：终极技能 · 滚轮：镜头 · Esc/P：暂停 · F：全屏 · H：隐藏界面 · `：性能面板
触屏：拖动移动，长按引力，虚拟按钮（斥力/跃迁/终极/阵型），双指缩放。

## 代码结构
    src/shaders.ts  粒子物理与 19 种阵型、天体、背景、后期
    src/gfx.ts      渲染器、GPU 模拟、实例化天体、Bloom
    src/game.ts     玩法、敌人、Boss、技能、沙盒
    src/data.ts     进化阶段、37 个升级、设置与记录
    src/ui.ts  src/main.ts  src/audio.ts  src/style.css
    scripts/        自动化测试与录像脚本（Python + Playwright）

## v2 玩法（在原需求之上）
- **1–7 = 招式**：切换阵型同时放招（聚核、引潮、环斩、突刺、震荡、镜盾、坍缩），各自冷却；再按一次当前数字可重放。
- **连携**：3 秒内接不同招式，伤害递增（最高 ×2）。
- **精英破盾**：头顶数字 = 需要按的招式，破盾返还冷却并掉落金色星尘。
- **超载**：连击 25 以上触发（有间隔），冷却加快、伤害 +50%。
- **辨识度**：白色生命环 +“你”标记、敌人红色框、鼠标指引线、屏幕边缘箭头、背景坐标点。
- 升级选择改为 2、3 级后每两级一次，后期镜头拉得更近。

## 测试结果
环境：Linux 云容器，2 核，约 7 GB 内存，**无独立显卡**；Chromium 159 + llvmpipe（CPU 软件渲染），1280×720。

| 画质 | 粒子数 | 每帧耗时（软件渲染） |
|---|---|---|
| Low | 5,184 | 85.5 ms |
| Medium | 20,736 | 103.0 ms |
| High | 50,176 | 111.1 ms |
| Ultra | 102,400 | 137.5 ms |

这些数字只说明软件渲染下的相对开销，**不代表真实显卡上的帧率；60 FPS 目标尚未在真实硬件上验证**。按 ` 键可看实际 FPS。

- 游戏逻辑：30 分钟模拟生存局平均 0.050 ms/tick，实体峰值 346
- 60 次模式切换后 JS 堆 4.5 → 4.9 MB，几何体 7、纹理 11 保持不变
- 浏览器验收 33/33 通过（本地 HTTP），控制台无错误
- 37 个升级逐一对比测试，均改变了游戏状态（证明生效，不代表数值已调平衡）
- 触控：模拟触屏通过移动、长按、按钮、双指缩放

复现：`npm run build`，`pip install playwright && playwright install chromium`，
`python3 -m http.server 8765 -d dist`，然后 `SD_URL=http://localhost:8765/index.html python3 scripts/modes.py`
（另有 `bot.py`、`upgrades.py`、`perf.py`、`video.py`、`shots.py`；部分脚本把截图写到 `/home/claude/shots/`，在其他机器上请改路径）。

## 已知限制
- 单局时长未经真人试玩：v2 的自动机器人 4 局赢 2 局，通关约 15–17 分钟，真人 15–25 分钟只是估计；难度需要实际试玩再调。
- 未在实体手机上测试；音效为程序化合成，测试环境无法试听。
- 碰撞检测为直接遍历（实体数量小），没有做空间索引。
- 视觉粒子受引力中心、流场和冲击波影响，粒子之间没有 N 体引力。
- 死亡动画是核心淡出 + 粒子解体，没有单独的“裂纹”效果。
- 存档使用 LocalStorage，没有用 IndexedDB。
- 截图和性能表来自 v1；`media/demo.mp4` 也是 v1 画面，它是真实游戏由脚本操控、逐帧渲染后合成的（无声），不是实时录屏。
