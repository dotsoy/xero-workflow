# OpenRouter 集成指南

## 什么是 OpenRouter？

OpenRouter 是一个统一的 LLM API 网关，让你可以通过单一 API 访问多个 AI 模型提供商（OpenAI、Anthropic、Google、Meta 等）。

### 优势

- 💰 **成本优化**: 比直接使用 OpenAI/Anthropic 更便宜
- 🔄 **模型切换**: 轻松在不同模型间切换，无需更改代码
- 📊 **统一计费**: 一个账户管理所有模型的使用
- 🚀 **无需多个 API Key**: 只需一个 OpenRouter API Key

## 快速开始

### 1. 获取 API Key

1. 访问 [openrouter.ai](https://openrouter.ai/)
2. 注册/登录账户
3. 前往 [API Keys 页面](https://openrouter.ai/keys)
4. 创建新的 API Key
5. 复制 API Key（格式：`sk-or-v1-...`）

### 2. 配置扩展

1. 在 Gmail 中点击扩展图标
2. 点击右上角的设置图标 ⚙️
3. 选择 **Provider**: `OpenRouter`
4. 选择 **Model**（推荐选项）:
   - `Claude 3.5 Sonnet` - 最佳性价比，推荐用于发票提取
   - `GPT-4o Mini` - 快速且便宜
   - `Claude 3 Haiku` - 最快最便宜
5. 粘贴你的 OpenRouter API Key
6. 点击 "Save Settings"

### 3. 测试

1. 打开一封包含发票的邮件
2. 点击扩展图标
3. 点击 "Extract Bill from Current Email"
4. 查看提取结果

## 支持的模型

扩展内置了以下热门模型：

| 模型 | 提供商 | 特点 | 适用场景 |
|------|--------|------|----------|
| Claude 3.5 Sonnet | Anthropic | 高质量、准确 | 复杂发票提取（推荐） |
| Claude 3 Opus | Anthropic | 最强大 | 复杂文档 |
| Claude 3 Haiku | Anthropic | 快速、便宜 | 简单发票 |
| GPT-4o | OpenAI | 强大、多模态 | 通用任务 |
| GPT-4o Mini | OpenAI | 快速、便宜 | 简单任务 |
| Gemini Pro 1.5 | Google | 长上下文 | 长文档 |
| Llama 3.1 70B | Meta | 开源、便宜 | 预算有限 |
| Qwen 2.5 72B | Alibaba | 多语言 | 中文发票 |

## 定价参考

OpenRouter 的定价通常比直接使用提供商便宜。查看最新价格：
[https://openrouter.ai/models](https://openrouter.ai/models)

示例（截至 2024 年）：
- Claude 3.5 Sonnet: ~$3/M tokens (输入) / ~$15/M tokens (输出)
- GPT-4o Mini: ~$0.15/M tokens (输入) / ~$0.60/M tokens (输出)
- Claude 3 Haiku: ~$0.25/M tokens (输入) / ~$1.25/M tokens (输出)

一封典型发票邮件提取成本 < $0.01

## 故障排查

### API Key 无效
- 确保 API Key 以 `sk-or-v1-` 开头
- 检查 Key 是否已激活
- 确认账户有余额

### 提取失败
- 检查浏览器控制台错误信息
- 尝试切换到其他模型
- 确认邮件内容包含发票信息

### 模型不可用
- 某些模型可能暂时不可用
- 尝试切换到其他模型
- 查看 [OpenRouter 状态页](https://status.openrouter.ai/)

## 高级配置

如果你想使用其他模型（不在下拉列表中）：

1. 查看 [OpenRouter 模型列表](https://openrouter.ai/models)
2. 找到模型 ID（例如：`mistralai/mistral-large`）
3. 修改 `src/components/SettingsPanel.tsx` 中的 `OPENROUTER_MODELS` 数组
4. 重新构建扩展

## 相关链接

- [OpenRouter 官网](https://openrouter.ai/)
- [OpenRouter 文档](https://openrouter.ai/docs)
- [模型列表](https://openrouter.ai/models)
- [API Keys 管理](https://openrouter.ai/keys)
- [使用统计](https://openrouter.ai/activity)

