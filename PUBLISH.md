# 发布指南

本文档详细说明如何打包和发布Cursor API Testing MCP。

## 📦 发布方式

### 1. NPM包发布

#### 准备工作
```bash
# 1. 确保已登录NPM
npm login

# 2. 检查包名是否可用
npm view cursor-api-testing-mcp

# 3. 更新版本号
npm version patch  # 小版本更新
npm version minor  # 中版本更新
npm version major  # 大版本更新
```

#### 发布步骤
```bash
# 方法1: 使用npm脚本
npm run release

# 方法2: 手动发布
npm run clean
npm run build
npm publish
```

#### 测试安装
```bash
# 全局安装测试
npm install -g cursor-api-testing-mcp

# 本地安装测试
mkdir test-install
cd test-install
npm init -y
npm install cursor-api-testing-mcp
```

### 2. GitHub Release

#### 创建Release
```bash
# 1. 确保代码已提交
git add .
git commit -m "v2.0.0: 简化版发布"
git push origin main

# 2. 创建标签
git tag v2.0.0
git push origin v2.0.0

# 3. 在GitHub创建Release
# - 访问仓库的Releases页面
# - 点击"Create a new release"
# - 选择标签v2.0.0
# - 填写Release标题和描述
```

#### 自动化Release
创建`.github/workflows/release.yml`:

```yaml
name: Release

on:
  push:
    tags:
      - 'v*'

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '18'
          registry-url: 'https://registry.npmjs.org'
          
      - name: Install dependencies
        run: npm install
        
      - name: Build
        run: npm run build
        
      - name: Publish to NPM
        run: npm publish
        env:
          NODE_AUTH_TOKEN: \${{ secrets.NPM_TOKEN }}
          
      - name: Create GitHub Release
        uses: actions/create-release@v1
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        with:
          tag_name: \${{ github.ref }}
          release_name: Release \${{ github.ref }}
          draft: false
          prerelease: false
```

### 3. 打包为可执行文件

#### 使用pkg打包
```bash
# 安装pkg
npm install -g pkg

# 打包所有平台
pkg package.json

# 打包特定平台
pkg -t node18-win-x64 package.json
pkg -t node18-linux-x64 package.json
pkg -t node18-macos-x64 package.json
```

在package.json中添加pkg配置:
```json
{
  "pkg": {
    "scripts": ["dist/**/*.js"],
    "targets": ["node18-win-x64", "node18-linux-x64", "node18-macos-x64"],
    "outputPath": "build"
  }
}
```

### 4. Docker镜像

#### 创建Dockerfile
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY dist/ ./dist/

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

#### 构建和发布
```bash
# 构建镜像
docker build -t cursor-api-testing-mcp:latest .

# 标记版本
docker tag cursor-api-testing-mcp:latest cursor-api-testing-mcp:2.0.0

# 推送到Docker Hub
docker push cursor-api-testing-mcp:latest
docker push cursor-api-testing-mcp:2.0.0
```

## 📋 发布检查清单

### 发布前检查
- [ ] 代码已完全测试
- [ ] 版本号已更新
- [ ] README.md已更新
- [ ] CHANGELOG.md已更新
- [ ] 所有依赖都是稳定版本
- [ ] 代码已通过linting检查
- [ ] 构建成功无错误

### 发布步骤
- [ ] 运行测试: `npm test`
- [ ] 清理构建: `npm run clean`
- [ ] 重新构建: `npm run build`
- [ ] 创建包: `npm run package`
- [ ] 测试安装: 在新目录测试npm install
- [ ] 发布: `npm publish`
- [ ] 创建Git标签
- [ ] 推送到GitHub
- [ ] 创建GitHub Release

### 发布后验证
- [ ] NPM包可正常安装
- [ ] GitHub Release已创建
- [ ] 文档链接正常
- [ ] 版本标签正确
- [ ] 下载链接有效

## 🔧 配置示例

### 用户安装后的配置

#### 全局安装配置
```json
{
  "mcp": {
    "api-testing": {
      "command": "api-testing-mcp",
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

#### 本地安装配置
```json
{
  "mcp": {
    "api-testing": {
      "command": "node",
      "args": ["./node_modules/cursor-api-testing-mcp/dist/index.js"],
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

## 📈 版本管理

### 语义化版本控制
- **主版本号 (MAJOR)**: 不兼容的API修改
- **次版本号 (MINOR)**: 向下兼容的功能新增
- **修订号 (PATCH)**: 向下兼容的问题修正

### 版本发布流程
1. 开发分支: `feature/new-feature`
2. 合并到main: 创建PR并review
3. 更新版本: `npm version patch/minor/major`
4. 发布: `npm run release`
5. 创建标签: `git tag v2.0.0`
6. GitHub Release: 通过界面或自动化

## 🚨 注意事项

1. **NPM Token**: 确保NPM_TOKEN环境变量已设置
2. **权限检查**: 确保对npm包有发布权限
3. **测试覆盖**: 发布前确保所有功能已测试
4. **文档同步**: 确保README和文档与代码同步
5. **Breaking Changes**: 主版本升级时明确标注破坏性变更

## 📞 技术支持

如果发布过程中遇到问题，请：
1. 检查日志输出
2. 确认网络连接
3. 验证权限配置
4. 查看GitHub Issues
5. 联系维护团队
