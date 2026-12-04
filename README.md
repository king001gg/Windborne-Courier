警告：纯属粗制滥造。这个仓库我一行代码都没读过。——Jacob

# Petalwake

**风之信使**

*一把扫帚，一座岛，一阵好风。*

Petalwake 是一款小巧的浏览器游戏：贴着草甸、海崖与开阔水面低空疾飞，还有你身后空气的动静。
扫帚会模拟地拖出一对尾涡，整个世界都会对它们作出反应：花瓣被卷起、被带走，草被压伏，
海水被撕成飞沫；你飞得越快，掠过的花剩下的花瓣就越少。

岛上有人居住。云雀港（Larkhaven）是南岸的一座港口小镇，约有一百栋手工建模的建筑；
凯恩威克（Cairnwick）是北面崖上的村庄；草甸之间散布着农场、磨坊和一座信标塔。四分之一的建筑
都有可以降落的高处：塔楼回廊、屋顶平台、灯塔的走道。降落在那里，交出你携带的包裹，再接下一单。

**试玩：<https://petalwake.non.io/v2>**（需要支持 WebGL2 的桌面浏览器；首次加载需下载整岛场景资源）。
**本仓库的 GitHub Pages 部署：<https://king001gg.github.io/Windborne-Courier/>**
带城镇之前的第一个版本仍在 <https://petalwake.non.io>。

![疾驰过草甸，花瓣被卷进尾涡](screenshots/meadow_wake.jpg)

<p>
  <img src="screenshots/island.jpg" width="49%" alt="从海上望去的岛屿">
  <img src="screenshots/sea_spray.jpg" width="49%" alt="扫帚身后被撕起的水沫">
  <img src="screenshots/fjord_waterfall.jpg" width="49%" alt="峡湾与它的瀑布">
  <img src="screenshots/meadow_track.jpg" width="49%" alt="同一路线飞了三遍、三种速度：飞得越快，花瓣掉得越多">
  <img src="screenshots/lighthouse.jpg" width="49%" alt="立在海蚀柱上的灯塔">
  <img src="screenshots/stone_circle.jpg" width="49%" alt="草甸中的立石">
</p>

![从海上望去的云雀港](screenshots/larkhaven_harbour.jpg)

<p>
  <img src="screenshots/larkhaven_square.jpg" width="49%" alt="云雀港的集市广场">
  <img src="screenshots/larkhaven_above.jpg" width="49%" alt="广场、带围墙的果园，以及山丘上的王冠">
  <img src="screenshots/landing_approach.jpg" width="49%" alt="正在进场，准备降落在灯火通明的观星者之塔回廊上">
  <img src="screenshots/landing_landed.jpg" width="49%" alt="降落在集市广场上空的信使公会">
  <img src="screenshots/delivery_beacon.jpg" width="49%" alt="包裹目标塔楼上空的金色光芒">
  <img src="screenshots/kickflip.jpg" width="49%" alt="沿着码头来一个踢翻（kickflip）">
  <img src="screenshots/cairnwick.jpg" width="49%" alt="北面崖上的村庄凯恩威克">
  <img src="screenshots/farmstead.jpg" width="49%" alt="草甸远处的农场与果园">
  <img src="screenshots/place_kettle_pools.jpg" width="49%" alt="壶潭（Kettle Pools），十二处隐秘之地之一">
  <img src="screenshots/shore_crabs.jpg" width="49%" alt="南面沙滩上的螃蟹">
</p>

## 操作

