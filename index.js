/**
 * 🚀 Web3 自动化交易系统 v1.0
 * 
 * 整合模块：
 * - 🤖 交易引擎 (trading-engine.js)
 * - 🔮 预测引擎 (prediction-engine.js)
 * - 📊 市场分析 (market-analyzer.js)
 * 
 * 核心理念：
 * - 永远不亏大钱
 * - 让利润奔跑
 * - 严格执行策略
 */

require('dotenv').config();

const { TradingEngine, STRATEGY } = require('./trading-engine');
const { PredictionEngine, CONFIG } = require('./prediction-engine');
const cron = require('node-cron');
const moment = require('moment');

// 配置
const TRADING_CONFIG = {
  polymarket: {
    walletAddress: process.env.POLYMARKET_WALLET || '0xC1900E18FF7f9655a1b1A75b5B28d5B92FA9839d',
    privateKey: process.env.POLYMARKET_PRIVATE_KEY || '',
  },
  base: {
    walletAddress: process.env.BASE_WALLET || '0x7854C27577d6d6A1b487db32e0e10E87E9f52183',
    privateKey: process.env.BASE_PRIVATE_KEY || '',
  },
};

const TRADING_MODE = process.env.TRADING_MODE || 'paper';
const INITIAL_CAPITAL = parseFloat(process.env.INITIAL_CAPITAL) || 1000;

// 主系统
class AutoTradingSystem {
  constructor() {
    this.tradingEngine = new TradingEngine();
    this.predictionEngine = new PredictionEngine();
    this.isRunning = false;
    this.stats = {
      startTime: null,
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      totalProfit: 0,
      currentWinRate: 0,
      initialCapital: INITIAL_CAPITAL,
      mode: TRADING_MODE,
    };
  }
  
  // 初始化
  async initialize() {
    console.log('='.repeat(60));
    console.log('🚀 Web3 自动化交易系统 v1.0');
    console.log('='.repeat(60));
    console.log(`📊 交易模式: ${TRADING_MODE === 'paper' ? '🔹 模拟交易' : '🔴 实盘交易'}`);
    console.log(`💰 初始资金: ${INITIAL_CAPITAL} USD`);
    console.log(`🎯 目标胜率: ${(parseFloat(process.env.TARGET_WIN_RATE) || 0.80) * 100}%`);
    console.log('='.repeat(60));
    
    // 仅在实盘模式下初始化钱包
    if (TRADING_MODE === 'live' && TRADING_CONFIG.polymarket.privateKey) {
      this.tradingEngine.initialize(TRADING_CONFIG.polymarket, INITIAL_CAPITAL);
      console.log(`📍 实盘钱包: ${this.tradingEngine.executor?.address || '已连接'}`);
    } else {
      // 模拟模式：设置虚拟钱包
      this.tradingEngine.initialize({
        walletAddress: TRADING_CONFIG.polymarket.walletAddress,
        privateKey: null, // 模拟模式不需要私钥
      }, INITIAL_CAPITAL);
      console.log(`📍 模拟钱包: ${TRADING_CONFIG.polymarket.walletAddress}`);
    }
    
    // 初始化预测引擎
    this.predictionEngine.hodlaiEnabled = !!process.env.HODLAI_API_KEY;
    
    console.log('✅ 系统初始化完成');
    console.log(`🔮 AI 分析: ${this.predictionEngine.hodlaiEnabled ? '已启用' : '未配置 (使用基础分析)'}`);
    console.log('='.repeat(60));
  }
  
  // 启动系统
  async start() {
    await this.initialize();
    this.isRunning = true;
    this.stats.startTime = moment();
    
    // 启动各个模块
    this.startPredictionLoop();
    this.startTradingLoop();
    this.startReportingLoop();
    
    console.log('🎯 系统已启动！');
    console.log('='.repeat(60));
  }
  
