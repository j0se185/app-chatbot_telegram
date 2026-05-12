const path = require('path');
const winston = require('winston');
require('winston-daily-rotate-file');

const logDir = process.env.LOG_DIR || path.join(__dirname, 'logs');

const transport = new winston.transports.DailyRotateFile({
  dirname: logDir,
  filename: '%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  zippedArchive: false,
  maxFiles: '30d',
  level: 'info'
});

const errorTransport = new winston.transports.DailyRotateFile({
  dirname: logDir,
  filename: '%DATE%-error.log',
  datePattern: 'YYYY-MM-DD',
  zippedArchive: false,
  maxFiles: '60d',
  level: 'error'
});

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [transport, errorTransport]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

module.exports = logger;