| | |
|---|---|
| <kbd>W</kbd> <kbd>S</kbd> 或 <kbd>↑</kbd> <kbd>↓</kbd> | 俯冲、爬升 |
| <kbd>A</kbd> <kbd>D</kbd> 或 <kbd>←</kbd> <kbd>→</kbd> | 侧倾 |
| <kbd>Shift</kbd> | 乘风（加速） |
| <kbd>Space</kbd> | 放缓（刹车） |
| <kbd>Space</kbd> <kbd>Space</kbd> | 附近有降落点亮起时降落；再按一次 <kbd>Space</kbd> 起飞 |
| <kbd>E</kbd> | 在降落点或低空慢速时下地走路；步行时骑上扫帚 |
| 步行 | <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 走动，<kbd>Shift</kbd> 跑，<kbd>Space</kbd> 跳，鼠标看，按住 <kbd>Alt</kbd> 自由环视，<kbd>E</kbd> 骑上扫帚 |
| <kbd>Q</kbd> | 踢翻（kickflip），接住十颗风之种子后可用 |
| <kbd>J</kbd> | 已寻获宝物的日志 |
| 鼠标 | 点击视野即可用它驾驶；左键加速，右键刹车 |
| <kbd>C</kbd> | 摄像机：追尾、低机位、远机位 |
| <kbd>Alt</kbd> | 按住自由环视（飞行与步行通用）；飞行时松开回到追尾 |
| <kbd>I</kbd> | 反转俯仰 |
| <kbd>P</kbd> | 隐藏 HUD |
| <kbd>F</kbd> | 拍照，把当前画面保存为 PNG（HUD 不会出现在照片里） |
| <kbd>M</kbd> | 放大/收起地图 |
| <kbd>N</kbd> | 静音 |
| 手柄 | 左摇杆驾驶/走动，右扳机或 A 键加速，左扳机或 B 键刹车/跳，X 踢翻，Y 下地/骑上，右摇杆看（步行） |

游戏没有失败。俯冲会自动改平，落地弹跳一下；墙壁会把你推开；飞得太远时，风会把你吹回家。
发光的风之种子散落在岛上最好的航线上，接住一颗就能补上一截疾风。

永远只有一个待送的包裹。目标塔楼上空悬着一道金光，罗盘指向那里：有时只是在小镇里跳一跳，
有时要飞到岛的另一端。海岸与丘陵之间藏着十二处隐秘之地，每处都有自己的植物和一件宝物；
日志会为尚未找到的地方保留提示。到了岸边，礁石上结满藤壶，你经过时螃蟹会四散奔逃。

## 两种玩法

标题界面提供三个入口：

- **信使生涯**：章节式闯关。序章至第五章，共 12 条主线与 5 个章节挑战；每关有星级、计时与结算，可按推荐章节继续。
- **自由探索**：整座岛从一开局开放，保留无限配送、风种、宝物与日志，没有任何章节门禁。
- **自由选关**：所有已制作的主线和挑战都可直接进入，无需先完成前置章节；相关空域同步开放，历史最佳成绩照常保留。

信使生涯的章节进度独立保存；日志、宝物与踢翻解锁在两个模式之间共享。

游戏中按 `Esc` 打开暂停菜单，可以随时进入“自由选关”。任务进行中浏览其他关卡时，点击“返回当前关卡”或按 `Esc` 可恢复原任务；点击另一关的“起飞”才会切换任务。
“重玩当前关”会重置本局时间、目标、风种和检查点，保留历史星级与最佳成绩。
暂停菜单和选关界面的“重置全部进度”需二次确认，确认后清空关卡成绩并回到第一关简报；日志、宝物、踢翻解锁及自由探索位置不会删除。

## 落地走路

降落在降落点，或者低空慢速贴近地面时按 `E`，她会从扫帚上下来。步行时可以沿着街道、屋顶、
草甸和海滩走；站立模型自带扫帚，所以按 `E` 随时都能在原地骑回去继续飞。

步行使用第三人称镜头：`WASD` 走动、`Shift` 跑、`Space` 跳、鼠标/右摇杆看。地形与屋顶高度、
建筑、树木和巨石都会挡住去路；走进深水、爬上过陡的山坡则会被拦住。任务进行中不会下地，
自由探索与信使生涯的任务间隙都可以。

站立模型本身没有骨骼，走路动作是在顶点着色器里做的：大腿从髋部前后摆、膝盖在脚向前时弯曲、
空闲的右臂反向摆动，再加上身体的起伏、侧摆和前倾；步频由实际地面速度与步幅绑定，跑动时加快。
背包和扫帚用弹簧阻尼做次级滞后/晃动；花草会按地形法线生长，并在她周围向两侧拨开；下坡时脚踝也会按横向坡面做贴地修正。

## 在本地运行

没有构建步骤：页面直接从 `src/` 加载 ES 模块。

```bash
python3 tools/serve.py
```

然后打开 <http://localhost:6280>。任何静态文件服务器都可以（必须通过 HTTP 提供；直接从磁盘
打开 `index.html` 无法加载模块）。