  // 预测循环 - 每5分钟执行
  startPredictionLoop() {
    cron.schedule('*/5 * * * *', async () => {
      if (!this.isRunning) return;
      
      console.log(`\n⏰ [${moment().format('HH:mm:ss')}] 预测分析循环`);
      
      try {
        // 1. 获取市场数据
        const markets = await this.predictionEngine.fetchMarkets('all');
        
        // 2. 生成交易信号
        const signals = await this.predictionEngine.generateSignals();
        
        // 3. 显示高置信度信号
        const highConfidence = this.predictionEngine.getHighConfidenceSignals(0.7);
        
        if (highConfidence.length > 0) {
          console.log('\n🎯 高置信度信号:');
          highConfidence.slice(0, 5).forEach((signal, i) => {
            console.log(`  ${i + 1}. ${signal.question.substring(0, 50)}...`);
            console.log(`     方向: ${signal.direction.toUpperCase()}`);
            console.log(`     置信度: ${(signal.confidence * 100).toFixed(0)}%`);
            console.log(`     仓位: ${(signal.positionSize * 100).toFixed(1)}%`);
            console.log(`     风险回报比: ${signal.riskRewardRatio.toFixed(2)}`);
          });
        }
        
        // 4. 自动执行高置信度信号
        await this.autoExecuteSignals(highConfidence);
        
      } catch (error) {
        console.error('❌ 预测循环错误:', error.message);
      }
    });
    
    console.log('⏰ 预测循环: 每 5 分钟');
  }
  
  // 交易循环 - 实时监控
  startTradingLoop() {
    // 价格更新 - 每30秒
    cron.schedule('*/30 * * * * *', async () => {
      if (!this.isRunning) return;
      await this.tradingEngine.priceUpdateLoop();
    });
    
    // 止盈止损检查 - 每10秒
    cron.schedule('*/10 * * * * *', async () => {
      if (!this.isRunning) return;
      await this.tradingEngine.checkExitConditions();
    });
    
    console.log('⏰ 交易循环: 实时监控');
  }
  
  // 报告循环 - 每日复盘
  startReportingLoop() {
    // 每小时状态报告
    cron.schedule('0 * * * *', () => {
      if (!this.isRunning) return;
      this.printHourlyStats();
    });
    
    // 每日复盘
    cron.schedule('0 0 * * *', () => {
      if (!this.isRunning) return;
      this.dailyReview();
    });
    
    console.log('⏰ 报告循环: 每小时 + 每日复盘');
  }
  
  // 自动执行信号
  async autoExecuteSignals(signals) {
    const maxPositions = 5;
    let currentPositions = 0;
    
    for (const signal of signals) {
      if (currentPositions >= maxPositions) break;
      
      // 检查是否已有类似持仓
      const existingPosition = this.checkExistingPosition(signal);
      if (existingPosition) continue;
      
      // 执行交易
      console.log(`\n🤖 自动执行信号: ${signal.question.substring(0, 40)}...`);
      console.log(`   方向: ${signal.direction} | 置信度: ${(signal.confidence * 100).toFixed(0)}%`);
      
      try {
        await this.tradingEngine.executeStrategy({
          type: signal.direction === 'yes' ? 'buy' : 'sell',
          token: signal.marketId,
          direction: signal.direction,
          confidence: signal.confidence,
        });
        
        currentPositions++;
        this.stats.totalTrades++;
        
      } catch (error) {
        console.error('❌ 执行失败:', error.message);
      }
    }
  }
  
  // 检查现有持仓
  checkExistingPosition(signal) {
    for (const [token, position] of this.tradingEngine.positionManager.positions) {
      if (position.token === signal.marketId) {
        return true;
      }
    }
    return false;
  }
  
  // 检查胜率并通知
  checkWinRate() {
    const stats = this.tradingEngine.positionManager.getStats();
    const targetWinRate = parseFloat(process.env.TARGET_WIN_RATE) || 0.80;
    
    if (stats.totalTrades >= 10 && stats.winRate >= targetWinRate) {
      console.log('\n' + '🎉'.repeat(30));
      console.log(`🎯 目标达成！胜率: ${(stats.winRate * 100).toFixed(2)}% (目标: ${targetWinRate * 100}%)`);
      console.log('📢 通知用户：胜率已达到目标！');
      console.log('🎉'.repeat(30));
      return true;
    }
    return false;
  }
  
  // 打印每小时统计
  printHourlyStats() {
    const stats = this.tradingEngine.positionManager.getStats();
    const uptime = moment().diff(this.stats.startTime, 'hours');
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 每小时统计报告');
    console.log('='.repeat(50));
    console.log(`📊 模式: 🔹 模拟交易`);
    console.log(`💰 初始资金: ${this.stats.initialCapital} USD`);
    console.log(`⏰ 运行时长: ${uptime.toFixed(1)} 小时`);
    console.log(`📈 总交易数: ${this.stats.totalTrades}`);
    console.log(`🎯 当前胜率: ${(stats.winRate * 100).toFixed(2)}%`);
    console.log(`📍 持仓数量: ${this.tradingEngine.positionManager.positions.size}`);
    console.log(`💵 当前资金: ${(this.stats.initialCapital * (1 + stats.totalPnL)).toFixed(2)} USD`);
    console.log(`📈 总盈亏: ${(stats.totalPnL * 100).toFixed(2)}%`);
    console.log('='.repeat(50));
    
    // 检查是否达到目标胜率
    this.checkWinRate();
  }
  
