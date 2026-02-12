/**
 * 🤖 自动化交易引擎 v1.0
 * 
 * 基于牛马策略框架：
 * - 核心理念：永远不亏大钱，让利润奔跑
 * - 仓位管理：单笔最大亏损 2%，单个代币最大 10%
 * - 止盈规则：50%@+50% | 50%@+100%
 * - 止损规则：-30% 无条件止损
 */

const { ethers } = require('ethers');
const cron = require('node-cron');
const moment = require('moment');

// 加载配置
require('dotenv').config();

// 策略配置
const STRATEGY = {
  // 风险控制
  maxLossPerTrade: 0.02,      // 单笔最大亏损 2%
  maxPositionPerToken: 0.10,  // 单个代币最大持仓 10%
  stopLoss: -0.30,            // 止损线 -30%
  
  // 止盈规则
  takeProfit1: 0.50,         // 第一止盈 +50%，卖 50%
  takeProfit2: 1.00,          // 第二止盈 +100%，再卖 50%
  
  // 移动止盈
  trailingStop: -0.20,       // 回撤 20% 后止盈
  
  // 仓位分配
  corePosition: 0.50,        // 核心持仓 50%
  satellitePosition: 0.30,   // 卫星持仓 30%
  hotPosition: 0.20,         // 热点参与 20%
};

// 持仓管理
class PositionManager {
  constructor(initialCapital = 1000) {
    this.positions = new Map();
    this.totalCapital = initialCapital;
    this.completedTrades = [];
  }
  
  // 设置总资金
  setCapital(amount) {
    this.totalCapital = amount;
  }
  
  // 计算单笔仓位
  calculatePositionSize(capital, stopLossPercent) {
    const riskAmount = capital * STRATEGY.maxLossPerTrade;
    const positionSize = riskAmount / Math.abs(stopLossPercent);
    return Math.min(positionSize, capital * STRATEGY.maxPositionPerToken);
  }
  
  // 开仓
  openPosition(token, direction, size, entryPrice, stopLoss, takeProfits) {
    const position = {
      token,
      direction,              // 'long' or 'short'
      size,
      entryPrice,
      currentPrice: entryPrice,
      stopLoss,
      takeProfits,           // [{price, percent}]
      status: 'open',
      openedAt: moment().toISOString(),
      pnlPercent: 0,
    };
    
    this.positions.set(token, position);
    console.log(`✅ 开仓: ${token} ${direction} @ ${entryPrice} (金额: ${size})`);
    
    return position;
  }
  
  // 更新价格
  updatePrice(token, newPrice) {
    const position = this.positions.get(token);
    if (!position) return;
    
    position.currentPrice = newPrice;
    position.pnlPercent = this.calculatePnL(position);
    
    // 检查止盈止损
    this.checkExitConditions(position);
  }
  
  // 计算盈亏
  calculatePnL(position) {
    if (position.direction === 'long') {
      return (position.currentPrice - position.entryPrice) / position.entryPrice;
    } else {
      return (position.entryPrice - position.currentPrice) / position.entryPrice;
    }
  }
  
  // 检查退出条件
  checkExitConditions(position) {
    const pnl = position.pnlPercent;
    
    // 止损检查
    if (pnl <= position.stopLoss) {
      console.log(`🛑 止损触发: ${position.token} (${(pnl * 100).toFixed(2)}%)`);
      this.closePosition(position.token, 'stop_loss');
      return;
    }
    
    // 止盈检查
    for (let i = 0; i < position.takeProfits.length; i++) {
      const tp = position.takeProfits[i];
      if (pnl >= tp.percent && !position.tpExecuted?.[i]) {
        console.log(`🎯 止盈${i + 1}触发: ${position.token} (+${(pnl * 100).toFixed(2)}%)`);
        this.executePartialTakeProfit(position.token, tp.percent);
      }
    }
    
    // 移动止盈检查
    if (pnl >= STRATEGY.takeProfit1 && pnl <= STRATEGY.takeProfit1 + Math.abs(STRATEGY.trailingStop)) {
      if (pnl - position.peakPnL >= Math.abs(STRATEGY.trailingStop)) {
        console.log(`🏃 移动止盈触发: ${position.token} (回撤达标)`);
        this.closePosition(position.token, 'trailing_stop');
      }
    }
    
    // 更新峰值
    if (!position.peakPnL || pnl > position.peakPnL) {
      position.peakPnL = pnl;
    }
  }
  
  // 执行部分止盈
  executePartialTakeProfit(token, targetPercent) {
    const position = this.positions.get(token);
    if (!position) return;
    
    position.tpExecuted = position.tpExecuted || [];
    const tpIndex = position.takeProfits.findIndex(tp => tp.percent === targetPercent);
    position.tpExecuted[tpIndex] = true;
    
    // 卖出部分仓位
    const sellPercent = 0.50; // 每次卖 50%
    console.log(`📤 部分止盈: 卖出 ${token} 的 ${sellPercent * 100}%`);
  }
  
  // 平仓
  closePosition(token, reason) {
    const position = this.positions.get(token);
    if (!position) return;
    
    position.status = 'closed';
    position.closedAt = moment().toISOString();
    position.closeReason = reason;
    position.finalPnL = position.pnlPercent;
    
    this.completedTrades.push(position);
    this.positions.delete(token);
    
    console.log(`🚪 平仓: ${token} (原因: ${reason}, 盈亏: ${(position.finalPnL * 100).toFixed(2)}%)`);
    
    return position;
  }
  
