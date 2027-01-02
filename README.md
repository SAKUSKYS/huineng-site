# 汇能智能独立官网

项目协作　[SAKUSKY](https://github.com/SAKUSKYS) · [lidankkk](https://github.com/lidankkk)

**© 2026 SAKUSKY · 非商业许可**　[许可范围](LICENSE) · [非商业条款](LICENSES/HSL-NC-1.0.md) · [商业条款](LICENSES/HSL-Commercial-1.0.md) · [第三方声明](THIRD_PARTY_NOTICES.md)

自有代码及资料按 HSL-NC 1.0 授权个人学习、非商业研究和本地修改。商业使用、对外分发及生产部署须另行取得授权。第三方内容适用原许可。

独立运行所需的是带内置 SQLite 的 Node.js 24 或更新版本。已在 Node.js 24 和 26 上测试。无需 npm 安装、编译、Python、监控平台或外部数据库。首页、产品中心、解决方案、关于我们、联系我们均包含在项目内。

## 本地竖向视差长版

在 Windows 上双击 `本地预览.cmd`，打开 [本地官网](http://127.0.0.1:18788/)。如已在运行，直接访问即可。在终端按 Ctrl+C 可停止自己启动的进程。需要 Node.js 24 或更新版本，直接打开 HTML 文件无法启用所有功能。

首页使用浏览器原生滚动。输电塔转为结构线稿，接着三维光伏组件和储能柜依次装配，配电房与监测数据面板就位后可以切换大屏。继续下滚即可浏览六个工作界面、四类解决方案、四条产品线、安卓巡检、项目现场和五项项目服务。可以从顶部的「项目服务」直接进入工程展示，点击序号定位到具体环节。方案画面支持点击放大，按 Esc 返回。

- 手机竖屏下，`public/assets/story/viewport.js` 为各段视差共用同一个高度，地址栏伸缩不会重新分配滚动距离。旋转屏幕时重新布局。手机使用轻量三维渲染，小汇在首页使用静态图。若滑到设备区时三维仍在加载，本轮沿用预览图，离开该段再回来即可显示已就绪的模型。
- `public/assets/story/motion.js` 按窗口尺寸、滚动位置和动效偏好调度各个段落。`depth.js` 绘制塔架、导线、历史曲线和大屏分层。曲线取自数字园区自带的 `tour/energy.js` 历史回放，未接入实时数据。
- `public/assets/story/machines.js` 使用 `tour/models.js` 的三维模型。浏览器不支持 WebGL 时自动使用同一设备的预览图。屏幕高度不足时简化大屏转场。系统启用“减少动态效果”时，停用视差、自动轮播和三维运镜。
- `public/assets/story/collection.js` 控制产品展示。可用高度不足时保留手动切换。
- `workflow-scroll.js`、`scenarios.js` 与 `mobile-app.js` 分别控制六个工作界面、四类方案和手机巡检的滚动展示。局部放大与整屏使用同一份产品截图。
- `power-path.js` 在产品线与移动端之间分四段演示电表采集、网关上报、平台越限分析与手机告警。可拖动视角、点选阶段和暂停。短视口或减少动态效果时改用按钮切换。图中为流程示意，不读取现场数据。
- `delivery.js` 负责五项工程服务的分层示意。减少动态效果或窗口高度不足时，直接列出五项服务。

需要修改译文时请同时检查 `public/assets/story/words.js`。

这是独立的本地副本。表单和统计只写入本目录下的 `data/`。不含线上数据、管理密钥和 APK，在线体验仍指向原演示域名。服务器启动时载入静态文件，修改后需重启预览。

## 修改官网文案和图片

1. 用现有管理密钥登录 `/admin`，打开「内容管理」。先选页面，再搜索章节或筛选文案、图片。
2. 选择文案后可分别填写中文、英文、日文。留空沿用该语言的原文。图片可上传静态 JPG、PNG 或 WebP，每张不超过 5 MiB，最长边 8192 像素，总像素不超过 2400 万。建议沿用原图比例，上传前自行清除不希望公开的照片定位等元数据。
3. 对照当前官网和草稿预览，点「保存草稿」。所有页面共用一份草稿，访客只能看到已发布版本。点「发布到官网」后检查跨页变更清单，确认后新请求生效。其他编辑者已保存时，先复制自己要保留的文字，再重新读取。
4. 「撤销本项」返回上次保存的草稿。「恢复默认」将当前项还原为随代码交付的图片或所有语言的原文，保存并发布后生效。「放弃草稿」会丢弃所有页面的未发布修改。

编辑范围由 `lib/content-fields.mjs` 列出。编辑器不改链接、脚本、备案信息、动画参数、产品型号数据源或小汇的离线检索索引。发布内容由官网 Node 服务提供，离线 Wi-Fi 副本不随之更新。

升级前备份并保留 `DATA_DIR`（默认 `data/`）和 `admin-key.sha256` 或现有环境变量。文案、草稿和图片一起存入 `DATA_DIR/content.sqlite3`。若将数据目录设在代码目录外，后续部署需继续使用同一绝对路径。让宝塔把官网、`/media/site/`、`/admin` 和 `/api/` 转发到同一 Node 项目，不缓存页面和接口，上传请求体上限至少 5 MiB。更新程序后通过宝塔重启官网 Node 项目，日常发布文案或图片无需重启。

## 官网管理与访问统计

通过 HTTPS 打开 `/admin`。管理页面只接受 64 位随机密钥。登录后可按编号、联系方式或正文搜索留言，查看详情，标记已处理或恢复待处理，也可查看当天以及近 7、30、90 天的访问趋势和地域等分布。留言沿用原数据库。统计从启用后开始，后台访问不计入。

- 首次从源码部署时，在可信的本机执行 `node tools/create-admin-key.mjs <项目外的新文件绝对路径.txt>`。工具生成一个密钥文件及同名的 `.sha256` 文件，已有文件不会被覆盖。只把后者部署到官网项目根目录，改名为 `admin-key.sha256`，与 `server.mjs` 同级。原始密钥留在本机，禁止放入静态目录、环境变量、日志或 Git。
- 也可以用 `HN_ADMIN_KEY_SHA256` 指定 64 位十六进制摘要，其优先级高于文件。两者均未配置时，管理登录关闭。轮换密钥时，换用新文件名再次生成，更新服务器校验值并重启。重启会注销全部管理会话，单次登录最长 8 小时。
- 宝塔应转发整个官网到同一个 Node 进程，设置 `PUBLIC_ORIGIN=https://www.huinengkj.com`。保留请求的 Host 和 Origin，勿缓存 `/admin`、`/admin/*` 或 `/api/*`。数据库目录 `DATA_DIR` 需可写。升级前备份此目录及独立的密钥校验文件。
- 访问统计保存在 `DATA_DIR/traffic.sqlite3`，按北京时间汇总。浏览器随机标识用于估算独立访客，按设备类别、语言、来源域名、页面及大致地域归类。只记录标识摘要，统计库不写入原始 IP、完整 URL 或留言内容。新增访问时清理 90 个自然日以前的统计。访客可在常规页面底部的「访问统计设置」中关闭统计。浏览器启用 DNT 或 GPC 时跳过统计。
- 地域来自代理提供的 `CF-IPCountry`、`CF-Region`、`CF-IPCity`。使用 Cloudflare 代理时可开启 [Add visitor location headers](https://developers.cloudflare.com/rules/transform/managed-transforms/reference/)。只信任经受控代理进入的地域头，限制源站直连。未提供国家信息时记为「未知」。统计用于运营参考，不能用于授权或精确定位。

## 访客页面与语言

右上角可切换简体中文、英文和日文，语言保存在当前浏览器。公开页加载后地址栏显示根域名，当前页面、产品详情及预约类型保存在此标签页的浏览历史中。刷新与前进、后退可恢复对应页面。复制地址栏发给他人会打开首页。原有带文件名的外部链接仍能定向打开，图片内的中文和法定备案文字保留原文。后台入口独立，界面使用中文。

## 园区能源之旅

首页的「走进数字园区」打开 [园区能源之旅](public/tour.html)。启动官网后访问 `/tour.html`，沿页面向下滚动，可从园区进入配电房、查看柜内仪表、切换回路、回放曲线和浏览移动端。支持键盘翻页与减少动态效果，无 WebGL 2 时使用同一批模型的静态视图。

体验页只读。配电和储能使用仿真网关的历史快照，光伏使用网关模型回放。时间、单位与取样口径见 `public/assets/tour/record.js` 和 `energy.js`。页面不读取客户站数据，也不下发指令。

运行官网无需编译。更新模型时，把 `huineng-site`、`huineng-platform`、`huineng-models` 放在同一父目录，在平台仓执行 `npm ci`，回到官网仓执行 `node tools/build-tour.mjs`，再运行 `npm test` 和 `node tools/check-tour.mjs`。后者默认使用本机 Edge。联调环境可将已装依赖的完整平台根目录作为两个工具的首个参数。

## Android 下载

官网导航中的「App 下载」指向 [下载页](public/download.html)。所有客户共用安装包，站点码由管理员单独提供。未配置下载时显示「联系试用」。

上线前请核对正式版签名、证书指纹和包名。安装包放在静态目录之外，按下表设置环境变量，重启服务。

| 变量 | 取值 |
| --- | --- |
| `ANDROID_APK_PATH` | 已验签安装包的绝对路径 |
| `ANDROID_APK_VERSION` | 与安装包一致的三段数字版本 |
| `ANDROID_APK_SHA256` | 从可信构建记录取得的 64 位十六进制摘要 |

启动时检查文件头、大小（最多 128 MiB）和摘要，校验失败将中止启动。摘要无法代替 Android 签名验证。不要将调试包、签名密钥、站点清单或站点码提交到官网仓库。上线前试下载 `/api/downloads/android` 中的地址，核对文件摘要。撤下下载时一并移除三项配置。

## 先试运行

解压后，在包含 `package.json` 的目录执行以下命令。

```sh
node -v
node -e "require('node:sqlite')"
npm test
npm start
```

也可直接运行 `node server.mjs`。本机访问 [首页](http://127.0.0.1:3000/) 和 [健康检查](http://127.0.0.1:3000/api/health)。按 Ctrl+C 停止试运行，再用面板或 systemd 托管，二者选一。

页面和图片在启动时读入内存，修改 `public/` 后重启进程即可。旧项目的官网和留言库不会受到影响。包内没有测试留言和旧站数据。独立官网不显示开发电脑上的综合站链接。

## 维护小汇

五个页面共用小汇，问题和原文检索在访客浏览器中处理。对话仅保存在当前标签页的 sessionStorage 中，不会提交到留言库。访客需要联系业务人员时，仍通过联系我们页的表单提交。

首页轮播、产品详情和小汇共用 public/assets/img/screens/ 下的 1440 × 900 PNG 截图。配电、光伏和储能分别提供三维看板及监控页面，园区提供用能分析。更换时使用隔离站点的网关数据，检查曲线是否加载完成，并排除账号、客户和现场信息。

修改网页文案、产品目录或首页轮播后，在项目根目录运行以下命令，连同更新后的 `public/assets/js/knowledge.js` 和 `public/assets/img/screens/` 一起提交。

```sh
node tools/build-knowledge.cjs
npm test
```

测试会检查索引和大屏是否与页面同步。新增或移除产品时，还要核对 `assistant.js` 中的推荐、快捷问题、手持展示和 `answer.js` 中的回答规则。发布前在浏览器检查“问小汇”、搜索原文和手持大屏放大。

`public/assets/js/robot-3d.js` 定义三维模型，`mascot.js` 管理姿态、手持内容和画布。浏览器不支持 WebGL 2 或用户开启减少动态效果时，改用 `public/assets/img/assistant/` 的同款 WebP。修改模型后同步更新这些预渲染图。用 512 × 640 画布初始化 `HNRobot3D.create(canvas)`，调用返回的渲染函数并传入文件名对应的姿态名，在同一帧导出画布即可。平板内容和网关正面由页面单独叠加。

## 用服务器面板部署

| 面板项 | 填写内容 |
|---|---|
| 项目目录 | 解压后含 `package.json` 的目录 |
| Node.js 版本 | 24 或 26，须含 `node:sqlite` |
| 入口文件 | `server.mjs` |
| 启动命令 | `npm start` 或 `node server.mjs` |
| 构建命令 | 留空 |
| 进程数量 | 1 |
| 域名 | `www.huinengkj.com` |
| 同机反向代理 | `http://127.0.0.1:3000`，保留 Host，代理所有路径及查询参数 |
| 公开地址 | `https://www.huinengkj.com` |

在面板为网站设置证书和反向代理。整站都要转发，包括 `/api/inquiries`。不要将整个项目目录设为静态网站根目录。这样能避免数据库、配置或私有脚本被直接下载。已用面板托管时，无需再安装下面的 systemd 服务。

| 环境变量 | 默认值 | 用途 |
|---|---|---|
| `HOST` | `127.0.0.1` | 供同主机反向代理访问。若面板将应用放在隔离容器内，设置为 `0.0.0.0` 并仅向代理网络提供端口 |
| `PORT` | `3000` | 修改后同步修改代理端口 |
| `DATA_DIR` | 项目下的 `data` | 正式服务器建议使用项目目录以外的绝对路径，容器需挂持久卷。运行用户须有写权限 |
| `PUBLIC_ORIGIN` | 按请求 Host 验证 | 正式环境建议填 `https://www.huinengkj.com`。启用后须用该地址提交表单，本地地址仅供预览 |

## Linux 使用 systemd

以下示例适合以 systemd 托管的 Linux。以管理员权限将项目放到 `/opt/huineng-website`，确认该路径直接包含 `server.mjs`。配置中的 Node 路径须与服务器实际安装位置一致，并可供服务用户运行。

```sh
cd /opt/huineng-website
command -v node
node -v
# 首次部署且尚无专用用户时执行
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin huineng-web
sudo install -m 0644 deploy/huineng-website.service /etc/systemd/system/huineng-website.service
# 若上面显示的 Node 路径不同，先在服务文件中改 ExecStart
sudo systemctl daemon-reload
sudo systemctl enable --now huineng-website
sudo systemctl status huineng-website --no-pager
curl -fsS http://127.0.0.1:3000/api/health
```

服务文件使用独立目录 `/var/lib/huineng-website`，由 systemd 创建并授权。上线后替换程序文件，保留该目录，再执行 `sudo systemctl restart huineng-website`。排错使用 `sudo journalctl -u huineng-website -n 80 --no-pager`。

[反向代理配置](deploy/nginx.conf)适用于同一主机。先修改证书路径，再放进 Nginx 配置。验证 `sudo nginx -t` 成功后执行 `sudo systemctl reload nginx`。HTTPS 源站须安装匹配 www 域名的有效证书，使用 Cloudflare 代理时可按 [Full (strict) 要求](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/) 配置。若域名下另有服务，切换全区模式前也要核对其证书。

## Cloudflare 根域名跳转

1. 在 DNS 中先确保 `www` 独立指向可用的官网源站，例如 A 记录指向服务器公网 IPv4。先确认 `https://www.huinengkj.com` 能正常打开。若 `www` 是指向根域名的 CNAME，请保留根记录的真实源站地址，或先让 `www` 独立解析。
2. 根域名 `@` 必须有橙云代理记录。已有正常网站记录时保留其目标。如果根域名只用于跳转、没有现有记录且没有其他服务依赖其地址，可用 A 记录 `@` 指向 `192.0.2.1` 并开启代理。保留已有的邮件和域名验证记录。
3. 在 `huinengkj.com` 的「规则 → 概述 → 创建规则 → 重定向规则」选择通配符模式，按下表填写并部署。检查旧规则或源站没有从 www 跳回根域名。

| 配置项 | 值 |
|---|---|
| 请求 URL | `http*://huinengkj.com/*` |
| 目标 URL | `https://www.huinengkj.com/${2}` |
| 保留查询字符串 | 开启 |
| 状态码 | 先用 302 验证，再改 301 |

第一个星号匹配协议差异，路径使用第二个占位符。可用两条命令检查 `Location` 是否均为 `https://www.huinengkj.com/contact.html?subject=software-demo`。

```sh
curl -I 'http://huinengkj.com/contact.html?subject=software-demo'
curl -I 'https://huinengkj.com/contact.html?subject=software-demo'
```

参考 [Cloudflare 根域名转 WWW 示例](https://developers.cloudflare.com/rules/url-forwarding/examples/redirect-root-to-www/) 和 [跳转专用 DNS 记录](https://developers.cloudflare.com/fundamentals/manage-domains/redirect-domain/)。

## 查看官网留言

表单向本站 `POST /api/inquiries` 提交，保存到 `DATA_DIR/inquiries.sqlite3`。同内容 5 分钟内返回同一编号，同一电话或微信号 10 分钟内最多 5 条不同留言。可用下方命令行工具管理，或以管理密钥登录官网后台查看和处理。公开表单无读取权限。不会自动发送邮件或同步至旧平台。

普通运行时，在相同目录和相同环境变量下执行以下命令。将「留言编号」替换为列表中的实际编号。

```sh
node inbox.mjs list --pending
node inbox.mjs list --search 光伏
node inbox.mjs show 留言编号
node inbox.mjs done 留言编号
node inbox.mjs reopen 留言编号
```

按随包的 systemd 配置运行时，按下例指定相同账号和数据库目录。

```sh
sudo -u huineng-web env DATA_DIR=/var/lib/huineng-website /usr/bin/node /opt/huineng-website/inbox.mjs list --pending
```

更新前请备份留言库。可在停止写入后备份整个数据目录，保存在网站目录以外。首次上线后用实际域名提交一条测试留言，再按回执编号核对入库。页面沿用原站公开的邮箱 `inifo@huinengkj.com`，请在正式对外发布前核实。

五个页面的页脚均包含 [浙ICP备2026111753号-2](https://beian.miit.gov.cn/) 和 [浙公网安备33038202005207号](https://beian.mps.gov.cn/#/query/webSearch?code=33038202005207)。公安备案图标随站点部署，来源为[中国政府网](https://www.gov.cn/images/2018guohui03.png)。