  // 每日复盘
  dailyReview() {
    console.log('\n' + '='.repeat(60));
    console.log('📈 每日复盘报告');
    console.log('='.repeat(60));
    
    const tradingStats = this.tradingEngine.positionManager.getStats();
    const predictionStats = this.predictionEngine.getReport();
    
    // 交易统计
    console.log('\n🤖 交易表现:');
    console.log(`  总交易数: ${tradingStats.totalTrades}`);
    console.log(`  胜率: ${(tradingStats.winRate * 100).toFixed(2)}%`);
    console.log(`  平均盈亏: ${(tradingStats.avgPnL * 100).toFixed(2)}%`);
    
    // 预测统计
    console.log('\n🔮 预测表现:');
    console.log(`  准确率: ${(predictionStats.predictionAccuracy.accuracy * 100).toFixed(2)}%`);
    console.log(`  预测总数: ${predictionStats.predictionAccuracy.total}`);
    console.log(`  高置信信号: ${predictionStats.highConfidenceSignals}`);
    
    // 更新胜率
    if (tradingStats.totalTrades > 0) {
      this.stats.currentWinRate = tradingStats.winRate;
      this.stats.totalTrades = tradingStats.totalTrades;
      this.stats.totalProfit = tradingStats.totalPnL;
    }
    
    // 检查是否达到目标胜率
    this.checkWinRate();
    
    console.log('\n' + '='.repeat(60));
  }
  
  // 手动触发预测
  async triggerPrediction() {
    console.log('\n🔮 手动触发预测分析...');
    
    const markets = await this.predictionEngine.fetchMarkets('all');
    const signals = await this.predictionEngine.generateSignals();
    
    return {
      marketsCount: markets.length,
      signals,
      report: this.predictionEngine.getReport(),
    };
  }
  
  // 手动执行交易
  async triggerTrade(action) {
    console.log(`\n🤖 手动触发交易: ${action.type} ${action.token}`);
    
    return await this.tradingEngine.executeStrategy(action);
  }
  
  // 获取系统状态
  getStatus() {
    const tradingStats = this.tradingEngine.positionManager.getStats();
    
    return {
      isRunning: this.isRunning,
      uptime: this.stats.startTime ? moment().diff(this.stats.startTime, 'seconds') : 0,
      trading: {
        positions: this.tradingEngine.positionManager.positions.size,
        totalTrades: this.stats.totalTrades,
        winRate: this.stats.currentWinRate,
        totalProfit: this.stats.totalProfit,
      },
      prediction: {
        lastSignals: this.predictionEngine.signals.slice(0, 5),
        accuracy: this.predictionEngine.getAccuracy(),
      },
    };
  }
  
  // 停止系统
  stop() {
    this.isRunning = false;
    console.log('🛑 系统已停止');
    
    // 最终复盘
    this.dailyReview();
  }
}

// CLI 接口
async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || 'start';
  
  const system = new AutoTradingSystem();
  
  switch (command) {
    case 'start':
      await system.start();
      break;
      
    case 'stop':
      system.stop();
      break;
      
    case 'status':
      const status = system.getStatus();
      console.log(JSON.stringify(status, null, 2));
      break;
      
    case 'predict':
      await system.initialize();
      const result = await system.triggerPrediction();
      console.log(JSON.stringify(result, null, 2));
      break;
      
    case 'trade':
      await system.initialize();
      await system.triggerTrade({
        type: args[1],
        token: args[2],
        direction: args[3],
        confidence: parseFloat(args[4]) || 0.5,
      });
      break;
      
    default:
      console.log('用法:');
      console.log('  node index.js start    - 启动系统');
      console.log('  node index.js stop    - 停止系统');
      console.log('  node index.js status  - 查看状态');
      console.log('  node index.js predict - 手动触发预测');
      console.log('  node index.js trade    - 手动交易');
  }
}

// 导出供其他模块使用
module.exports = {
  AutoTradingSystem,
  TRADING_CONFIG,
  STRATEGY,
};

// 如果直接运行
if (require.main === module) {
  main().catch(console.error);
}
