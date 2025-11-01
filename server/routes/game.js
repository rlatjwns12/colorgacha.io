const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/connection');
const AuthMiddleware = require('../middleware/auth');
const User = require('../models/User');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// 게임 상태 조회
router.get('/state', AuthMiddleware.optionalAuth, async (req, res) => {
    try {
        if (!req.user) {
            // 게스트 사용자
            const guestUser = User.createGuest();
            return res.json({
                success: true,
                data: guestUser.gameState
            });
        }

        const user = await User.findById(req.user.id);
        const gameState = await user.getGameState();
        const inventory = await user.getInventory();

        // 인벤토리를 클라이언트 형식으로 변환
        const formattedInventory = inventory.map(item => ({
            id: item.unique_id,
            name: item.name,
            hex: item.hex_color,
            rarity: item.rarity,
            incomePerSecond: item.income_per_second,
            sellPrice: item.sell_price,
            obtainedAt: item.obtained_at
        }));

        // 수익률 계산
        const incomeRate = formattedInventory.reduce((total, item) =>
            total + item.incomePerSecond, 0);

        res.json({
            success: true,
            data: {
                brushes: gameState.brushes,
                incomeRate: incomeRate,
                maxInventorySize: gameState.max_inventory_size,
                totalPulls: gameState.total_pulls,
                inventory: formattedInventory,
                lastSaveTime: gameState.updated_at
            }
        });

    } catch (error) {
        console.error('게임 상태 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '게임 상태 조회 중 오류가 발생했습니다.'
        });
    }
});

// 게임 상태 저장
router.post('/save', [
    AuthMiddleware.authenticateToken,
    body('brushes').isNumeric().withMessage('붓 개수는 숫자여야 합니다.'),
    body('incomeRate').isNumeric().withMessage('수익률은 숫자여야 합니다.'),
    body('maxInventorySize').isInt({ min: 10, max: 100 }).withMessage('인벤토리 크기는 10-100 사이여야 합니다.'),
    body('inventory').isArray().withMessage('인벤토리는 배열이어야 합니다.')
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

        const db = getDatabase();
        const { brushes, incomeRate, maxInventorySize, inventory } = req.body;

        await db.transaction(async (db) => {
            // 게임 상태 업데이트
            await db.run(`
                UPDATE game_states
                SET brushes = ?, max_inventory_size = ?, last_save_time = CURRENT_TIMESTAMP
                WHERE user_id = ?
            `, [brushes, maxInventorySize, req.user.id]);

            // 기존 인벤토리 삭제
            await db.run('DELETE FROM user_inventory WHERE user_id = ?', [req.user.id]);

            // 새 인벤토리 저장
            if (inventory.length > 0) {
                const stmt = await db.prepare(`
                    INSERT INTO user_inventory (user_id, color_id, unique_id, obtained_at)
                    SELECT ?, cd.id, ?, CURRENT_TIMESTAMP
                    FROM color_definitions cd
                    WHERE cd.name = ? AND cd.rarity = ?
                `);

                for (const item of inventory) {
                    await stmt.run([req.user.id, item.id, item.name, item.rarity]);
                }
            }
        });

        res.json({
            success: true,
            message: '게임 상태가 저장되었습니다.'
        });

    } catch (error) {
        console.error('게임 저장 오류:', error);
        res.status(500).json({
            success: false,
            message: '게임 저장 중 오류가 발생했습니다.'
        });
    }
});

// 색깔 정의 조회
router.get('/colors', async (req, res) => {
    try {
        const db = getDatabase();
        const colors = await db.all(`
            SELECT name, hex_color, rarity, income_per_second, sell_price, probability
            FROM color_definitions
            ORDER BY
                CASE rarity
                    WHEN 'common' THEN 1
                    WHEN 'rare' THEN 2
                    WHEN 'superRare' THEN 3
                    WHEN 'epic' THEN 4
                    WHEN 'legendary' THEN 5
                    WHEN 'mythic' THEN 6
                END,
                name
        `);

        // 레어도별로 그룹화
        const colorsByRarity = colors.reduce((acc, color) => {
            if (!acc[color.rarity]) {
                acc[color.rarity] = {
                    name: color.rarity.toUpperCase().replace('SUPERRARE', 'SUPER RARE'),
                    probability: color.probability,
                    incomePerSecond: color.income_per_second,
                    sellPrice: color.sell_price,
                    colors: []
                };
            }
            acc[color.rarity].colors.push({
                name: color.name,
                hex: color.hex_color
            });
            return acc;
        }, {});

        res.json({
            success: true,
            data: colorsByRarity
        });

    } catch (error) {
        console.error('색깔 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '색깔 정보 조회 중 오류가 발생했습니다.'
        });
    }
});

// 인벤토리 확장
router.post('/expand-inventory', [
    AuthMiddleware.authenticateToken,
    body('cost').isInt({ min: 1 }).withMessage('비용은 양수여야 합니다.')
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

        const db = getDatabase();
        const { cost } = req.body;

        const gameState = await db.get(
            'SELECT brushes, max_inventory_size FROM game_states WHERE user_id = ?',
            [req.user.id]
        );

        if (gameState.brushes < cost) {
            return res.status(400).json({
                success: false,
                message: '붓이 부족합니다.'
            });
        }

        const newSize = gameState.max_inventory_size + 5;
        if (newSize > 100) {
            return res.status(400).json({
                success: false,
                message: '인벤토리 크기가 최대치에 도달했습니다.'
            });
        }

        await db.run(`
            UPDATE game_states
            SET brushes = brushes - ?, max_inventory_size = ?
            WHERE user_id = ?
        `, [cost, newSize, req.user.id]);

        res.json({
            success: true,
            message: '인벤토리가 확장되었습니다.',
            data: {
                newSize,
                remainingBrushes: gameState.brushes - cost
            }
        });

    } catch (error) {
        console.error('인벤토리 확장 오류:', error);
        res.status(500).json({
            success: false,
            message: '인벤토리 확장 중 오류가 발생했습니다.'
        });
    }
});

// 색깔 판매
router.post('/sell', [
    AuthMiddleware.authenticateToken,
    body('colorIds').isArray().withMessage('색깔 ID 배열이 필요합니다.')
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

        const db = getDatabase();
        const { colorIds } = req.body;

        let totalPrice = 0;

        await db.transaction(async (db) => {
            // 판매할 색깔들의 가격 계산
            for (const colorId of colorIds) {
                const item = await db.get(`
                    SELECT cd.sell_price
                    FROM user_inventory ui
                    JOIN color_definitions cd ON ui.color_id = cd.id
                    WHERE ui.user_id = ? AND ui.unique_id = ?
                `, [req.user.id, colorId]);

                if (item) {
                    totalPrice += item.sell_price;
                    // 인벤토리에서 제거
                    await db.run(
                        'DELETE FROM user_inventory WHERE user_id = ? AND unique_id = ?',
                        [req.user.id, colorId]
                    );
                }
            }

            // 붓 추가
            await db.run(
                'UPDATE game_states SET brushes = brushes + ? WHERE user_id = ?',
                [totalPrice, req.user.id]
            );
        });

        res.json({
            success: true,
            message: '색깔이 판매되었습니다.',
            data: {
                soldCount: colorIds.length,
                totalPrice
            }
        });

    } catch (error) {
        console.error('색깔 판매 오료:', error);
        res.status(500).json({
            success: false,
            message: '색깔 판매 중 오류가 발생했습니다.'
        });
    }
});

module.exports = router;