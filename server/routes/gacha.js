const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/connection');
const AuthMiddleware = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// 뽑기 비용 및 배율 설정
const GACHA_COSTS = {
    basic: 50,
    advanced: 250,
    premium: 500,
    mega: 1000
};

const GACHA_MULTIPLIERS = {
    basic: { rare: 1.0, superRare: 1.0, epic: 1.0, legendary: 1.0, mythic: 1.0 },
    advanced: { rare: 1.5, superRare: 1.5, epic: 1.5, legendary: 1.5, mythic: 1.5 },
    premium: { rare: 2.0, superRare: 2.0, epic: 2.0, legendary: 2.0, mythic: 2.0 },
    mega: { rare: 5.0, superRare: 6.0, epic: 8.0, legendary: 10.0, mythic: 12.0 }
};

// 뽑기 실행
router.post('/pull', [
    AuthMiddleware.optionalAuth,
    body('gachaType').isIn(['basic', 'advanced', 'premium', 'mega']).withMessage('올바른 뽑기 타입이 아닙니다.'),
    body('count').isInt({ min: 1, max: 10 }).withMessage('뽑기 횟수는 1-10 사이여야 합니다.')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: '입력 데이터가 올바르지 않습니다.',
                errors: errors.array()
            });
        }

        const { gachaType, count } = req.body;
        const cost = GACHA_COSTS[gachaType] * count;

        // 게스트 사용자 처리
        if (!req.user) {
            const results = [];
            for (let i = 0; i < count; i++) {
                const result = await generateRandomColor(gachaType);
                results.push(result);
            }

            return res.json({
                success: true,
                message: '뽑기가 완료되었습니다. (게스트)',
                data: {
                    results,
                    cost,
                    remainingBrushes: 999999 // 게스트는 무제한
                }
            });
        }

        const db = getDatabase();

        // 사용자 게임 상태 조회
        const gameState = await db.get(
            'SELECT brushes, max_inventory_size FROM game_states WHERE user_id = ?',
            [req.user.id]
        );

        if (!gameState) {
            return res.status(404).json({
                success: false,
                message: '게임 상태를 찾을 수 없습니다.'
            });
        }

        // 붓 부족 검사
        if (gameState.brushes < cost) {
            return res.status(400).json({
                success: false,
                message: '붓이 부족합니다.',
                data: {
                    required: cost,
                    current: gameState.brushes
                }
            });
        }

        // 인벤토리 공간 검사
        const currentInventoryCount = await db.get(
            'SELECT COUNT(*) as count FROM user_inventory WHERE user_id = ?',
            [req.user.id]
        );

        if (currentInventoryCount.count + count > gameState.max_inventory_size) {
            return res.status(400).json({
                success: false,
                message: '인벤토리 공간이 부족합니다.',
                data: {
                    current: currentInventoryCount.count,
                    max: gameState.max_inventory_size,
                    needed: count
                }
            });
        }

        // 뽑기 실행
        const results = [];

        await db.transaction(async (db) => {
            // 붓 차감
            await db.run(
                'UPDATE game_states SET brushes = brushes - ?, total_pulls = total_pulls + ? WHERE user_id = ?',
                [cost, count, req.user.id]
            );

            // 뽑기 수행
            for (let i = 0; i < count; i++) {
                const colorResult = await generateRandomColor(gachaType);
                results.push(colorResult);

                // 인벤토리에 추가
                const uniqueId = uuidv4();
                await db.run(`
                    INSERT INTO user_inventory (user_id, color_id, unique_id)
                    VALUES (?, ?, ?)
                `, [req.user.id, colorResult.id, uniqueId]);

                // 뽑기 히스토리 추가
                await db.run(`
                    INSERT INTO gacha_history (user_id, gacha_type, cost, color_id)
                    VALUES (?, ?, ?, ?)
                `, [req.user.id, gachaType, GACHA_COSTS[gachaType], colorResult.id]);

                // 결과에 unique_id 추가
                colorResult.uniqueId = uniqueId;
            }
        });

        res.json({
            success: true,
            message: '뽑기가 완료되었습니다.',
            data: {
                results,
                cost,
                remainingBrushes: gameState.brushes - cost
            }
        });

    } catch (error) {
        console.error('뽑기 오류:', error);
        res.status(500).json({
            success: false,
            message: '뽑기 중 오류가 발생했습니다.'
        });
    }
});

