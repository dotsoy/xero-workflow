# 更新日志

## [未发布] - 2024-12-01

### 新增功能 ✨

#### OpenRouter 集成
- ✅ 添加 OpenRouter 作为第三个 LLM 提供商选项
- ✅ 支持多个 AI 模型选择：
  - Anthropic Claude 3.5 Sonnet（推荐）
  - Anthropic Claude 3 Opus
  - Anthropic Claude 3 Haiku
  - OpenAI GPT-4o
  - OpenAI GPT-4o Mini
  - Google Gemini Pro 1.5
  - Meta Llama 3.1 70B
  - Qwen 2.5 72B
- ✅ 在设置面板中添加模型选择下拉菜单
- ✅ 添加 OpenRouter API Key 获取链接提示

### 技术改进 🔧

#### 代码修改
1. **src/lib/llm.ts**
   - 更新 `LLMSettings` 接口，添加 `openrouter` provider 类型
   - 添加可选的 `model` 字段用于 OpenRouter 模型选择
   - 实现 `extractWithOpenRouter()` 函数
   - 更新 `extractBillData()` 以支持 OpenRouter

2. **src/components/SettingsPanel.tsx**
   - 添加 `OPENROUTER_MODELS` 常量数组
   - 更新 provider 状态类型以包含 `openrouter`
   - 添加 `model` 状态管理
   - 添加条件渲染的模型选择下拉菜单
   - 添加 OpenRouter API Key 获取链接
   - 更新 `handleSave()` 以保存模型选择

3. **manifest.json**
   - 添加 `sidePanel` 权限（修复 Side Panel 问题）
   - 添加 `https://openrouter.ai/*` 到 host_permissions
   - 添加其他 LLM API 域名权限

4. **README.md**
   - 更新功能描述以包含 OpenRouter
   - 更新配置说明，添加 OpenRouter 设置步骤
   - 添加各提供商的 API Key 获取链接

### 文档 📚
- ✅ 创建 `OPENROUTER_SETUP.md` - OpenRouter 详细使用指南
- ✅ 创建 `CHANGELOG.md` - 更新日志

### Bug 修复 🐛
- ✅ 修复 Side Panel API 不可用问题（添加 `sidePanel` 权限）

## 下一步计划 🚀

### 待实现功能
- [ ] 添加模型性能和成本对比
- [ ] 支持自定义 OpenRouter 模型
- [ ] 添加 API 使用统计
- [ ] 支持批量提取
- [ ] 添加提取结果缓存

### 优化建议
- [ ] 添加错误重试机制
- [ ] 优化 prompt 以提高提取准确率
- [ ] 添加提取结果验证
- [ ] 支持多语言发票

## 如何使用

### 构建扩展
```bash
npm run build
```

### 加载到 Chrome
1. 打开 `chrome://extensions/`
2. 启用"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择 `dist` 文件夹

### 配置 OpenRouter
1. 访问 [openrouter.ai/keys](https://openrouter.ai/keys) 获取 API Key
2. 在扩展设置中选择 "OpenRouter" 作为 Provider
3. 选择你喜欢的模型（推荐 Claude 3.5 Sonnet）
4. 粘贴 API Key 并保存

详细说明请查看 [OPENROUTER_SETUP.md](./OPENROUTER_SETUP.md)

## 技术栈

- **框架**: React + TypeScript + Vite
- **样式**: TailwindCSS
- **状态管理**: TanStack Query
- **数据表格**: TanStack Table
- **扩展**: Chrome Manifest V3
- **AI 提供商**: OpenRouter / OpenAI / Gemini

## 贡献者

- 初始开发: [你的名字]
- OpenRouter 集成: 2024-12-01

