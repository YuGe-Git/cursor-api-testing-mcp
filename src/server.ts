/**
 * Cursor API Testing MCP Server - 简化版
 * 只包含核心API测试功能
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { APITester } from "./tools/api-tester.js";

// 创建 MCP 服务器实例
const server = new McpServer({
  name: "api-testing-mcp",
  version: "2.0.0"
});

/**
 * 工具1: 测试单个 API 端点
 */
server.registerTool(
  "test_api",
  {
    title: "测试 API 端点",
    description: "对指定的 API 端点执行测试",
    inputSchema: {
      endpoint: z.string().describe("API 端点路径"),
      method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']).describe("HTTP 方法"),
      auth_token: z.string().optional().describe("认证 Token"),
      test_data: z.any().optional().describe("测试数据"),
      timeout: z.number().default(5000).describe("超时时间（毫秒）")
    }
  },
  async ({ endpoint, method, auth_token, test_data, timeout }): Promise<any> => {
    try {
      console.error(`🚀 开始测试 API 端点: ${method} ${endpoint}`);
      
      const apiTester = new APITester();
      const result = await apiTester.testSingleEndpoint({
        endpoint,
        method,
        authToken: auth_token,
        testData: test_data,
        timeout
      });

      // 格式化结果
      const statusIcon = result.status === 'success' ? '✅' : 
                        result.status === 'timeout' ? '⏰' : '❌';
      
      let reportText = `${statusIcon} API 测试结果

端点信息:
- 方法: ${result.method}
- 路径: ${result.endpoint}
- 状态: ${result.status === 'success' ? '成功' : 
                result.status === 'timeout' ? '超时' : '失败'}

性能指标:
- HTTP状态码: ${result.statusCode}
- 响应时间: ${result.responseTime}ms
- 测试时间: ${result.timestamp}`;

      // 添加响应数据（完整的JSON）
      if (result.responseData !== undefined) {
        reportText += `\n\n响应数据:\n\`\`\`json\n${JSON.stringify(result.responseData, null, 2)}\n\`\`\``;
      }

      // 添加响应头信息
      if (result.responseHeaders && Object.keys(result.responseHeaders).length > 0) {
        const relevantHeaders = Object.entries(result.responseHeaders)
          .filter(([key]) => !key.toLowerCase().includes('date') && !key.toLowerCase().includes('connection'))
          .slice(0, 5); // 只显示前5个相关头信息
        
        if (relevantHeaders.length > 0) {
          reportText += `\n\n响应头 (主要):\n${relevantHeaders.map(([key, value]) => `- ${key}: ${value}`).join('\n')}`;
        }
      }

      if (result.errorMessage) {
        reportText += `\n\n错误信息:\n${result.errorMessage}`;
      }

      if (result.errorCategory) {
        reportText += `\n\n错误分类: ${result.errorCategory}`;
      }

      if (result.suggestions && result.suggestions.length > 0) {
        reportText += `\n\n修复建议:\n${result.suggestions.map(s => `- ${s}`).join('\n')}`;
      }

      return {
        content: [{
          type: "text",
          text: reportText
        }],
        isError: result.status !== 'success'
      };
      
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ API 测试执行失败: ${error instanceof Error ? error.message : '未知错误'}`
        }],
        isError: true
      };
    }
  }
);

/**
 * 工具2: 批量测试
 */
server.registerTool(
  "batch_test",
  {
    title: "批量测试",
    description: "批量测试多个 API 端点",
    inputSchema: {
      module_name: z.string().describe("模块名称"),
      endpoints: z.array(z.string()).describe("端点列表"),
      concurrent_limit: z.number().default(5).describe("并发限制"),
      auth_token: z.string().optional().describe("认证 Token")
    }
  },
  async ({ module_name, endpoints, concurrent_limit, auth_token }): Promise<any> => {
    try {
      console.error(`🚀 开始批量测试模块: ${module_name}, 端点数: ${endpoints.length}`);
      
      const apiTester = new APITester();
      
      // 构建测试配置
      const testConfigs = endpoints.map((endpoint: string) => {
        // 解析端点格式 "METHOD /path" 或只是 "/path"
        const parts = endpoint.trim().split(' ');
        let method = 'GET';
        let path = endpoint;
        
        if (parts.length === 2) {
          method = parts[0].toUpperCase();
          path = parts[1];
        }
        
        return {
          endpoint: path,
          method: method as any,
          authToken: auth_token
        };
      });
      
      // 执行批量测试
      const results = await apiTester.testEndpointsBatch(testConfigs, concurrent_limit);
      
      // 分析结果
      const analysis = apiTester.analyzeResults(results);
      
      // 生成详细报告
      let reportText = `✅ 批量测试完成 - ${module_name}

测试统计:
- 总端点数: ${analysis.summary.total}
- 成功: ${analysis.summary.successful}
- 失败: ${analysis.summary.failed}
- 超时: ${analysis.summary.timeouts}
- 成功率: ${analysis.summary.successRate.toFixed(1)}%
- 平均响应时间: ${analysis.summary.averageResponseTime.toFixed(0)}ms

并发配置: ${concurrent_limit}`;

      // 错误分布
      if (Object.keys(analysis.errorDistribution).length > 0) {
        reportText += `\n\n错误分布:\n${Object.entries(analysis.errorDistribution)
          .map(([category, count]) => `- ${category}: ${count}`)
          .join('\n')}`;
      }

      // 性能分析
      if (analysis.slowestEndpoints.length > 0) {
        reportText += `\n\n最慢端点 (响应时间):`;
        analysis.slowestEndpoints.forEach((result, index) => {
          reportText += `\n${index + 1}. ${result.method} ${result.endpoint} - ${result.responseTime}ms`;
        });
      }

      // 失败端点详情
      const failedResults = results.filter(r => r.status !== 'success');
      if (failedResults.length > 0) {
        reportText += `\n\n失败端点详情:`;
        failedResults.slice(0, 5).forEach(result => { // 只显示前5个
          reportText += `\n❌ ${result.method} ${result.endpoint} - ${result.errorMessage || '未知错误'}`;
        });
        
        if (failedResults.length > 5) {
          reportText += `\n... 还有 ${failedResults.length - 5} 个失败端点`;
        }
      }

      return {
        content: [{
          type: "text",
          text: reportText
        }, {
          type: "resource_link",
          uri: "batch_test_results://latest",
          name: "详细测试结果"
        }],
        isError: analysis.summary.successRate < 80 // 如果成功率低于80%则标记为错误
      };
      
    } catch (error) {
      return {
        content: [{
          type: "text",
          text: `❌ 批量测试失败: ${error instanceof Error ? error.message : '未知错误'}`
        }],
        isError: true
      };
    }
  }
);

/**
 * 启动 MCP 服务器
 */
export async function startServer(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("🚀 Cursor API Testing MCP Server started");
}

export { server };
