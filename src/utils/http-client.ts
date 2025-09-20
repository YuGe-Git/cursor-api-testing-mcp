/**
 * HTTP 客户端工具
 * 支持认证、超时、重试等功能
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { HTTPClientConfig, APITestResult } from '../types/index.js';

export class HTTPClient {
  private client: AxiosInstance;
  private config: HTTPClientConfig;

  constructor(config: Partial<HTTPClientConfig> = {}) {
    this.config = {
      timeout: config.timeout || 5000,
      retries: config.retries || 3,
      retryDelay: config.retryDelay || 1000,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Cursor-API-Testing-MCP/1.0.0',
        ...config.headers
      },
      ...config
    };

    this.client = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: this.config.headers
    });

    this.setupInterceptors();
  }

  /**
   * 设置请求和响应拦截器
   */
  private setupInterceptors(): void {
    // 请求拦截器 - 添加认证头
    this.client.interceptors.request.use(
      (config) => {
        if (this.config.auth) {
          this.addAuthHeader(config);
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // 响应拦截器 - 处理错误和重试
    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        const config = error.config;
        
        if (!config || !config.retryCount) {
          config.retryCount = 0;
        }

        // 如果是网络错误且未达到重试限制
        if (this.shouldRetry(error) && config.retryCount < this.config.retries) {
          config.retryCount += 1;
          
          // 等待重试延迟
          await this.delay(this.config.retryDelay * config.retryCount);
          
          console.error(`🔄 重试请求 (${config.retryCount}/${this.config.retries}): ${config.url}`);
          return this.client(config);
        }

        return Promise.reject(error);
      }
    );
  }

  /**
   * 添加认证头
   */
  private addAuthHeader(config: AxiosRequestConfig): void {
    if (!this.config.auth) return;

    const { type, token, username, password, apiKey, keyHeader } = this.config.auth;

    switch (type) {
      case 'bearer':
      case 'jwt':
        if (token) {
          config.headers = {
            ...config.headers,
            'Authorization': token.startsWith('Bearer ') ? token : `Bearer ${token}`
          };
        }
        break;
      
      case 'api-key':
        if (apiKey && keyHeader) {
          config.headers = {
            ...config.headers,
            [keyHeader]: apiKey
          };
        }
        break;
      
      case 'basic':
        if (username && password) {
          const credentials = Buffer.from(`${username}:${password}`).toString('base64');
          config.headers = {
            ...config.headers,
            'Authorization': `Basic ${credentials}`
          };
        }
        break;
    }
  }

  /**
   * 判断是否应该重试
   */
  private shouldRetry(error: any): boolean {
    // 网络错误
    if (!error.response) {
      return true;
    }

    // 5xx 服务器错误
    const status = error.response.status;
    return status >= 500 && status <= 599;
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 执行 API 测试
   */
  public async testEndpoint(
    endpoint: string,
    method: string,
    data?: any,
    customConfig?: Partial<AxiosRequestConfig>
  ): Promise<APITestResult> {
    const startTime = Date.now();
    const timestamp = new Date().toISOString();

    try {
      const config: AxiosRequestConfig = {
        method: method.toLowerCase() as any,
        url: endpoint,
        ...customConfig
      };

      if (data && ['POST', 'PUT', 'PATCH'].includes(method.toUpperCase())) {
        config.data = data;
      } else if (data && method.toUpperCase() === 'GET') {
        config.params = data;
      }

      console.error(`🚀 测试 ${method} ${endpoint}`);
      const response: AxiosResponse = await this.client(config);
      const responseTime = Date.now() - startTime;

      return {
        endpoint,
        method,
        status: 'success',
        statusCode: response.status,
        responseTime,
        responseData: response.data, // 完整的响应数据
        responseHeaders: response.headers as Record<string, string>, // 响应头
        timestamp
      };

    } catch (error: any) {
      const responseTime = Date.now() - startTime;
      const errorMessage = error.message || '未知错误';
      const statusCode = error.response?.status || 0;

      // 分类错误
      const errorCategory = this.categorizeError(error);

      return {
        endpoint,
        method,
        status: responseTime >= this.config.timeout ? 'timeout' : 'failed',
        statusCode,
        responseTime,
        responseData: error.response?.data, // 错误响应的数据
        responseHeaders: error.response?.headers as Record<string, string>, // 错误响应的头
        errorMessage,
        errorCategory,
        timestamp
      };
    }
  }

  /**
   * 错误分类
   */
  private categorizeError(error: any): APITestResult['errorCategory'] {
    if (!error.response) {
      return 'network';
    }

    const status = error.response.status;

    if (status === 400) {
      return 'validation';
    } else if (status === 401 || status === 403) {
      return 'auth';
    } else if (status >= 500) {
      return 'server';
    } else if (status >= 400 && status < 500) {
      return 'business';
    }

    return 'network';
  }

  /**
   * 批量测试端点
   */
  public async testEndpointsBatch(
    tests: Array<{
      endpoint: string;
      method: string;
      data?: any;
      config?: Partial<AxiosRequestConfig>;
    }>,
    concurrentLimit: number = 5
  ): Promise<APITestResult[]> {
    const results: APITestResult[] = [];
    
    // 分批处理以控制并发数
    for (let i = 0; i < tests.length; i += concurrentLimit) {
      const batch = tests.slice(i, i + concurrentLimit);
      
      const batchPromises = batch.map(test => 
        this.testEndpoint(test.endpoint, test.method, test.data, test.config)
      );
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
      
      // 小延迟避免服务器过载
      if (i + concurrentLimit < tests.length) {
        await this.delay(100);
      }
    }
    
    return results;
  }

  /**
   * 更新认证配置
   */
  public updateAuth(auth: HTTPClientConfig['auth']): void {
    this.config.auth = auth;
  }

  /**
   * 更新基础配置
   */
  public updateConfig(config: Partial<HTTPClientConfig>): void {
    this.config = { ...this.config, ...config };
    
    // 重新创建客户端以应用新配置
    this.client = axios.create({
      baseURL: this.config.baseURL,
      timeout: this.config.timeout,
      headers: this.config.headers
    });
    
    this.setupInterceptors();
  }

  /**
   * 获取当前配置
   */
  public getConfig(): HTTPClientConfig {
    return { ...this.config };
  }
}
