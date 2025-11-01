const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const JWT_SECRET = process.env.JWT_SECRET || 'color-gacha-super-secret-key-2024';
const JWT_EXPIRES_IN = '7d';

class AuthMiddleware {
    // JWT 토큰 생성
    static generateToken(payload) {
        return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    }

    // 비밀번호 해시
    static async hashPassword(password) {
        const saltRounds = 12;
        return await bcrypt.hash(password, saltRounds);
    }

    // 비밀번호 검증
    static async comparePassword(password, hash) {
        return await bcrypt.compare(password, hash);
    }

    // JWT 토큰 검증 미들웨어
    static authenticateToken(req, res, next) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

        if (!token) {
            return res.status(401).json({
                success: false,
                message: '액세스 토큰이 필요합니다.'
            });
        }

        jwt.verify(token, JWT_SECRET, (err, user) => {
            if (err) {
                console.error('JWT 검증 실패:', err.message);
                return res.status(403).json({
                    success: false,
                    message: '유효하지 않은 토큰입니다.'
                });
            }

            req.user = user;
            next();
        });
    }

    // 옵셔널 토큰 검증 (게스트 허용)
    static optionalAuth(req, res, next) {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];

        if (!token) {
            req.user = null;
            return next();
        }

        jwt.verify(token, JWT_SECRET, (err, user) => {
            if (err) {
                req.user = null;
            } else {
                req.user = user;
            }
            next();
        });
    }

    // 사용자 권한 검증
    static requireAuth(req, res, next) {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: '로그인이 필요합니다.'
            });
        }
        next();
    }

    // 관리자 권한 검증
    static requireAdmin(req, res, next) {
        if (!req.user || !req.user.isAdmin) {
            return res.status(403).json({
                success: false,
                message: '관리자 권한이 필요합니다.'
            });
        }
        next();
    }
}

module.exports = AuthMiddleware;