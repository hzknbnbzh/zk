# 轻舟刷题 · 华为 / 安卓 APK 云端自动打包指南

本工程已配置好 **Capacitor 6 安卓原生工程** + **GitHub Actions 云端自动出包工作流**（本机无需安装 JDK、Gradle 或 Android Studio），已内置 **策未来 C 语言专项训练全部 860 题**、高清桌面图标及华为侧滑返回手势适配。

## 三步拿到安卓 `.apk` 安装包（约 3 分钟）

### 第 1 步：在 GitHub 新建一个仓库
1. 登录 [GitHub](https://github.com/new)，新建仓库（例如命名 `qingzhou-quiz-app`，公开或私有均可）。
2. **不要勾选** `Add a README file` / `.gitignore`（保持空仓库即可）。

### 第 2 步：把 `D:\quiz-app` 推送到 GitHub
在本机 PowerShell 或终端执行下面两条命令（把 `<你的用户名>` 换成你的 GitHub 用户名）：

```powershell
cd D:\quiz-app
git remote add origin https://github.com/<你的用户名>/qingzhou-quiz-app.git
git push -u origin main
```

### 第 3 步：在华为手机直接下载安装 `.apk`
1. 推送完成后，GitHub 仓库顶部的 **Actions** 页面会自动运行「编译轻舟刷题安卓 APK」（约 2~3 分钟变成绿色对勾 ✅）。
2. 编译完成后，进入仓库右侧的 **Releases** 页面（`https://github.com/<你的用户名>/qingzhou-quiz-app/releases/latest`）。
3. 直接用**华为手机浏览器**打开该页面，点击 **`轻舟刷题-C语言860题-安卓版.apk`** 下载并安装即可（免解压！）。

> **华为手机安装提示**：如弹出「外部来源应用」或「纯净模式增强防护」提示，点击「继续安装 / 了解风险后安装」或在设置中临时允许浏览器安装外部来源应用即可。

## 后续更新题库如何重新出包？
把新题目更新到项目中，执行 `git add .` → `git commit -m "update"` → `git push`，GitHub 云端就会自动编译出新版 `.apk` 并覆盖更新到 Releases 页面！
