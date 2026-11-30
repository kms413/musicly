# Musicly app icon

重做后的应用图标：钴蓝渐变方格 + B 站粉角光 + 白色八分音符。

## 文件

| 文件 | 用途 |
| --- | --- |
| `icongen.py` | 参数化生成器，输出纯 SVG（无滤镜 / 无蒙版，任何渲染器结果一致） |
| `musicly-icon.svg` | 主图标矢量源文件（1024，完整音符） |
| `musicly-icon-small.svg` | 小尺寸矢量源文件（加粗符尾） |
| `render-icons.py` | 调 Inkscape 导出全套 PNG，并生成 `.ico` / `.icns` 与 `preview.png` |
| `preview.png` | 尺寸对照图 |

产物：`build/icons/`（16–1024 PNG、`icon.ico`、`icon.icns`）、`resources/icon.png`、
`resources/icon128.png`、`resources/tray.png`。

## 设计说明

- **图形**：八分音符 —— 音符头是倾斜椭圆，符干居右，符尾是向外张开的“帆”，尾端收细。
  视觉重心压在左下（音符头），符尾向右上释放，整体在方格内做光学居中（不是几何居中）。
- **材质**：竖向钴蓝渐变承载 Fluent 的“光照来自左上”；右下角一层 B 站粉（#FF6E9C）辉光，
  既是品牌色，也让深色端不死板；顶缘一道白色内高光、右下缘一道粉色内高光，勾勒玻璃质感。
- **光学尺寸**：小尺寸不缩放同一张图，而是换字形重绘 ——
  16–24px 用四分音符（去掉符尾，避免糊成一团），32–48px 用加粗符尾，64px 以上用完整字形。
- **对比度**：字形所在区域为深钴蓝（#155F9F–#07294C），白色字形对比度 ≈ 5:1；粉色角光只落在
  图标边缘，不参与字形对比。

## 重新生成

```bash
python3 build/icon/render-icons.py     # 或 npm run icons:app
```

依赖：Python 3 + Pillow，以及 `inkscape`（可用 `INKSCAPE=/path/to/inkscape` 指定）。

只导出矢量：

```bash
python3 build/icon/icongen.py --style full  --out build/icon/musicly-icon.svg
python3 build/icon/icongen.py --style mid   --out build/icon/musicly-icon-small.svg
```
