# GenAI 设备全生命周期管理系统 - 视觉设计规范 (Visual Design Specification)

本规范定义了 GenAI 设备全生命周期管理系统的 UI/UX 设计标准，旨在确保系统在不同模块、不同设备以及不同主题模式下的一致性、易用性和可访问性。

---

## 1. 设计令牌 (Design Tokens)

设计令牌是系统的最小设计单元。本系统**以亮色模式 (Light Mode) 为主视觉标准**，打造现代、清爽、高效的 ToB 工业软件体验。深色模式作为辅助，主要用于低光照车间环境或大屏展示。

### 1.1 色彩系统 (Colors)
采用现代色彩心理学，主色调保持科技蓝，背景采用高雅的冷灰白系，减少长时间操作的视觉疲劳。

| 令牌名称 | 变量名 | 亮色模式值 (Default) | 深色模式值 (Dark) | 用途 |
| :--- | :--- | :--- | :--- | :--- |
| 主色 | `--primary-color` | `#2563EB` (Royal Blue) | `#3B82F6` | 核心操作、品牌识别、主按钮 |
| 次色 | `--secondary-color` | `#06B6D4` (Cyan) | `#22D3EE` | 辅助高亮、数据强调 |
| 背景色 | `--bg-color` | `#F8FAFC` (Slate 50) | `#0F172A` | 全局页面底色 |
| 容器背景 | `--surface-color` | `#FFFFFF` (White) | `#1E293B` | 卡片、侧边栏、对话框 |
| 容器悬停 | `--surface-hover` | `#F1F5F9` (Slate 100) | `#334155` | 列表项/卡片悬停状态 |
| 边框色 | `--border-color` | `#E2E8F0` | `#334155` | 分割线、边框 |
| 主文本 | `--text-primary` | `#0F172A` | `#F8FAFC` | 标题、正文 |
| 次文本 | `--text-secondary`| `#64748B` | `#94A3B8` | 辅助说明、标签 |
| 成功 | `--success` | `#10B981` | `#34D399` | 状态正常、完成 |
| 警告 | `--warning` | `#F59E0B` | `#FBBF24` | 预警、待办 |
| 危险 | `--danger` | `#EF4444` | `#F87171` | 故障、紧急报警 |
| AI 引用 | `--citation-color` | `#6366F1` (Indigo) | `#818CF8` | RAG 来源高亮 |

### 1.2 字体系统 (Typography)
采用统一的字体比例系统 (Scale Factor: 1.25)，建立清晰的信息层级。

- **主字体**: `'Inter', -apple-system, BlinkMacSystemFont, sans-serif`
- **等宽字体**: `'JetBrains Mono', monospace` (用于数据、参数展示、代码块)

| 级别 | 变量名 | 尺寸 (rem/px) | 字重 | 用途 |
| :--- | :--- | :--- | :--- | :--- |
| Heading 1 | `--fs-2xl` | `2.441rem (~39px)` | 700 | 页面大标题 |
| Heading 2 | `--fs-xl` | `1.953rem (~31px)` | 700 | 模块主标题 |
| Heading 3 | `--fs-lg` | `1.563rem (~25px)` | 600 | 卡片标题 |
| Heading 4 | `--fs-md` | `1.25rem (~20px)` | 600 | 小组标题 |
| Body Base | `--fs-base` | `1.0rem (16px)` | 400 | 标准正文 |
| Small | `--fs-sm` | `0.875rem (14px)` | 400 | 辅助文字、表格内容 |
| Extra Small| `--fs-xs` | `0.75rem (12px)` | 400 | 标签、极小辅助 |

### 1.3 间距系统 (Spacing)
基于严谨的 4px/8px 网格系统，确保全局视觉韵律一致。基础单位为 `4px`。

- `--space-1`: 0.25rem (4px)
- `--space-2`: 0.5rem (8px)
- `--space-3`: 0.75rem (12px)
- `--space-4`: 1rem (16px)
- `--space-6`: 1.5rem (24px)
- `--space-8`: 2rem (32px)
- `--space-12`: 3rem (48px)

### 1.4 圆角与阴影 (Radius & Elevation)
- **圆角规范**:
    - `--radius-sm`: 0.375rem (6px) - 小组件、标签
    - `--radius-md`: 0.625rem (10px) - 输入框、按钮
    - `--radius-lg`: 1rem (16px) - 卡片、对话框
- **阴影规范**:
    - `--shadow-sm`: `0 2px 4px rgba(0,0,0,0.05)`
    - `--shadow-md`: `0 4px 12px rgba(0,0,0,0.08)`
    - `--shadow-glow`: `0 0 15px rgba(13,202,240,0.3)` (品牌色高亮/报警状态)

### 1.5 视觉创新与质感 (Innovation & Texture)
为突破传统工业软件的刻板印象，引入以下现代 UI 设计手法：
- **微玻璃拟态 (Subtle Glassmorphism)**: 在浮动层（如 AI 对话框、Toast 通知）使用背景模糊 (`backdrop-filter: blur(8px)`) 和半透明白底 (`rgba(255,255,255,0.8)`), 增加层次感。
- **弥散光影**: 在 Dashboard 关键数据卡片背景使用极淡的弥散渐变光晕，区分重要层级。
- **平滑动效**: 所有交互状态变化（Hover, Active, Expand）必须有 `transition: all 0.2s ease-in-out`。

