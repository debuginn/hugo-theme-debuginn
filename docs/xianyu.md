# 闲鱼商品模块

模块只有在宿主使用 `layout: xianyu` 或显式调用 `modules/xianyu.html` 时渲染，不修改主页、导航或其他页面。商品照片属于宿主网站，不打包进主题。

在宿主站创建 `content/xianyu.md`：

```yaml
---
title: 闲鱼小铺
layout: xianyu
---
```

再在 `data/xianyu.json` 中配置：

```json
{
  "enabled": true,
  "title": "闲鱼小铺",
  "logo": "media/xianyu-logo.png",
  "emptyText": "暂时没有在售商品",
  "items": [
    {"title": "米家智能插座 3", "poster": "media/smart-plug-3.jpg", "url": "https://p.goofish.com/item/TXb5z4ez"}
  ]
}
```

`logo` 和 `emptyText` 可省略；`poster` 推荐填宿主 `static/` 下的路径。数据也可放在现有站点配置的 `xianyu` 字段，或者通过页面 front matter 的 `xianyu` 覆盖。`enabled: false` 或 `items: []` 会显示空状态，不渲染卡牌。独立布局为 `/xianyu/`，将来新站首页可单独设计，只需链接到这个页面。

在自定义页面内嵌时，以 `dict "config" $cfg` 调用 `modules/xianyu.html`，并在 `<head>` 加载主题 Hugo Resources `css/modules/xianyu.css` 和 `js/modules/xianyu.js`（后者用 `type="module"`）。完整的 Safari 状态栏背景处理仅对独立布局启用，不改变宿主页的滚动行为。

商品顺序等于数组顺序；图像逐张请求，失败保留占位但链接仍可用。移动端无底栏，左右切牌；桌面少量居中，多时可横向浏览。原图等比显示，不重裁源图。

## 作为主题内置区块

在 `data/site.json` 的 `sections` 中加入 `{ "id": "xianyu", "type": "xianyu", "navLabel": "闲鱼商品画廊" }`，即可加入标准滚动首页。商品配置依次读取该区块的 `gallery`、顶层 `xianyu`、`data/xianyu.json`。也可作为 `project-home` 的三个项目之一，沿用相同的画廊配置，并添加 `portal.md` 中的项目快照字段。
