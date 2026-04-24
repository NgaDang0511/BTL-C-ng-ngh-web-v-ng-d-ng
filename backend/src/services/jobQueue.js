const Bull = require('bull');
const logger = require('../utils/logger');
const emailService = require('./emailService');

let emailQueue = null;
let reportQueue = null;

const initQueues = () => {
  const redisConfig = {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT) || 6379,
  };
  if (process.env.REDIS_PASSWORD) redisConfig.password = process.env.REDIS_PASSWORD;

  try {
    emailQueue = new Bull('email', { redis: redisConfig });
    reportQueue = new Bull('report', { redis: redisConfig });

    // Process email jobs
    emailQueue.process('send-email', async (job) => {
      const { to, subject, html, text } = job.data;
      return await emailService.sendEmail({ to, subject, html, text });
    });

    emailQueue.process('welcome-email', async (job) => {
      return await emailService.sendWelcomeEmail(job.data.user);
    });

    emailQueue.process('password-reset-email', async (job) => {
      return await emailService.sendPasswordResetEmail(job.data.user, job.data.token);
    });

    emailQueue.process('order-confirm-email', async (job) => {
      return await emailService.sendOrderConfirmEmail(job.data.user, job.data.order);
    });

    // Process report jobs
    reportQueue.process('generate-report', async (job) => {
      logger.info('Generating report:', job.data.type);
      // Report generation handled by ReportService
      return { success: true };
    });

    emailQueue.on('completed', (job) => {
      logger.info(`Email job ${job.id} completed`);
    });

    emailQueue.on('failed', (job, err) => {
      logger.error(`Email job ${job.id} failed:`, err.message);
    });

    reportQueue.on('completed', (job) => {
      logger.info(`Report job ${job.id} completed`);
    });

    logger.info('✅ Job queues initialized');
  } catch (err) {
    logger.warn('⚠️ Job queues not available (Redis required):', err.message);
  }
};

const addEmailJob = async (type, data, opts = {}) => {
  if (!emailQueue) {
    // Fallback: run directly if no queue
    try {
      if (type === 'welcome-email') await emailService.sendWelcomeEmail(data.user);
      else if (type === 'password-reset-email') await emailService.sendPasswordResetEmail(data.user, data.token);
      else if (type === 'order-confirm-email') await emailService.sendOrderConfirmEmail(data.user, data.order);
      else if (type === 'send-email') await emailService.sendEmail(data);
    } catch (err) {
      logger.error('Direct email send failed:', err.message);
    }
    return;
  }
  return await emailQueue.add(type, data, { attempts: 3, backoff: 5000, ...opts });
};

const addReportJob = async (data, opts = {}) => {
  if (!reportQueue) return null;
  return await reportQueue.add('generate-report', data, { attempts: 2, ...opts });
};

module.exports = { initQueues, addEmailJob, addReportJob, getEmailQueue: () => emailQueue, getReportQueue: () => reportQueue };