### 1.6 密度与模式 (Density & Modes)
系统支持两种交互密度模式，以适应不同的操作场景：
- **触控模式 (Touch Mode)**: 适用于车间平板/HMI。
    - 最小点击区域: `48px x 48px`
    - 表格行高: `60px`
    - 按钮内边距: `--space-4`
- **紧凑模式 (Compact Mode)**: 适用于办公室桌面端管理。
    - 最小点击区域: `32px x 32px`
    - 表格行高: `40px`
    - 按钮内边距: `--space-2`

---

## 2. 组件库规范 (Component Standards)

### 2.1 卡片 (Cards)
- **视觉**: 使用 `var(--radius-lg)` 圆角和 `var(--shadow-sm)`。
- **内边距**: 统一使用 `var(--space-6)`。
- **交互**: 所有卡片悬停时必须有 `transform: translateY(-2px)` 和 `var(--shadow-md)`。

### 2.2 表格 (Tables)
- **固定表头**: `thead th` 采用 `position: sticky; top: 0;`。
- **隔行变色**: 偶数行背景色透明度调整 (`rgba(255,255,255,0.02)`)。
- **状态指示**: 行首需有 `4px` 宽度的状态色条 (Success/Warning/Danger)。

### 2.3 对话框 (Modals)
- **视觉**: 宽度根据内容适配，最大高度 `90vh`。
- **动画**: `0.3s cubic-bezier(0.34, 1.56, 0.64, 1)` 从底部滑入并带有回弹效果。

### 2.4 表单 (Forms)
- **反馈**: 获得焦点时边框变为 `var(--primary-color)` 并伴有 `3px` 的扩散光晕。

### 2.5 曲线图分析 (Charts & Analysis)
- **视觉**: 统一背景色 `#0b1120` (Dark Mode)，使用 `var(--radius-lg)` 圆角。
- **交互**: 悬停显示增强型 Tooltip，包含“业务解读”信息。

### 2.6 AI 对话界面 (GenAI Chat Interface)
基于 RAG 的智能助手是系统的核心交互入口。

- **唤起入口 (Trigger)**:
    - **形态**: 右下角悬浮按钮 (FAB), 尺寸 `56px x 56px`, 阴影 `var(--shadow-md)`.
    - **图标**: 机器人或 Sparkle 图标，支持 Pulse 呼吸动画表示“待命”。
    - **移动端**: 支持长按麦克风图标触发语音输入。
- **对话面板 (Chat Panel)**:
    - **布局**: 侧边抽屉式弹出，宽度 `400px` (桌面端) / `100%` (移动端)。
    - **背景**: `var(--surface-color)` 叠加轻微玻璃拟态。
- **交互状态 (Interaction States)**:
    - **思考中 (Thinking)**: 用户提问后，立即显示“正在检索《伺服驱动器维修手册》...”的骨架屏或 Loading 动画，并在下方展示检索到的文档源标题。
    - **流式响应 (Streaming)**: 文字逐字显示，光标处带有闪烁的 `|` 符。
- **消息组件**:
    - **用户**: 背景 `var(--primary-color)`, 文字 `#FFF`, 圆角 `16px 16px 4px 16px`。
    - **AI**: 背景 `var(--bg-color)`, 文字 `var(--text-primary)`, 圆角 `16px 16px 16px 4px`。
- **引用卡片 (Citation Cards)**: 
    - **样式**: 嵌入在回答中的微型卡片，左侧 `4px` 宽 `--citation-color` 竖线。
    - **内容**: 显示文档标题、页码 (e.g., "P45")。
    - **交互**: 点击高亮原文片段或跳转至文档查看器。
- **反馈机制 (HITL)**: 
    - 每条 AI 回答下方必须包含 `Thumbs Up/Down` 图标组。
    - **Negative Feedback**: 点击“无用”后，**原地展开**输入框，提示“请输入正确信息以优化模型”，提交后显示“感谢反馈，已存入知识库”。

### 2.7 3D 数字孪生容器 (3D Digital Twin Viewer)
提供沉浸式的设备状态查看体验。

- **容器交互**:
    - **加载**: 模态窗口或独立页面区域，加载时显示设备线框图 Loading。
    - **导航**: 左键拖拽旋转 (Rotate)，右键平移 (Pan)，滚轮缩放 (Zoom)。
- **零件交互 (Part Interaction)**:
    - **Hover**: 鼠标悬停零件时，零件高亮轮廓 (Outline)，显示 Tooltip (名称 + 编号)。
    - **Click**: 点击零件后，零件保持高亮颜色 (`var(--secondary-color)`)。
    - **侧边详情栏**: 点击零件同时，右侧滑出半透明信息面板，展示：
        - 实时参数 (温度、振动)
        - 库存状态 (ERP 实时数据)
        - 关联文档 (维修手册链接)
- **报警联动 (Alarm Linkage)**:
    - 当设备发生故障时，故障零件自动执行 **呼吸闪烁** 动画 (`Red` to `Transparent` loop)。
    - 3D 场景上方叠加半透明红色蒙层警告条。

---

## 3. 响应式布局 (Responsive Layout)
- **最大宽度**: 页面主内容区域限制在 `100rem` (1600px)。
- **断点**: Mobile (<768px), Tablet (<1024px), Desktop (>1024px), Wide (>1440px).

---