URL 参数：`?q=low|medium|high` 设置草甸密度，`?dpr=1.5` 设置像素比，`?noscale` 关闭自动
分辨率缩放，`?play` 跳过标题画面。

只在 Chrome 中开发和验证过。

## GitHub Pages 加载优化

GitHub Pages 默认从站点自身加载资源，使用其已有的压缩与浏览器缓存。遇到连接失败、HTTP 错误、
下载断流或长时间没有收到新数据时，自动尝试 raw GitHub，并在本次页面访问中优先复用成功的线路。
资源下载最多并发 4 个，排队时间不计入请求超时；Pages 响应头和下载空闲等待上限均为 60 秒，
持续有数据传输的慢下载没有固定总时限。备用 raw 线路不可达时会暂避 60 秒；Pages 的临时错误仍会
自动重试最多两次，并在界面显示当前重试文件。最终失败后可点击“重新加载”，无需手动清空浏览器缓存。
二进制资源使用 512 KiB 的 HTTP Range 分块，并显示当前文件的下载进度；后续块断线时只重试该块，
不会丢弃已经下载的部分。各块校验范围、长度和 ETag，避免版本混用；不支持 Range 的服务器自动使用完整响应。
城镇和启动模型也预先生成带 SHA-256 登记的 gzip 包，再对压缩包分块下载，避免 Range 绕过动态 gzip 后流量增加。
这 9 个文件从原始 **99.72 MB 降为 48.36 MB**；其中港口城镇从 49.24 MB 降为 21.46 MB。
浏览器解压后校验原始长度和哈希，缺少解压 API、压缩文件缺失或损坏时才回退原始 bin/glb。
重新生成模型或城镇时，对应 JSON 登记会被生成工具重写；之后重新执行优化命令即可登记新压缩包。
`?rawassets` 可以反向优先尝试 raw，仍保留 Pages 回退。本地开发和自定义域名默认不改写资源线路。

地形使用无损的行差分、zigzag、字节重排和 gzip，保留全部 4096 × 4096 个 uint16 高度值。
当前原始数据为 33,554,432 字节，普通 gzip 约 20 MB，优化文件为 **9,230,340 字节，减少约 54% 的地形传输量**
（相对普通 gzip；不代表整站提速比例）。浏览器会检查格式、尺寸和可用时的 SHA-256；缺少解压 API、
压缩文件缺失或校验失败时自动读取原始 `height.u16`。字体样式异步加载，three.js 的关键模块提前预加载。

重新烘焙地形或适配城镇后，运行以下命令更新压缩文件和 `meta.json`（需要 Node.js 20+，无需安装依赖）：

```bash
npm run optimize:assets
npm test
```

将生成的 `assets/terrain/height.<hash>.gz`、更新后的 `assets/terrain/meta.json` 和代码一起提交即可，
仍可使用 GitHub Pages 的“从 main 分支根目录部署”，无需新增 Actions 构建。
地形和城镇工具重写高度数据时会清除旧的压缩登记，避免错误地加载旧地形；未重新优化时仍可使用原始文件。

## 工作原理

