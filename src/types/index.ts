/**
 * Cursor API Testing MCP - 核心类型定义
 * 严格按照文档规范定义所有接口和类型
 */

// MCP 工具响应格式（符合 MCP 规范）
export interface MCPToolResponse {
  content: Array<
    | {
        type: "text";
        text: string;
      }
    | {
        type: "resource_link";
        uri: string;
        name: string;
        description?: string;
      }
  >;
  isError?: boolean;
}

// 测试结果数据结构（内部使用）
export interface APITestResult {
  endpoint: string;
  method: string;
  status: 'success' | 'failed' | 'timeout';
  statusCode: number;
  responseTime: number;
  responseData?: any; // 完整的响应数据
  responseHeaders?: Record<string, string>; // 响应头
  errorMessage?: string;
  errorCategory?: 'validation' | 'auth' | 'server' | 'business' | 'network';
  suggestions?: string[];
  timestamp: string;
}

// 错误分析结果
export interface ErrorAnalysisResult {
  pattern: string;
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  fixSuggestions: string[];
  affectedEndpoints: string[];
  documentationLinks?: string[];
}

// 测试进度信息
export interface TestProgress {
  currentModule: string;
  completedTests: number;
  totalTests: number;
  failedTests: number;
  elapsedTime: number;
  estimatedRemaining: number;
  currentEndpoint?: string;
}

// Swagger/OpenAPI 相关类型
export interface SwaggerEndpoint {
  path: string;
  method: string;
  operationId?: string;
  tags?: string[];
  summary?: string;
  description?: string;
  parameters?: SwaggerParameter[];
  requestBody?: SwaggerRequestBody;
  responses?: Record<string, SwaggerResponse>;
  security?: SwaggerSecurityRequirement[];
}

export interface SwaggerParameter {
  name: string;
  in: 'query' | 'path' | 'header' | 'cookie';
  required?: boolean;
  schema?: SwaggerSchema;
  description?: string;
}

export interface SwaggerRequestBody {
  required?: boolean;
  content?: Record<string, {
    schema?: SwaggerSchema;
  }>;
}

export interface SwaggerResponse {
  description: string;
  content?: Record<string, {
    schema?: SwaggerSchema;
  }>;
}

export interface SwaggerSchema {
  type?: string;
  format?: string;
  properties?: Record<string, SwaggerSchema>;
  required?: string[];
  items?: SwaggerSchema;
  enum?: any[];
  example?: any;
  default?: any;
}

export interface SwaggerSecurityRequirement {
  [key: string]: string[];
}

// HTTP 客户端配置
export interface HTTPClientConfig {
  baseURL?: string;
  timeout: number;
  retries: number;
  retryDelay: number;
  headers: Record<string, string>;
  auth?: {
    type: 'bearer' | 'jwt' | 'api-key' | 'basic';
    token?: string;
    username?: string;
    password?: string;
    apiKey?: string;
    keyHeader?: string;
  };
}

// 测试环境配置
export interface TestEnvironmentConfig {
  base_url: string;
  timeout: number;
  concurrent_limit: number;
  auth_config?: {
    type: string;
    token?: string;
    username?: string;
    password?: string;
  };
}

// 测试数据生成配置
export interface TestDataConfig {
  json_schema: SwaggerSchema;
  data_type: 'create' | 'update' | 'query';
  dependencies?: string[];
}

// 批量测试配置
export interface BatchTestConfig {
  module_name: string;
  endpoints: string[];
  concurrent_limit: number;
  auth_token?: string;
}

// 错误模式定义
export interface ErrorPattern {
  category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  suggestions: string[];
  affectedPattern: RegExp;
  documentationLinks?: string[];
}

// 测试报告模板配置
export interface ReportTemplate {
  language: 'zh' | 'en';
  sections: Array<'summary' | 'module_results' | 'error_analysis' | 'performance_metrics' | 'recommendations'>;
  format: 'markdown' | 'html' | 'json';
  include_charts: boolean;
}

// 测试统计信息
export interface TestStatistics {
  total_endpoints: number;
  success_count: number;
  failed_count: number;
  timeout_count: number;
  success_rate: number;
  total_response_time: number;
  average_response_time: number;
  error_distribution: Record<string, number>;
}

// 模块测试结果
export interface ModuleTestResult {
  module_name: string;
  endpoints: APITestResult[];
  statistics: TestStatistics;
  start_time: string;
  end_time: string;
  duration: number;
}

// 完整测试报告数据
export interface FullTestReport {
  project_name: string;
  test_timestamp: string;
  overall_statistics: TestStatistics;
  module_results: ModuleTestResult[];
  error_analysis: ErrorAnalysisResult[];
  performance_metrics: {
    fastest_endpoint: APITestResult;
    slowest_endpoint: APITestResult;
    response_time_distribution: Record<string, number>;
  };
  recommendations: string[];
}

// 清理类型枚举
export type CleanupType = 'all' | 'failed_tests' | 'temp_data';

// HTTP 方法枚举
export type HTTPMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

// 测试环境枚举
export type TestEnvironment = 'development' | 'testing' | 'production';
