/**
 * 🔮 预测分析引擎 v1.0
 * 
 * 功能：
 * - Polymarket 市场数据分析
 * - 事件驱动预测
 * - 均值回归策略
 * - 流动性套利识别
 * - 信息套利分析
 */

const axios = require('axios');
const moment = require('moment');

// 配置
const CONFIG = {
  polymarketApi: 'https://clob.polymarket.com',
  hodlaiApi: 'https://api.hodlai.fun/v1/chat/completions',
  apiKey: process.env.HODLAI_API_KEY || '',
  
  // 策略参数
  minLiquidity: 100000,       // 最小流动性 $100K
  maxConfidenceThreshold: 0.7, // 高置信度阈值
  minConfidenceThreshold: 0.3, // 低置信度阈值
  
  // 交易参数
  highConfidencePosition: 0.10,  // 高置信度仓位 10%
  lowConfidencePosition: 0.02,    // 低置信度仓位 2%
  maxTotalPosition: 0.50,         // 最大总仓位 50%
};

// 市场数据结构
class MarketData {
  constructor(data) {
    this.id = data.id;
    this.question = data.question;
    this.slug = data.slug;
    this.volume = data.volume || 0;
    this.yesPrice = data.yesPrice || 0;
    this.noPrice = data.noPrice || 0;
    this.outcome = data.outcome || 'UNKNOWN';
    this.endsAt = data.endsAt || null;
    this.resolved = data.resolved || false;
  }
  
  // 计算隐含概率
  get impliedProbability() {
    return this.yesPrice; // Polymarket 价格 = 隐含概率
  }
  
  // 计算风险回报比
  get riskRewardRatio() {
    const risk = 1 - this.yesPrice;
    const reward = this.yesPrice;
    return risk / reward;
  }
  
  // 是否高流动性
  get isHighLiquidity() {
    return this.volume >= CONFIG.minLiquidity;
  }
  
  // 是否短期市场
  get isShortTerm() {
    if (!this.endsAt) return false;
    const daysUntilEnd = moment(this.endsAt).diff(moment(), 'days');
    return daysUntilEnd <= 7;
  }
  
  // 转换为预测信号
  toSignal(analysis) {
    return {
      marketId: this.id,
      question: this.question,
      probability: this.impliedProbability,
      direction: analysis.direction,
      confidence: analysis.confidence,
      riskRewardRatio: this.riskRewardRatio,
      liquidity: this.volume,
      strategy: analysis.strategy,
      timestamp: moment().toISOString(),
    };
  }
}

// 预测分析引擎
class PredictionEngine {
  constructor() {
    this.markets = [];
    this.signals = [];
    this.predictions = [];
    this.hodlaiEnabled = true;
  }
  
  // 获取 Polymarket 市场数据
  async fetchMarkets(category = 'all') {
    try {
      // 这里调用实际的 Polymarket API
      const response = await axios.get(`${CONFIG.polymarketApi}/markets`, {
        params: { category, limit: 100 },
      });
      
      this.markets = response.data.map(m => new MarketData(m));
      console.log(`📊 获取到 ${this.markets.length} 个市场`);
      
      return this.markets;
    } catch (error) {
      console.error('❌ 获取市场数据失败:', error.message);
      return [];
    }
  }
  
  // 使用 HodlAI 进行深度分析
  async analyzeWithAI(market) {
    if (!this.hodlaiEnabled || !CONFIG.apiKey) {
      return this.basicAnalysis(market);
    }
    
    try {
      const prompt = `分析以下 Polymarket 预测市场：

市场: ${market.question}
当前价格: ${(market.yesPrice * 100).toFixed(1)}%
交易量: $${(market.volume / 1000000).toFixed(2)}M
结束时间: ${market.endsAt ? moment(market.endsAt).format('YYYY-MM-DD') : '未知'}

请提供：
1. 事件发生概率评估 (0-100%)
2. 置信度 (高/中/低)
3. 推荐策略 (买入/卖出/观望)
4. 风险回报比评估
5. 主要风险因素`;

      const response = await axios.post(CONFIG.hodlaiApi, {
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 500,
      }, {
        headers: {
          'Authorization': `Bearer ${CONFIG.apiKey}`,
          'Content-Type': 'application/json',
        },
      });
      
      return this.parseAIResponse(response.data.choices[0].message.content, market);
    } catch (error) {
      console.error('❌ AI 分析失败:', error.message);
      return this.basicAnalysis(market);
    }
  }
  
  // 基础分析（无 AI）
  basicAnalysis(market) {
    // 均值回归分析
    let direction = 'hold';
    let confidence = 0.5;
    let strategy = '观望';
    
    // 极端价格分析
    if (market.yesPrice > 0.90) {
      direction = 'no';
      confidence = 0.6;
      strategy = '均值回归：价格过高，考虑做空';
    } else if (market.yesPrice < 0.10) {
      direction = 'yes';
      confidence = 0.6;
      strategy = '均值回归：价格过低，考虑做多';
    } else if (market.yesPrice > 0.70) {
      direction = 'no';
      confidence = 0.4;
      strategy = '高估风险：价格已充分反映，可小仓位做空';
    } else if (market.yesPrice < 0.30) {
      direction = 'yes';
      confidence = 0.4;
      strategy = '低估机会：价格有上升空间，可小仓位做多';
    }
    
    // 高流动性 + 短期市场 = 高置信度
    if (market.isHighLiquidity && market.isShortTerm) {
      confidence += 0.2;
    }
    
    return {
      probability: market.yesPrice * 100,
      direction,
      confidence: Math.min(confidence, 0.95),
      strategy,
      source: 'basic_analysis',
    };
  }
  
