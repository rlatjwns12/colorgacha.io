const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const AuthMiddleware = require('../middleware/auth');

const router = express.Router();

// 회원가입
router.post('/register', [
    body('username')
        .isLength({ min: 3, max: 20 })
        .withMessage('사용자명은 3-20자 사이여야 합니다.')
        .matches(/^[a-zA-Z0-9_가-힣]+$/)
        .withMessage('사용자명은 영문, 숫자, 언더스코어, 한글만 가능합니다.'),

    body('email')
        .isEmail()
        .withMessage('올바른 이메일 형식이 아닙니다.')
        .normalizeEmail(),

    body('password')
        .isLength({ min: 6 })
        .withMessage('비밀번호는 최소 6자 이상이어야 합니다.')
        .matches(/^(?=.*[a-zA-Z])(?=.*[0-9])/)
        .withMessage('비밀번호는 영문과 숫자를 포함해야 합니다.')
], async (req, res) => {
    try {
        // 유효성 검사
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: '입력 데이터가 올바르지 않습니다.',
                errors: errors.array()
            });
        }

        const { username, email, password } = req.body;

        // 사용자 생성
        const user = await User.create({ username, email, password });
        const token = user.generateToken();

        res.status(201).json({
            success: true,
            message: '회원가입이 완료되었습니다.',
            data: {
                user: user.toJSON(),
                token
            }
        });

    } catch (error) {
        console.error('회원가입 오류:', error);
        res.status(400).json({
            success: false,
            message: error.message || '회원가입 중 오류가 발생했습니다.'
        });
    }
});

// 로그인
router.post('/login', [
    body('email')
        .isEmail()
        .withMessage('올바른 이메일 형식이 아닙니다.')
        .normalizeEmail(),

    body('password')
        .notEmpty()
        .withMessage('비밀번호를 입력해주세요.')
], async (req, res) => {
    try {
        // 유효성 검사
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: '입력 데이터가 올바르지 않습니다.',
                errors: errors.array()
            });
        }

        const { email, password } = req.body;

        // 사용자 인증
        const user = await User.authenticate(email, password);
        const token = user.generateToken();

        res.json({
            success: true,
            message: '로그인이 완료되었습니다.',
            data: {
                user: user.toJSON(),
                token
            }
        });

    } catch (error) {
        console.error('로그인 오류:', error);
        res.status(401).json({
            success: false,
            message: error.message || '로그인 중 오류가 발생했습니다.'
        });
    }
});

// 게스트 로그인
router.post('/guest', (req, res) => {
    try {
        const guestUser = User.createGuest();

        res.json({
            success: true,
            message: '게스트로 로그인되었습니다.',
            data: {
                user: guestUser,
                isGuest: true
            }
        });

    } catch (error) {
        console.error('게스트 로그인 오류:', error);
        res.status(500).json({
            success: false,
            message: '게스트 로그인 중 오류가 발생했습니다.'
        });
    }
});

// 토큰 검증
router.get('/verify', AuthMiddleware.authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: '사용자를 찾을 수 없습니다.'
            });
        }

        res.json({
            success: true,
            data: {
                user: user.toJSON()
            }
        });

    } catch (error) {
        console.error('토큰 검증 오류:', error);
        res.status(500).json({
            success: false,
            message: '토큰 검증 중 오류가 발생했습니다.'
        });
    }
});

// 사용자 프로필 조회
router.get('/profile', AuthMiddleware.authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: '사용자를 찾을 수 없습니다.'
            });
        }

        const gameState = await user.getGameState();
        const inventory = await user.getInventory();
        const statistics = await user.getStatistics();

        res.json({
            success: true,
            data: {
                user: user.toJSON(),
                gameState,
                inventory,
                statistics
            }
        });

    } catch (error) {
        console.error('프로필 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '프로필 조회 중 오류가 발생했습니다.'
        });
    }
});

module.exports = router;