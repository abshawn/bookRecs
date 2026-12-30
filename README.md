# 荐书 BookRecs

**把一本好书推荐给具体的人，留下属于你们的读书故事。**

[![在线体验](https://img.shields.io/badge/在线体验-BookRecs-8E3A2E?style=for-the-badge)](https://abshawn.github.io/bookRecs/)
[![License: MIT](https://img.shields.io/badge/License-MIT-A37A32.svg)](./LICENSE)
![React](https://img.shields.io/badge/React-18-1F1E1B.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5-1F1E1B.svg)

**[立即体验 → abshawn.github.io/bookRecs](https://abshawn.github.io/bookRecs/)** · 免费、开源、无需注册，手机和电脑都能使用。

<p align="center">
  <a href="https://abshawn.github.io/bookRecs/"><img src="./docs/images/recommendation-demo.jpg" alt="BookRecs 荐书卡示例：书封、推荐理由、思考题和二维码" width="360"></a>
</p>
<p align="center"><sub>实际网页生成的示例荐书卡（示例文案，并非真实用户档案）。</sub></p>

## 为什么做 BookRecs

我们读过很多书，但真正值得留下的，可能不是一本书的评分，而是**在某个时间，为什么想把它推荐给某个人**。

给孩子推荐一本历史书，给朋友推荐一本走出困境的书，或者把一本书送给十年后的自己。同一本书，在人生的不同阶段，推荐理由也可能完全不同。

BookRecs 不是 AI 自动荐书，也不试图建立另一个图书数据库。它只做一件事：帮助你把真实的推荐理由变成一张好看的荐书卡，并留在自己的档案里。

## 三步完成一次荐书

1. **说出你想推荐什么**：例如「我想把《少年中国史》推荐给孩子」。也可以选择自己、父母、朋友或爱人。
2. **找到一本书，确认书目信息**：在豆瓣读书搜索并点进单本图书详情页（不是搜索列表）；找不到可手动录入，已有微信读书等单本图书详情截图也可直接导入，电脑直接粘贴截图，手机选择相册里的全屏截图。中英文 OCR 在浏览器内识别书名、作者、出版社等，并自动建议书封裁切；不准确的字段可以手动更正。
3. **写下自己的理由**：可加入一个思考题；生成高清荐书卡，选择纸张风格，保存原图或复制文案，分享给真正想推荐的人。

## 功能特点

| 功能 | 说明 |
| --- | --- |
| 📷 本地截图识别 | 无须接入付费书目 API；支持电脑直接粘贴、手机相册导入、书封微调，唯一主动搜索入口为豆瓣读书，可手动录入或导入已有微信读书等单本详情截图；多本书搜索列表不自动填写或裁切 |
| ✍️ 真实荐书 | 由你写推荐理由，可添加思考题；本地规则提供反馈而不阻断有效荐书 |
| 🎨 高清荐书卡 | 素纸、宣纸暖、墨夜三款气质；提问、荣誉和项目二维码均可开关。电脑下载 PNG，手机提供原图长按保存及受支持的系统分享 |
| 🗂️ 个人档案 | 每次荐书独立保存，包括日期和推荐对象；可记录具体人物和后续阅读反馈，更正推荐对象后重新生成图片 |
| 🔄 备份迁移 | JSON 文件导入导出、复制完整备份与粘贴导入；支持的手机可分享文件。按荐书记录 ID 增量合并，重复导入不增加记录，已有内容不覆盖 |
| 🎁 节日活动 | 新年、春节、读书日等按活动日历自动切换；参与后保存当时的主题，历史记录永久保留，活动期已有荐书可原位加入 |
| 🏅 成长反馈 | 推荐数量、质量与对象覆盖共同决定境界；专业荣誉和事件荣誉分开，卡片默认隐藏荣誉 |

**一句话原则：积累人与书之间的故事，而不是积累图书数据。**

## 数据与隐私

- 免登录。荐书档案、草稿、裁切后的书封和私人故事保存在当前浏览器，BookRecs 不提供个人档案服务器。
- 截图 OCR 和荐书卡生成均在本机完成；完整截图不写入荐书档案。搜索入口打开相应公开书页，不进行后台书目抓取或 API 调用。
- 手机微信、Chrome 和其他浏览器的本地档案相互独立。换浏览器或设备前，请导出备份；同一手机可复制备份后在目标浏览器粘贴导入。备份包含个人故事与书封，请妥善保管，不要公开发送。
- 同一本书可以在不同时间、推荐给不同对象，形成多条独立的荐书记录。导入相同记录 ID 时保留本地版本，不会覆盖原有档案或草稿。
- 封面及书目信息应由使用者核对，并确认具备适当的使用权限；截图识别结果不保证完全准确。

## 开发与部署

前端静态站点：React + TypeScript + Vite · Tesseract.js 本地 OCR · html-to-image 卡片导出 · 浏览器本地存储。线上使用 GitHub Pages 部署。

建议 Node.js 24（含单元测试支持）；静态构建使用 Node.js 20+。

```bash
git clone https://github.com/abshawn/bookRecs.git
cd bookRecs
npm install
npm run dev
```

```bash
npm test
npm run build
npm run preview
```

- [AI-native 设计与识别流程](./docs/AI_NATIVE_V01.md)
- [节日荐书活动运营配置](./docs/ACTIVITY_OPERATIONS.md)

## 路线图

- [x] Web MVP，真实荐书、草稿及个人档案
- [x] 本地截图 OCR 和封面裁切
- [x] 高清图片、可选二维码、手机保存与跨浏览器备份迁移
- [x] 可配置节日荐书活动及历史主题快照
- [x] GitHub Pages 自动部署
- [ ] 持续验证真实手机及微信兼容性，改进识别与交互
- [ ] 根据真实荐书反馈，探索同一本书的跨年故事时间线

暂不做强制登录、集中式书目数据库或复杂的站内社交。

## 参与改进

如果你认同这个理念，欢迎[试着荐一本书](https://abshawn.github.io/bookRecs/)，再分享你的真实反馈。

- 遇到识别、导出或移动端问题：[提交 Issue](https://github.com/abshawn/bookRecs/issues/new)（请使用脱敏截图，勿上传私人备份）。
- 对代码、文档或无障碍体验有改进建议：欢迎提交 PR。
- 如果它确实对你有帮助，欢迎在 GitHub 点亮 Star，帮助更多认真荐书的人发现它。

## English

**BookRecs** is a free, open-source, local-first book recommendation card maker. Select a book and a recipient, write why it matters to you, then export a shareable image. Screenshot OCR, cover cropping and card rendering run in your browser. No account is required, and personal archives can be backed up and merged across browsers.

[Try BookRecs](https://abshawn.github.io/bookRecs/) · [Issues](https://github.com/abshawn/bookRecs/issues)

## 开源协议

[MIT License](./LICENSE) · 欢迎使用、学习、修改及分发，保留原作者版权声明。