// 뽑기 확률 정보 조회
router.get('/rates', async (req, res) => {
    try {
        const db = getDatabase();
        const colors = await db.all(`
            SELECT rarity, probability, income_per_second, sell_price
            FROM color_definitions
            GROUP BY rarity
        `);

        const rates = {};

        Object.keys(GACHA_MULTIPLIERS).forEach(gachaType => {
            rates[gachaType] = {
                cost: GACHA_COSTS[gachaType],
                rates: {}
            };

            colors.forEach(color => {
                const baseProb = color.probability;
                const multiplier = GACHA_MULTIPLIERS[gachaType][color.rarity] || 1;

                // 확률 계산 (간단화된 버전)
                let adjustedProb = baseProb;
                if (multiplier > 1) {
                    adjustedProb = Math.min(baseProb * multiplier, 99);
                }

                rates[gachaType].rates[color.rarity] = {
                    probability: adjustedProb,
                    income: color.income_per_second,
                    sellPrice: color.sell_price
                };
            });
        });

        res.json({
            success: true,
            data: rates
        });

    } catch (error) {
        console.error('확률 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '확률 정보 조회 중 오류가 발생했습니다.'
        });
    }
});

// 뽑기 히스토리 조회
router.get('/history', AuthMiddleware.authenticateToken, async (req, res) => {
    try {
        const db = getDatabase();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;

        const history = await db.all(`
            SELECT gh.gacha_type, gh.cost, gh.created_at,
                   cd.name, cd.hex_color, cd.rarity
            FROM gacha_history gh
            JOIN color_definitions cd ON gh.color_id = cd.id
            WHERE gh.user_id = ?
            ORDER BY gh.created_at DESC
            LIMIT ? OFFSET ?
        `, [req.user.id, limit, offset]);

        const total = await db.get(
            'SELECT COUNT(*) as count FROM gacha_history WHERE user_id = ?',
            [req.user.id]
        );

        res.json({
            success: true,
            data: {
                history,
                pagination: {
                    page,
                    limit,
                    total: total.count,
                    pages: Math.ceil(total.count / limit)
                }
            }
        });

    } catch (error) {
        console.error('히스토리 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '뽑기 히스토리 조회 중 오류가 발생했습니다.'
        });
    }
});

// 랜덤 색깔 생성 함수
async function generateRandomColor(gachaType = 'basic') {
    const db = getDatabase();

    // 모든 색깔 조회
    const colors = await db.all(`
        SELECT id, name, hex_color, rarity, income_per_second, sell_price, probability
        FROM color_definitions
        ORDER BY RANDOM()
    `);

    const multipliers = GACHA_MULTIPLIERS[gachaType];

    // 확률 조정
    const adjustedColors = colors.map(color => {
        let adjustedProb = color.probability;
        const multiplier = multipliers[color.rarity] || 1;

        if (multiplier > 1) {
            // 희귀도 증가 - 단순히 배율만큼 확률 증가
            adjustedProb = color.probability * (multiplier * 0.1 + 1);
        }

        return {
            ...color,
            adjustedProbability: Math.min(adjustedProb, 95) // 최대 95%
        };
    });

    // 가중치 기반 랜덤 선택
    const totalWeight = adjustedColors.reduce((sum, color) => sum + color.adjustedProbability, 0);
    let random = Math.random() * totalWeight;

    for (const color of adjustedColors) {
        random -= color.adjustedProbability;
        if (random <= 0) {
            return {
                id: color.id,
                name: color.name,
                hex: color.hex_color,
                rarity: color.rarity,
                incomePerSecond: color.income_per_second,
                sellPrice: color.sell_price
            };
        }
    }

    // 폴백: 첫 번째 색깔 반환
    const fallback = adjustedColors[0];
    return {
        id: fallback.id,
        name: fallback.name,
        hex: fallback.hex_color,
        rarity: fallback.rarity,
        incomePerSecond: fallback.income_per_second,
        sellPrice: fallback.sell_price
    };
}

module.exports = router;