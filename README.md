# 🤖 Web3 自动化交易系统 v1.0

> 基于牛马策略框架的自动化交易 + 预测系统

## 📋 功能特性

### 🤖 交易引擎
- **自动开仓/平仓**：根据信号自动执行
- **止盈止损**：严格执行策略规则
- **仓位管理**：动态计算持仓大小
- **移动止盈**：锁定利润，防止回撤

### 🔮 预测引擎
- **Polymarket 市场分析**：实时获取预测市场数据
- **AI 辅助分析**：集成 HodlAI 进行深度分析
- **多策略支持**：事件驱动、均值回归、流动性套利
- **信号生成**：自动生成高置信度交易信号

### 📊 风险管理
- **单笔最大亏损**：2%
- **单个代币最大持仓**：10%
- **止损线**：-30%
- **分散投资**：核心 50% | 卫星 30% | 热点 20%

## 🚀 快速开始

### 1. 安装依赖
```bash
cd web3-trading-bot
npm install
```

### 2. 配置环境
```bash
cp .env.example .env
# 编辑 .env 文件，设置 API Keys 和钱包
```

### 3. 启动系统
```bash
# 启动完整系统
npm start

# 或单独运行
npm run predict    # 仅预测分析
npm run trade      # 仅交易执行
npm run dashboard  # 启动仪表板
```

### 4. 查看状态
```bash
node index.js status
```

## 📁 文件结构

```
web3-trading-bot/
├── index.js              # 主入口，整合所有模块
├── trading-engine.js    # 交易执行引擎
├── prediction-engine.js  # 预测分析引擎
├── market-analyzer.js    # 市场分析工具
├── package.json          # 项目配置
├── .env.example          # 环境变量模板
└── README.md             # 说明文档
```

## ⚙️ 配置说明

### 交易参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `MAX_LOSS_PER_TRADE` | 2% | 单笔最大亏损 |
| `MAX_POSITION_PER_TOKEN` | 10% | 单个代币最大持仓 |
| `STOP_LOSS` | -30% | 止损线 |
| `TAKE_PROFIT_1` | +50% | 第一止盈（卖50%） |
| `TAKE_PROFIT_2` | +100% | 第二止盈（再卖50%） |
| `TRAILING_STOP` | 20% | 移动止盈回撤 |

### 预测参数

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `MIN_LIQUIDITY` | $100K | 最小流动性要求 |
| `HIGH_CONFIDENCE_THRESHOLD` | 0.7 | 高置信度阈值 |
| `LOW_CONFIDENCE_THRESHOLD` | 0.3 | 低置信度阈值 |
| `HIGH_CONFIDENCE_POSITION` | 10% | 高置信度仓位 |
| `LOW_CONFIDENCE_POSITION` | 2% | 低置信度仓位 |

## 📊 核心策略

### 止盈规则
```
✅ +50% → 卖出 50%，锁定利润
✅ +100% → 再卖 50%，保留 50% 博更高
❌ -30% → 无条件止损
❌ -50% → 清仓
```

### 移动止盈
```
当持仓盈利 ≥ +50% 后：
- 价格回撤 ≥ 20% → 立即止盈全部
```

## 🔧 API 集成

### HodlAI (AI 分析)
```javascript
POST https://api.hodlai.fun/v1/chat/completions
{
  "model": "gpt-4o",
  "messages": [{"role": "user", "content": "分析 Polymarket 市场..."}],
  "tools": [{"type": "web_search"}]
}
```

### Polymarket API
```javascript
GET https://clob.polymarket.com/markets
```

## 📈 性能指标

### 目标
- **保守月收益**: +5%
- **正常月收益**: +10-20%
- **激进月收益**: +30-50%

### 复利计算
```
初始 100 ETH：
- 每月 +10% → 1年后 = 314 ETH
- 每月 +20% → 1年后 = 8,916 ETH
- 每月 +30% → 1年后 = 237,376 ETH
```

## ⚠️ 风险提示

1. **仅用利润交易**：不要用生活费或必需资金
2. **控制仓位**：单笔不超过总资金 2%
3. **严格执行**：不要临时修改策略
4. **定期复盘**：每日检查策略有效性

## 📝 更新日志

### v1.0 (2026-02-12)
- ✅ 基础交易引擎
- ✅ 预测分析系统
- ✅ 止盈止损逻辑
- ✅ 仓位管理
- ✅ Cron 定时任务
- ✅ HodlAI 集成

## 📧 联系

- 作者: 牛马 AI
- 项目: https://github.com/jiehao321/web3-dashboard

---

*本系统仅供学习和研究用途，不构成投资建议。*