  // 获取统计
  getStats() {
    const trades = this.completedTrades;
    const wins = trades.filter(t => t.finalPnL > 0);
    const losses = trades.filter(t => t.finalPnL <= 0);
    
    return {
      totalTrades: trades.length,
      wins: wins.length,
      losses: losses.length,
      winRate: trades.length ? wins.length / trades.length : 0,
      totalPnL: trades.reduce((sum, t) => sum + t.finalPnL, 0),
      avgWin: wins.length ? wins.reduce((sum, t) => sum + t.finalPnL, 0) / wins.length : 0,
      avgLoss: losses.length ? losses.reduce((sum, t) => sum + t.finalPnL, 0) / losses.length : 0,
      avgPnL: trades.length ? trades.reduce((sum, t) => sum + t.finalPnL, 0) / trades.length : 0,
    };
  }
}

// 交易执行器
class TradingExecutor {
  constructor(walletConfig) {
    this.isPaperMode = !walletConfig.privateKey;
    this.address = walletConfig.walletAddress || 'PAPER_WALLET';
    
    if (!this.isPaperMode) {
      this.provider = new ethers.JsonRpcProvider(walletConfig.rpcUrl);
      this.wallet = new ethers.Wallet(walletConfig.privateKey, this.provider);
      this.address = this.wallet.address;
    }
    
    console.log(`📍 钱包模式: ${this.isPaperMode ? '🔹 模拟' : '🔴 实盘'}`);
  }
  
  // 执行买入
  async buy(tokenAddress, amountIn, slippage = 0.01) {
    if (this.isPaperMode) {
      return { 
        status: 'paper', 
        type: 'BUY', 
        token: tokenAddress, 
        amount: amountIn,
        price: amountIn, // 模拟价格
        timestamp: new Date().toISOString() 
      };
    }
    console.log(`🛒 买入: ${tokenAddress} (金额: ${amountIn})`);
    return { status: 'pending', txHash: null };
  }
  
  // 执行卖出
  async sell(tokenAddress, amountOut, slippage = 0.01) {
    if (this.isPaperMode) {
      return { 
        status: 'paper', 
        type: 'SELL', 
        token: tokenAddress, 
        amount: amountOut,
        price: amountOut, // 模拟价格
        timestamp: new Date().toISOString() 
      };
    }
    console.log(`📤 卖出: ${tokenAddress} (金额: ${amountOut})`);
    return { status: 'pending', txHash: null };
  }
  
  // 获取余额
  async getBalance(tokenAddress) {
    if (this.isPaperMode) {
      return { 
        ETH: 1.0, 
        USDC: 1000,
        paperMode: true 
      };
    }
    if (tokenAddress === 'ETH') {
      return await this.provider.getBalance(this.address);
    }
    return ethers.ZeroAddress;
  }
}

// 主交易引擎
class TradingEngine {
  constructor() {
    this.positionManager = new PositionManager();
    this.executor = null;
    this.isRunning = false;
  }
  
  // 初始化
  initialize(walletConfig, initialCapital = 1000) {
    this.positionManager = new PositionManager(initialCapital);
    this.executor = new TradingExecutor(walletConfig);
    console.log(`🚀 交易引擎初始化完成`);
    console.log(`📍 钱包地址: ${this.executor.address}`);
    console.log(`💰 初始资金: ${initialCapital} USD`);
  }
  
  // 启动引擎
  start() {
    this.isRunning = true;
    
    // 价格更新循环（每30秒）
    cron.schedule('*/30 * * * * *', () => {
      this.priceUpdateLoop();
    });
    
    // 止盈止损检查循环（每10秒）
    cron.schedule('*/10 * * * * *', () => {
      this.checkExitConditions();
    });
    
    // 每日复盘（每天 00:00）
    cron.schedule('0 0 * * *', () => {
      this.dailyReview();
    });
    
    console.log('✅ 交易引擎已启动');
  }
  
  // 价格更新循环
  async priceUpdateLoop() {
    for (const [token, position] of this.positionManager.positions) {
      try {
        // 获取实时价格
        const price = await this.fetchPrice(token);
        this.positionManager.updatePrice(token, price);
      } catch (error) {
        console.error(`❌ 价格更新失败: ${token}`, error.message);
      }
    }
  }
  
  // 获取价格
  async fetchPrice(token) {
    // 这里集成价格预言机
    return 0;
  }
  
  // 检查退出条件
  checkExitConditions() {
    for (const [token, position] of this.positionManager.positions) {
      this.positionManager.checkExitConditions(position);
    }
  }
  
  // 每日复盘
  dailyReview() {
    const stats = this.positionManager.getStats();
    console.log('='.repeat(50));
    console.log('📊 每日复盘报告');
    console.log('='.repeat(50));
    console.log(`总交易数: ${stats.totalTrades}`);
    console.log(`胜率: ${(stats.winRate * 100).toFixed(2)}%`);
    console.log(`总盈亏: ${(stats.totalPnL * 100).toFixed(2)}%`);
    console.log('='.repeat(50));
  }
  
  // 执行交易策略
  async executeStrategy(signal) {
    const { type, token, direction, confidence } = signal;
    
    // 根据置信度确定仓位
    const capital = this.positionManager.totalCapital;
    const riskFactor = confidence > 0.8 ? 0.10 : confidence > 0.6 ? 0.05 : 0.02;
    const size = capital * riskFactor;
    
    if (type === 'buy') {
      return this.executor.buy(token, size);
    } else if (type === 'sell') {
      return this.executor.sell(token, size);
    }
  }
}

// 导出
module.exports = {
  TradingEngine,
  PositionManager,
  TradingExecutor,
  STRATEGY,
};
