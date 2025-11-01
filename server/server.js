const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');

// 내부 모듈
const { getDatabase } = require('./database/connection');
const DatabaseInitializer = require('./scripts/init-database');
const GameWebSocket = require('./websocket/gameSocket');

// 라우터
const authRoutes = require('./routes/auth');
const gameRoutes = require('./routes/game');
const gachaRoutes = require('./routes/gacha');
const fusionRoutes = require('./routes/fusion');

class ColorGachaServer {
    constructor() {
        this.app = express();
        this.server = http.createServer(this.app);
        this.port = process.env.PORT || 3000;
        this.db = null;
        this.gameSocket = null;

        this.setupMiddleware();
        this.setupRoutes();
        this.setupErrorHandling();
    }

    setupMiddleware() {
        // 보안 미들웨어
        this.app.use(helmet({
            crossOriginEmbedderPolicy: false,
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
                    fontSrc: ["'self'", "https://fonts.gstatic.com"],
                    scriptSrc: ["'self'", "'unsafe-inline'"],
                    connectSrc: ["'self'", "ws:", "wss:"],
                    imgSrc: ["'self'", "data:", "https:"]
                }
            }
        }));

        // CORS 설정
        this.app.use(cors({
            origin: process.env.NODE_ENV === 'production'
                ? ['https://your-domain.com']
                : ['http://localhost:3000', 'http://127.0.0.1:3000', 'file://'],
            credentials: true,
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
            allowedHeaders: ['Content-Type', 'Authorization']
        }));

        // Rate limiting
        const limiter = rateLimit({
            windowMs: 15 * 60 * 1000, // 15분
            max: 100, // 최대 100개 요청
            message: {
                success: false,
                message: '너무 많은 요청이 발생했습니다. 잠시 후 다시 시도해주세요.'
            }
        });
        this.app.use('/api/', limiter);

        // 더 엄격한 rate limiting for auth endpoints
        const authLimiter = rateLimit({
            windowMs: 15 * 60 * 1000,
            max: 10,
            message: {
                success: false,
                message: '인증 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.'
            }
        });
        this.app.use('/api/auth/login', authLimiter);
        this.app.use('/api/auth/register', authLimiter);

        // JSON 파싱
        this.app.use(express.json({ limit: '1mb' }));
        this.app.use(express.urlencoded({ extended: true, limit: '1mb' }));

        // 정적 파일 서빙 (클라이언트 파일들)
        this.app.use(express.static(path.join(__dirname, '..'), {
            index: 'color-gacha.html'
        }));

        // 요청 로깅
        this.app.use((req, res, next) => {
            console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
            next();
        });
    }

    setupRoutes() {
        // API 라우터
        this.app.use('/api/auth', authRoutes);
        this.app.use('/api/game', gameRoutes);
        this.app.use('/api/gacha', gachaRoutes);
        this.app.use('/api/fusion', fusionRoutes);

        // 헬스 체크
        this.app.get('/api/health', async (req, res) => {
            try {
                const dbHealthy = await this.db.healthCheck();
                const wsStats = this.gameSocket ? this.gameSocket.getStats() : null;

                res.json({
                    success: true,
                    status: 'healthy',
                    timestamp: new Date().toISOString(),
                    database: dbHealthy ? 'connected' : 'disconnected',
                    websocket: wsStats,
                    uptime: process.uptime()
                });
            } catch (error) {
                res.status(500).json({
                    success: false,
                    status: 'unhealthy',
                    error: error.message
                });
            }
        });

        // API 정보
        this.app.get('/api', (req, res) => {
            res.json({
                success: true,
                message: 'Color Gacha API Server',
                version: '1.0.0',
                endpoints: {
                    auth: '/api/auth',
                    game: '/api/game',
                    gacha: '/api/gacha',
                    fusion: '/api/fusion',
                    health: '/api/health'
                },
                websocket: 'ws://localhost:' + this.port
            });
        });

        // 클라이언트 라우팅 (SPA 지원)
        this.app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, '..', 'color-gacha.html'));
        });

        // 404 처리
        this.app.use('*', (req, res) => {
            if (req.originalUrl.startsWith('/api/')) {
                res.status(404).json({
                    success: false,
                    message: 'API 엔드포인트를 찾을 수 없습니다.'
                });
            } else {
                res.sendFile(path.join(__dirname, '..', 'color-gacha.html'));
            }
        });
    }

    setupErrorHandling() {
        // 에러 핸들링 미들웨어
        this.app.use((error, req, res, next) => {
            console.error('서버 오류:', error);

            // 개발 환경에서만 스택 트레이스 포함
            const isDevelopment = process.env.NODE_ENV !== 'production';

            res.status(error.status || 500).json({
                success: false,
                message: error.message || '서버 내부 오류가 발생했습니다.',
                ...(isDevelopment && { stack: error.stack })
            });
        });

        // 처리되지 않은 Promise 거부
        process.on('unhandledRejection', (reason, promise) => {
            console.error('처리되지 않은 Promise 거부:', reason);
            // 서버를 바로 종료하지 않고 로깅만 수행
        });

        // 처리되지 않은 예외
        process.on('uncaughtException', (error) => {
            console.error('처리되지 않은 예외:', error);
            // 안전하게 종료
            this.shutdown();
        });

        // 종료 시그널 처리
        process.on('SIGTERM', () => {
            console.log('SIGTERM 신호 수신, 안전하게 종료합니다...');
            this.shutdown();
        });

        process.on('SIGINT', () => {
            console.log('SIGINT 신호 수신, 안전하게 종료합니다...');
            this.shutdown();
        });
    }

    async initializeDatabase() {
        try {
            console.log('[DB] 데이터베이스 초기화 중...');

            // 데이터베이스 연결
            this.db = getDatabase();
            await this.db.connect();

            // 스키마 초기화 (첫 실행 시)
            const initializer = new DatabaseInitializer();
            await initializer.initialize();

            console.log('[DB] 데이터베이스 초기화 완료');
            return true;

        } catch (error) {
            console.error('[ERROR] 데이터베이스 초기화 실패:', error);
            return false;
        }
    }

    async start() {
        try {
            // 데이터베이스 초기화
            const dbInitialized = await this.initializeDatabase();
            if (!dbInitialized) {
                console.error('데이터베이스 초기화에 실패했습니다.');
                process.exit(1);
            }

            // WebSocket 서버 시작
            this.gameSocket = new GameWebSocket(this.server);
            console.log('[WS] WebSocket 서버 시작됨');

            // HTTP 서버 시작
            this.server.listen(this.port, () => {
                console.log('[SERVER] Color Gacha 서버가 시작되었습니다!');
                console.log(`[HTTP] 서버: http://localhost:${this.port}`);
                console.log(`[WS] WebSocket: ws://localhost:${this.port}`);
                console.log(`[GAME] 게임 접속: http://localhost:${this.port}`);
                console.log(`[API] 문서: http://localhost:${this.port}/api`);
                console.log(`[HEALTH] 헬스 체크: http://localhost:${this.port}/api/health`);
            });

            // 정기적인 정리 작업
            setInterval(() => {
                if (this.gameSocket) {
                    this.gameSocket.cleanup();
                }
            }, 30000); // 30초마다

        } catch (error) {
            console.error('서버 시작 실패:', error);
            process.exit(1);
        }
    }

    async shutdown() {
        console.log('서버 종료 중...');

        // WebSocket 연결 종료
        if (this.gameSocket && this.gameSocket.wss) {
            this.gameSocket.wss.close();
        }

        // HTTP 서버 종료
        if (this.server) {
            this.server.close(() => {
                console.log('HTTP 서버 종료됨');
            });
        }

        // 데이터베이스 연결 종료
        if (this.db) {
            this.db.close();
        }

        setTimeout(() => {
            process.exit(0);
        }, 1000);
    }
}

// 서버 시작
if (require.main === module) {
    const server = new ColorGachaServer();
    server.start();
}

module.exports = ColorGachaServer;