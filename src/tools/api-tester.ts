/**
 * API 测试执行器
 * 负责执行单个和批量 API 测试
 */

import { HTTPClient } from '../utils/http-client.js';
import { APITestResult, HTTPMethod, HTTPClientConfig } from '../types/index.js';

export interface APITestConfig {
  endpoint: string;
  method: HTTPMethod;
  authToken?: string;
  testData?: any;
  timeout?: number;
  headers?: Record<string, string>;
}

export class APITester {
  private httpClient: HTTPClient;
  private defaultConfig: Partial<HTTPClientConfig>;

  constructor(config: Partial<HTTPClientConfig> = {}) {
    this.defaultConfig = config;
    this.httpClient = new HTTPClient(config);
  }

  /**
   * 测试单个 API 端点
   */
  public async testSingleEndpoint(config: APITestConfig): Promise<APITestResult> {
    try {
      // 更新认证配置
      if (config.authToken) {
        this.httpClient.updateAuth({
          type: config.authToken.toLowerCase().startsWith('bearer') ? 'bearer' : 'jwt',
          token: config.authToken
        });
      }

      // 更新超时配置
      if (config.timeout) {
        this.httpClient.updateConfig({ timeout: config.timeout });
      }

      // 执行API测试
      const result = await this.httpClient.testEndpoint(
        config.endpoint,
        config.method,
        config.testData,
        {
          headers: config.headers
        }
      );

      return result;

    } catch (error: any) {
      // 如果HTTPClient没有捕获到错误，在这里处理
      return {
        endpoint: config.endpoint,
        method: config.method,
        status: 'failed',
        statusCode: 0,
        responseTime: 0,
        errorMessage: error.message || '未知错误',
        errorCategory: 'network',
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 批量测试端点
   */
  public async testEndpointsBatch(
    configs: APITestConfig[],
    concurrentLimit: number = 5
  ): Promise<APITestResult[]> {
    console.error(`🚀 开始批量测试，共 ${configs.length} 个端点，并发限制 ${concurrentLimit}`);

    const tests = configs.map(config => ({
      endpoint: config.endpoint,
      method: config.method,
      data: config.testData,
      config: {
        headers: {
          ...config.headers,
          ...(config.authToken ? {
            'Authorization': config.authToken.startsWith('Bearer ') 
              ? config.authToken 
              : `Bearer ${config.authToken}`
          } : {})
        },
        timeout: config.timeout
      }
    }));

    const results = await this.httpClient.testEndpointsBatch(tests, concurrentLimit);
    
    console.error(`✅ 批量测试完成，成功: ${results.filter(r => r.status === 'success').length}/${results.length}`);
    
    return results;
  }

  /**
   * 测试端点健康状况
   */
  public async healthCheck(endpoints: string[]): Promise<{
    healthy: number;
    unhealthy: number;
    results: APITestResult[];
    summary: string;
  }> {
    console.error(`🏥 开始健康检查，检查 ${endpoints.length} 个端点`);

    const configs: APITestConfig[] = endpoints.map(endpoint => ({
      endpoint,
      method: 'GET',
      timeout: 3000 // 健康检查使用较短超时
    }));

    const results = await this.testEndpointsBatch(configs, 10); // 健康检查可以更高并发

    const healthy = results.filter(r => r.status === 'success').length;
    const unhealthy = results.length - healthy;
    const healthRate = ((healthy / results.length) * 100).toFixed(1);

    const summary = `健康检查完成: ${healthy}/${results.length} 个端点正常 (${healthRate}%)`;
    
    return {
      healthy,
      unhealthy,
      results,
      summary
    };
  }

  /**
   * 性能基准测试
   */
  public async benchmarkEndpoint(
    config: APITestConfig,
    iterations: number = 10
  ): Promise<{
    averageResponseTime: number;
    minResponseTime: number;
    maxResponseTime: number;
    successRate: number;
    results: APITestResult[];
  }> {
    console.error(`📊 开始性能基准测试: ${config.method} ${config.endpoint}, ${iterations} 次迭代`);

    const results: APITestResult[] = [];
    
    for (let i = 0; i < iterations; i++) {
      const result = await this.testSingleEndpoint(config);
      results.push(result);
      
      // 小延迟避免过度压力
      await this.delay(100);
    }

    const successfulResults = results.filter(r => r.status === 'success');
    const responseTimes = successfulResults.map(r => r.responseTime);
    
    const averageResponseTime = responseTimes.length > 0 
      ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length 
      : 0;
    
    const minResponseTime = responseTimes.length > 0 ? Math.min(...responseTimes) : 0;
    const maxResponseTime = responseTimes.length > 0 ? Math.max(...responseTimes) : 0;
    const successRate = (successfulResults.length / results.length) * 100;

    console.error(`📈 基准测试完成: 平均响应时间 ${averageResponseTime.toFixed(0)}ms, 成功率 ${successRate.toFixed(1)}%`);

    return {
      averageResponseTime,
      minResponseTime,
      maxResponseTime,
      successRate,
      results
    };
  }

  /**
   * 分析测试结果
   */
  public analyzeResults(results: APITestResult[]): {
    summary: {
      total: number;
      successful: number;
      failed: number;
      timeouts: number;
      successRate: number;
      averageResponseTime: number;
    };
    errorDistribution: Record<string, number>;
    slowestEndpoints: APITestResult[];
    fastestEndpoints: APITestResult[];
  } {
    const successful = results.filter(r => r.status === 'success');
    const failed = results.filter(r => r.status === 'failed');
    const timeouts = results.filter(r => r.status === 'timeout');

    const successRate = (successful.length / results.length) * 100;
    const averageResponseTime = successful.length > 0
      ? successful.reduce((sum, r) => sum + r.responseTime, 0) / successful.length
      : 0;

    // 错误分布统计
    const errorDistribution: Record<string, number> = {};
    results.forEach(result => {
      if (result.status !== 'success' && result.errorCategory) {
        errorDistribution[result.errorCategory] = (errorDistribution[result.errorCategory] || 0) + 1;
      }
    });

    // 最慢和最快的端点
    const sortedByTime = [...successful].sort((a, b) => b.responseTime - a.responseTime);
    const slowestEndpoints = sortedByTime.slice(0, 3);
    const fastestEndpoints = sortedByTime.slice(-3).reverse();

    return {
      summary: {
        total: results.length,
        successful: successful.length,
        failed: failed.length,
        timeouts: timeouts.length,
        successRate,
        averageResponseTime
      },
      errorDistribution,
      slowestEndpoints,
      fastestEndpoints
    };
  }

  /**
   * 格式化测试结果为文本报告
   */
  public formatTestResult(result: APITestResult): string {
    const statusIcon = result.status === 'success' ? '✅' : 
                      result.status === 'timeout' ? '⏰' : '❌';
    
    let report = `${statusIcon} ${result.method} ${result.endpoint}\n`;
    report += `   状态码: ${result.statusCode}\n`;
    report += `   响应时间: ${result.responseTime}ms\n`;
    
    if (result.errorMessage) {
      report += `   错误信息: ${result.errorMessage}\n`;
    }
    
    if (result.errorCategory) {
      report += `   错误分类: ${result.errorCategory}\n`;
    }
    
    if (result.suggestions && result.suggestions.length > 0) {
      report += `   建议: ${result.suggestions.join(', ')}\n`;
    }
    
    return report;
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 更新HTTP客户端配置
   */
  public updateConfig(config: Partial<HTTPClientConfig>): void {
    this.httpClient.updateConfig(config);
  }

  /**
   * 获取当前配置
   */
  public getConfig(): HTTPClientConfig {
    return this.httpClient.getConfig();
  }
}
