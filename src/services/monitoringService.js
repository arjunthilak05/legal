import { logger } from '../config/logger.js';
import { dbService } from './databaseService.js';

class MonitoringService {
  constructor() {
    this.metrics = {
      requests: 0,
      errors: 0,
      responseTime: [],
      uptime: process.hrtime(),
      memoryUsage: process.memoryUsage(),
      lastHealthCheck: null
    };
    
    this.startTime = Date.now();
  }

  // Record request metrics
  recordRequest(req, res, responseTime) {
    this.metrics.requests++;
    this.metrics.responseTime.push(responseTime);
    
    // Keep only last 100 response times for average calculation
    if (this.metrics.responseTime.length > 100) {
      this.metrics.responseTime = this.metrics.responseTime.slice(-100);
    }
    
    if (res.statusCode >= 400) {
      this.metrics.errors++;
    }
    
    // Log slow requests
    if (responseTime > 5000) { // 5 seconds
      logger.warn('Slow request detected:', {
        method: req.method,
        url: req.originalUrl,
        responseTime: `${responseTime}ms`,
        statusCode: res.statusCode
      });
    }
  }

  // Get current metrics
  getMetrics() {
    const now = Date.now();
    const uptimeMs = now - this.startTime;
    
    return {
      uptime: {
        ms: uptimeMs,
        seconds: Math.floor(uptimeMs / 1000),
        human: this.formatUptime(uptimeMs)
      },
      requests: {
        total: this.metrics.requests,
        errors: this.metrics.errors,
        errorRate: this.metrics.requests > 0 ? (this.metrics.errors / this.metrics.requests * 100).toFixed(2) + '%' : '0%'
      },
      performance: {
        averageResponseTime: this.metrics.responseTime.length > 0 
          ? Math.round(this.metrics.responseTime.reduce((a, b) => a + b, 0) / this.metrics.responseTime.length)
          : 0,
        minResponseTime: this.metrics.responseTime.length > 0 ? Math.min(...this.metrics.responseTime) : 0,
        maxResponseTime: this.metrics.responseTime.length > 0 ? Math.max(...this.metrics.responseTime) : 0
      },
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
        external: Math.round(process.memoryUsage().external / 1024 / 1024),
        rss: Math.round(process.memoryUsage().rss / 1024 / 1024)
      },
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        pid: process.pid
      },
      timestamp: new Date().toISOString()
    };
  }

  // Health check
  async performHealthCheck() {
    const healthStatus = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {}
    };

    try {
      // Database health check
      try {
        const dbHealth = await dbService.healthCheck();
        healthStatus.checks.database = dbHealth;
      } catch (error) {
        healthStatus.checks.database = {
          status: 'unhealthy',
          error: error.message
        };
        healthStatus.status = 'degraded';
      }

      // Memory check
      const memUsage = process.memoryUsage();
      const memUsagePercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      
      healthStatus.checks.memory = {
        status: memUsagePercent > 90 ? 'warning' : 'healthy',
        heapUsed: `${Math.round(memUsage.heapUsed / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
        usage: `${memUsagePercent.toFixed(2)}%`
      };

      if (memUsagePercent > 90) {
        healthStatus.status = 'warning';
      }

      // File system check (uploads directory)
      try {
        const fs = await import('fs/promises');
        await fs.access('./uploads');
        healthStatus.checks.filesystem = { status: 'healthy' };
      } catch (error) {
        healthStatus.checks.filesystem = {
          status: 'unhealthy',
          error: 'Uploads directory not accessible'
        };
        healthStatus.status = 'degraded';
      }

      // Environment check
      const requiredEnvVars = ['OPENROUTER_API_KEY', 'JWT_SECRET'];
      const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);
      
      healthStatus.checks.environment = {
        status: missingEnvVars.length === 0 ? 'healthy' : 'warning',
        missingVariables: missingEnvVars
      };

      if (missingEnvVars.length > 0) {
        healthStatus.status = 'warning';
      }

      this.metrics.lastHealthCheck = healthStatus;
      
      if (healthStatus.status !== 'healthy') {
        logger.warn('Health check completed with issues:', healthStatus);
      } else {
        logger.info('Health check completed successfully');
      }

      return healthStatus;

    } catch (error) {
      logger.error('Health check failed:', error);
      return {
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  // Start periodic health checks
  startPeriodicHealthChecks(intervalMs = 60000) { // Default: 1 minute
    setInterval(async () => {
      await this.performHealthCheck();
    }, intervalMs);
    
    logger.info(`Started periodic health checks every ${intervalMs / 1000} seconds`);
  }

  // Format uptime in human readable format
  formatUptime(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }

  // Alert thresholds
  checkAlerts() {
    const alerts = [];
    const metrics = this.getMetrics();

    // High error rate
    if (parseFloat(metrics.requests.errorRate) > 10) {
      alerts.push({
        type: 'high_error_rate',
        message: `Error rate is ${metrics.requests.errorRate}`,
        severity: 'warning'
      });
    }

    // High memory usage
    if (metrics.memory.used > 500) { // 500MB
      alerts.push({
        type: 'high_memory_usage',
        message: `Memory usage is ${metrics.memory.used}MB`,
        severity: 'warning'
      });
    }

    // Slow response time
    if (metrics.performance.averageResponseTime > 2000) { // 2 seconds
      alerts.push({
        type: 'slow_response_time',
        message: `Average response time is ${metrics.performance.averageResponseTime}ms`,
        severity: 'warning'
      });
    }

    if (alerts.length > 0) {
      logger.warn('Performance alerts detected:', alerts);
    }

    return alerts;
  }

  // Log system information
  logSystemInfo() {
    const info = {
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch,
      memory: process.memoryUsage(),
      env: process.env.NODE_ENV,
      pid: process.pid,
      uptime: process.uptime()
    };

    logger.info('System information:', info);
  }

  // Reset metrics (useful for testing)
  resetMetrics() {
    this.metrics = {
      requests: 0,
      errors: 0,
      responseTime: [],
      uptime: process.hrtime(),
      memoryUsage: process.memoryUsage(),
      lastHealthCheck: null
    };
    this.startTime = Date.now();
    logger.info('Metrics reset');
  }
}

export const monitoringService = new MonitoringService();
export default MonitoringService;