全部是原生 JavaScript，基于 [three.js](https://threejs.org) r187（WebGL2），几乎一切都用
自定义着色器。

- **尾涡**（[src/fx/vortex.js](src/fx/vortex.js)）。扫帚身后铺下一圈 256 个横截面，每个横截面
  都包含一对反向旋转的涡核。涡核彼此驱动，也受地面之下的镜像驱动，因此这对涡核先下沉，再沿着
  地面向两侧跑开；它们随时间变粗、变弱，随风漂移，并且脱落得不平稳，所以没有两段尾迹是一样的。
  这个环在扫帚处收得很紧，向后逐渐张开。
- **尾涡的作用。** 粒子（花瓣、树叶、水沫、砂砾）在 CPU 上采样涡旋
  （[src/fx/particles.js](src/fx/particles.js)、[src/fx/windfx.js](src/fx/windfx.js)）。同一条
  尾迹还作为一条带状物画进两张俯视地图：一张滚动场，草、花、树和水读取它来倾斜、摇摆和泛起白沫
  （[src/fx/wake.js](src/fx/wake.js)）；另一张是全岛范围的落瓣图，记录每个地点掉了多少花瓣
  （[src/fx/strip.js](src/fx/strip.js)）。
- **草甸**（[src/world/meadow.js](src/world/meadow.js)）。草和花在摄像机周围的 GPU 上放置。
  花构成一片连续的原野，随距离按等级稀疏，并随着上面那张图逐渐填满而一片片掉瓣。
- **岛屿**（[src/world/terrain.js](src/world/terrain.js)、
  [tools/terrain/bake.py](tools/terrain/bake.py)）。一个 6 公里的方形高度场，每边 4096 个采样，
  离线烘焙：分层海崖、一道峡湾、液滴侵蚀、一条河及其瀑布、花丛带，以及光照与阴影贴图。
  用 CDLOD 四叉树绘制，并以随机纹理采样掩盖平铺感。
- **海、河与天空**（[src/world/water.js](src/world/water.js)、
  [src/world/river.js](src/world/river.js)、[src/world/clouds.js](src/world/clouds.js)）。Gerstner
  涌浪，带岸边碎浪与反射；光线步进的云在加载时烘焙进天空纹理。
- **城镇**（[src/world/town.js](src/world/town.js)、[tools/town](tools/town)）。每栋建筑都是一个
  简短的 Python 脚本，用一小套零件在 Blender 里建模（带真实开口的墙、阶梯式屋顶、回廊、烟囱、
  招牌）：见 [tools/town/README.md](tools/town/README.md)。布局脚本把它们安放在手绘的街道旁，
  地形随之被挖填（码头、港池、防波堤），整片地块再被压进量化的分块中，带三级细节、每座城镇一张
  烘焙的太阳阴影图，以及用于碰撞的高度网格。
- **差事**（[src/game](src/game)）。降落点、进近与下帚、递送，以及踢翻（kickflip）。
- **信使生涯**（[src/game/campaign.js](src/game/campaign.js)、[src/missions](src/missions)）。章节、航线、星级、结算、检查点、区域风墙与存档；自由探索仍走原来的无限配送循环。
- **小地图与航线**（[src/ui/minimap.js](src/ui/minimap.js)）。整岛高度场烘焙成俯视海图，放在右上角委托文字下方，显示玩家朝向、城镇、当前目标与任务航线；自由探索时显示快递目标与最近风种。按 `M` 放大为暂停的大地图，按 `M`/`Esc` 收起；按 `P` 隐藏 HUD 时小地图一并隐藏。
- **落地走路**（[src/player/walk.js](src/player/walk.js)、[src/player/walkcamera.js](src/player/walkcamera.js)、[src/player/spring.js](src/player/spring.js)）。第三人称角色控制器：地形/屋顶/码头的合成高度、台阶与坡面、道具碰撞、跳跃、步行相机与原地骑回；站立模型自带扫帚，腿/膝盖/手臂的步态由顶点着色器程序化驱动，背包与扫帚的滞后/晃动由弹簧阻尼驱动；花草按地形法线生长，并在她周围分开。
- **隐秘之地与岸边生灵**（[src/world/places.js](src/world/places.js)、
  [src/world/shore.js](src/world/shore.js)）。十二处布置好的隐秘之地，各有一件宝物；沿岸有藤壶、
  海草和螃蟹。
- **飞行与摄像机**（[src/player/flight.js](src/player/flight.js)、
  [src/player/camera.js](src/player/camera.js)）。一个为贴地掠行调校的街机模型；追尾镜头在你减速
  时拉近，冲刺时拉远。按住 `Alt` 时鼠标脱离驾驶、改为绕着她自由环视，松开后镜头缓回追尾；
  步行时同样可以按住 `Alt` 环视，此时移动方向保持按下前的朝向，松开后恢复为镜头相对移动。
- **拍照**（[src/game/photo.js](src/game/photo.js)）。按 `F` 把当前画面保存为带时间戳的 PNG：
  快门白闪、HUD 短暂退场；照片只包含 3D 画面（HUD 在网页层，本来就不会被截进去）。`C` 仍然
  只负责切换镜头。
- **画面**（[src/core/pipeline.js](src/core/pipeline.js)）。HDR 与 MSAA，摄像机运动模糊（骑手与
  粒子保持清晰，绘制在上层），泛光，神光，一次镜头光晕处理，以及色调映射。
- **声音**（[src/audio/audio.js](src/audio/audio.js)）。在浏览器中合成；没有音频文件。

## 目录结构

```
index.html          页面、标题画面与 HUD
src/                游戏本体
  core/             共享 uniform、帧管线
  world/            地形、草甸、水、河流、天空、云、道具、种子、城镇、地点、岸边
  player/           飞行模型、摄像机、输入、骑手
  game/             降落、递送、踢翻、信使生涯
  missions/         闯关任务、章节与区域数据
  ui/               日志、任务书、简报、结算与小地图
  fx/               尾涡、尾迹地图、粒子、风效
  shaders/          所有材质共用的 GLSL
  audio/            程序化声音
assets/             游戏加载的内容：烘焙地形、模型、纹理
vendor/three/       three.js r187，未作修改地从 npm 包复制
tools/
  serve.py          开发服务器（无缓存，可选帧捕获）
  terrain/bake.py   构建 assets/terrain 中的全部内容
  town/             建筑套件、每栋建筑一个脚本、布局、地形适配、打包
  shore/            构建贝壳、海草、巨石与螃蟹的小套件
  places/           布置隐秘之地
  gen/              来自 fal 与 Meshy 的概念图、模型与材质
  blender/          把生成的网格转成游戏资源
screenshots/
```

## 重建岛屿

世界定义在 `tools/terrain/bake.py` 里；要改就改那里，不要改游戏代码。

```bash
python3 -m venv tools/.venv
tools/.venv/bin/pip install -r tools/requirements.txt
tools/.venv/bin/python tools/terrain/bake.py 4096 --keep-props
```

一次烘焙要一分多钟。`--keep-props` 保留树木、石块与巨石的原有位置；去掉它就会重新散布。

## 重建城镇

建筑与街道设施由 `tools/town/buildings` 和 `tools/town/props` 里的脚本建模，在 Blender（5.2）
中运行：

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b -P tools/town/make.py -- h_inn --render --blend
```

这会把游戏使用的网格写到 `art/town/build`，另有一张预览图和一份可打开的 `.blend` 文件。
`tools/town/layout.py` 规定每样东西站在哪里。改动其中任一之后：

```bash
tools/town/build.sh
```

它会规划地块、适配地面并打包 `assets/town`。`MODELS=1 tools/town/build.sh` 会先用 Blender 跑一遍
所有建筑脚本（几分钟）；全新克隆的仓库需要跑一次，因为 `art/` 不在仓库里。适配地面总是从未经
改动的那次岛屿烘焙开始，它保存在 `art/terrain_base`；在全新克隆的仓库上，请先烘焙岛屿（见上），
这样它复制到的那份才是干净的。

## 重新生成美术资源

骑手、树木与石块，以及隐秘之地的各个部件都是生成的，而非手工建模：概念图来自 fal
（`nano-banana-pro`），网格来自 Meshy（`meshy-7.1`，图生 3D），地面与岩石材质来自 fal
（`patina`），随后清理、做风力权重，并用 Blender 脚本导出。`tools/gen` 中的脚本从环境变量读取
`FAL_KEY` 与 `MESHY_API_KEY`。它们的原始输出写到 `art/`，不在本仓库中（约 250 MB）；处理后的
结果放在 `assets/`，那是在仓库里的。

## 许可证与致谢

Petalwake 以 MIT 许可证发布：见 [LICENSE](LICENSE)。

- [three.js](https://threejs.org) r187，MIT。见 [vendor/three/LICENSE](vendor/three/LICENSE)。
  它捆绑了 meshoptimizer 解码器（MIT，Arseny Kapoulkine）。
- Fraunces 与 Karla，从 Google Fonts 加载，SIL Open Font License。
- 模型与材质由 [Meshy](https://www.meshy.ai) 和 [fal](https://fal.ai) 生成。

## 它是如何做出来的

Petalwake 用一天时间、借助 [Claude Code](https://claude.com/claude-code)（Claude Fable 5.2）做成，
起点是一份简短的说明和一段用于定调性的参考视频，随后又根据几轮试玩笔记调校。城镇、递送、隐秘
之地与岸边生灵是第二天加上的，建筑由几个助手智能体两两并行建模。代码、着色器、地形烘焙与资源
管线由模型编写；美术资源用上面列出的服务生成，建筑除外——建筑是用代码建模的。