  // 解析 AI 响应
  parseAIResponse(content, market) {
    // 简单解析 - 实际使用时需要更复杂的 NLP
    const lines = content.toLowerCase();
    
    let direction = 'hold';
    let confidence = 0.5;
    let strategy = '观望';
    
    if (lines.includes('买入') || lines.includes('做多') || lines.includes('yes')) {
      direction = 'yes';
    } else if (lines.includes('卖出') || lines.includes('做空') || lines.includes('no')) {
      direction = 'no';
    }
    
    if (lines.includes('高置信') || lines.includes('高')) {
      confidence = 0.8;
    } else if (lines.includes('中置信') || lines.includes('中')) {
      confidence = 0.6;
    } else if (lines.includes('低置信') || lines.includes('低')) {
      confidence = 0.4;
    }
    
    return {
      probability: market.yesPrice * 100,
      direction,
      confidence,
      strategy: content.substring(0, 100),
      source: 'ai_analysis',
    };
  }
  
  // 事件驱动分析
  eventDrivenAnalysis(market, eventData) {
    const { type, impact, timing } = eventData;
    
    let baseProbability = market.yesPrice;
    
    // 根据事件影响调整概率
    if (impact === 'positive' && type === market.direction) {
      baseProbability += 0.10;
    } else if (impact === 'negative' && type === market.direction) {
      baseProbability -= 0.10;
    }
    
    return {
      ...this.basicAnalysis(market),
      adjustedProbability: Math.min(Math.max(baseProbability, 0), 1),
      eventImpact: impact,
      eventTiming: timing,
    };
  }
  
  // 生成交易信号
  async generateSignals() {
    console.log('🔮 正在生成交易信号...');
    
    const signals = [];
    
    for (const market of this.markets) {
      // 跳过低流动性市场
      if (!market.isHighLiquidity) continue;
      
      // 获取分析结果
      const analysis = await this.analyzeWithAI(market);
      
      // 生成信号
      if (analysis.direction !== 'hold' && analysis.confidence >= CONFIG.minConfidenceThreshold) {
        const signal = market.toSignal(analysis);
        
        // 计算仓位
        signal.positionSize = this.calculatePositionSize(signal);
        
        signals.push(signal);
      }
    }
    
    // 按置信度排序
    signals.sort((a, b) => b.confidence - a.confidence);
    
    this.signals = signals;
    
    console.log(`📡 生成 ${signals.length} 个交易信号`);
    
    return signals;
  }
  
  // 计算仓位大小
  calculatePositionSize(signal) {
    let baseSize;
    
    if (signal.confidence >= CONFIG.maxConfidenceThreshold) {
      baseSize = CONFIG.highConfidencePosition;
    } else if (signal.confidence >= CONFIG.minConfidenceThreshold) {
      baseSize = CONFIG.lowConfidencePosition;
    } else {
      return 0;
    }
    
    // 根据风险回报比调整
    if (signal.riskRewardRatio < 1) {
      baseSize *= 0.5; // 降低高风险交易仓位
    } else if (signal.riskRewardRatio > 2) {
      baseSize *= 1.2; // 增加低风险交易仓位
    }
    
    return Math.min(baseSize, CONFIG.maxTotalPosition);
  }
  
  // 记录预测
  recordPrediction(signal, actualOutcome) {
    const prediction = {
      ...signal,
      actualOutcome,
      correct: signal.direction === actualOutcome,
      timestamp: moment().toISOString(),
    };
    
    this.predictions.push(prediction);
    
    return prediction;
  }
  
  // 计算预测准确率
  getAccuracy() {
    if (this.predictions.length === 0) return { accuracy: 0, total: 0 };
    
    const correct = this.predictions.filter(p => p.correct).length;
    
    return {
      accuracy: correct / this.predictions.length,
      total: this.predictions.length,
      correct,
    };
  }
  
  // 获取高置信度信号
  getHighConfidenceSignals(threshold = 0.7) {
    return this.signals.filter(s => s.confidence >= threshold);
  }
  
  // 获取统计报告
  getReport() {
    const accuracy = this.getAccuracy();
    
    return {
      timestamp: moment().toISOString(),
      totalMarkets: this.markets.length,
      totalSignals: this.signals.length,
      predictionAccuracy: accuracy,
      highConfidenceSignals: this.getHighConfidenceSignals().length,
      averageConfidence: this.signals.reduce((sum, s) => sum + s.confidence, 0) / this.signals.length || 0,
    };
  }
}

// 导出
module.exports = {
  PredictionEngine,
  MarketData,
  CONFIG,
};
