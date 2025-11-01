const express = require('express');
const { body, validationResult } = require('express-validator');
const { getDatabase } = require('../database/connection');
const AuthMiddleware = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// 합성 성공률 설정
const FUSION_RATES = {
    common: { target: 'rare', successRate: 60 },
    rare: { target: 'superRare', successRate: 45 },
    superRare: { target: 'epic', successRate: 30 },
    epic: { target: 'legendary', successRate: 20 },
    legendary: { target: 'mythic', successRate: 10 }
};

// 합성 실행
router.post('/execute', [
    AuthMiddleware.authenticateToken,
    body('materialIds').isArray({ min: 3, max: 3 }).withMessage('정확히 3개의 재료가 필요합니다.'),
    body('rarity').isIn(['common', 'rare', 'superRare', 'epic', 'legendary']).withMessage('올바른 희귀도가 아닙니다.')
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

        const { materialIds, rarity } = req.body;
        const db = getDatabase();

        // 합성 정보 확인
        const fusionInfo = FUSION_RATES[rarity];
        if (!fusionInfo) {
            return res.status(400).json({
                success: false,
                message: '합성할 수 없는 희귀도입니다.'
            });
        }

        // 재료 검증
        const materials = await db.all(`
            SELECT ui.unique_id, ui.color_id, cd.name, cd.rarity, cd.hex_color
            FROM user_inventory ui
            JOIN color_definitions cd ON ui.color_id = cd.id
            WHERE ui.user_id = ? AND ui.unique_id IN (?, ?, ?)
        `, [req.user.id, ...materialIds]);

        if (materials.length !== 3) {
            return res.status(400).json({
                success: false,
                message: '선택된 재료를 찾을 수 없습니다.'
            });
        }

        // 모든 재료가 같은 희귀도인지 확인
        const rarities = [...new Set(materials.map(m => m.rarity))];
        if (rarities.length !== 1 || rarities[0] !== rarity) {
            return res.status(400).json({
                success: false,
                message: '모든 재료가 같은 희귀도여야 합니다.'
            });
        }

        // 합성 성공 여부 결정
        const isSuccess = Math.random() * 100 < fusionInfo.successRate;
        let resultColor = null;

        await db.transaction(async (db) => {
            // 재료 제거
            for (const materialId of materialIds) {
                await db.run(
                    'DELETE FROM user_inventory WHERE user_id = ? AND unique_id = ?',
                    [req.user.id, materialId]
                );
            }

            // 합성 히스토리 저장
            let resultColorId = null;

            if (isSuccess) {
                // 성공: 더 높은 희귀도 색깔 생성
                const targetColors = await db.all(
                    'SELECT * FROM color_definitions WHERE rarity = ? ORDER BY RANDOM() LIMIT 1',
                    [fusionInfo.target]
                );

                if (targetColors.length > 0) {
                    const selectedColor = targetColors[0];
                    const uniqueId = uuidv4();

                    // 인벤토리에 추가
                    await db.run(`
                        INSERT INTO user_inventory (user_id, color_id, unique_id)
                        VALUES (?, ?, ?)
                    `, [req.user.id, selectedColor.id, uniqueId]);

                    resultColor = {
                        id: selectedColor.id,
                        uniqueId: uniqueId,
                        name: selectedColor.name,
                        hex: selectedColor.hex_color,
                        rarity: selectedColor.rarity,
                        incomePerSecond: selectedColor.income_per_second,
                        sellPrice: selectedColor.sell_price
                    };

                    resultColorId = selectedColor.id;
                }
            }

            // 합성 히스토리 저장
            await db.run(`
                INSERT INTO fusion_history (user_id, material_ids, result_color_id, success)
                VALUES (?, ?, ?, ?)
            `, [
                req.user.id,
                JSON.stringify(materialIds),
                resultColorId,
                isSuccess ? 1 : 0
            ]);
        });

        res.json({
            success: true,
            message: isSuccess ? '합성이 성공했습니다!' : '합성이 실패했습니다.',
            data: {
                fusionSuccess: isSuccess,
                successRate: fusionInfo.successRate,
                materials: materials.map(m => ({
                    id: m.unique_id,
                    name: m.name,
                    rarity: m.rarity,
                    hex: m.hex_color
                })),
                result: resultColor
            }
        });

    } catch (error) {
        console.error('합성 오류:', error);
        res.status(500).json({
            success: false,
            message: '합성 중 오류가 발생했습니다.'
        });
    }
});

// 합성 가능한 재료 조회
router.get('/materials/:rarity', AuthMiddleware.authenticateToken, async (req, res) => {
    try {
        const { rarity } = req.params;

        if (!FUSION_RATES[rarity]) {
            return res.status(400).json({
                success: false,
                message: '올바른 희귀도가 아닙니다.'
            });
        }

        const db = getDatabase();

        // 해당 희귀도의 색깔들 조회
        const materials = await db.all(`
            SELECT ui.unique_id, cd.name, cd.hex_color, cd.rarity, cd.income_per_second
            FROM user_inventory ui
            JOIN color_definitions cd ON ui.color_id = cd.id
            WHERE ui.user_id = ? AND cd.rarity = ?
            ORDER BY cd.name
        `, [req.user.id, rarity]);

        // 희귀도별 개수 계산
        const count = materials.length;
        const canFuse = count >= 3;

        res.json({
            success: true,
            data: {
                rarity,
                materials,
                count,
                canFuse,
                fusionInfo: FUSION_RATES[rarity]
            }
        });

    } catch (error) {
        console.error('재료 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '재료 조회 중 오류가 발생했습니다.'
        });
    }
});

// 합성 정보 조회
router.get('/info', async (req, res) => {
    try {
        const db = getDatabase();

        // 각 희귀도별 정보와 타겟 희귀도 정보 조회
        const fusionData = {};

        for (const [sourceRarity, info] of Object.entries(FUSION_RATES)) {
            const sourceColors = await db.all(
                'SELECT name, hex_color FROM color_definitions WHERE rarity = ?',
                [sourceRarity]
            );

            const targetColors = await db.all(
                'SELECT name, hex_color, income_per_second, sell_price FROM color_definitions WHERE rarity = ? LIMIT 1',
                [info.target]
            );

            fusionData[sourceRarity] = {
                source: {
                    rarity: sourceRarity,
                    name: sourceRarity.toUpperCase().replace('SUPERRARE', 'SUPER RARE'),
                    colors: sourceColors
                },
                target: {
                    rarity: info.target,
                    name: info.target.toUpperCase().replace('SUPERRARE', 'SUPER RARE'),
                    colors: targetColors,
                    incomePerSecond: targetColors[0]?.income_per_second || 0,
                    sellPrice: targetColors[0]?.sell_price || 0
                },
                successRate: info.successRate,
                materialsRequired: 3
            };
        }

        res.json({
            success: true,
            data: fusionData
        });

    } catch (error) {
        console.error('합성 정보 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '합성 정보 조회 중 오류가 발생했습니다.'
        });
    }
});

// 합성 히스토리 조회
router.get('/history', AuthMiddleware.authenticateToken, async (req, res) => {
    try {
        const db = getDatabase();
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const offset = (page - 1) * limit;

        const history = await db.all(`
            SELECT fh.success, fh.created_at, fh.material_ids,
                   cd.name as result_name, cd.hex_color as result_hex, cd.rarity as result_rarity
            FROM fusion_history fh
            LEFT JOIN color_definitions cd ON fh.result_color_id = cd.id
            WHERE fh.user_id = ?
            ORDER BY fh.created_at DESC
            LIMIT ? OFFSET ?
        `, [req.user.id, limit, offset]);

        const total = await db.get(
            'SELECT COUNT(*) as count FROM fusion_history WHERE user_id = ?',
            [req.user.id]
        );

        // 히스토리 데이터 가공
        const processedHistory = history.map(item => ({
            success: Boolean(item.success),
            createdAt: item.created_at,
            materialCount: JSON.parse(item.material_ids || '[]').length,
            result: item.success ? {
                name: item.result_name,
                hex: item.result_hex,
                rarity: item.result_rarity
            } : null
        }));

        res.json({
            success: true,
            data: {
                history: processedHistory,
                pagination: {
                    page,
                    limit,
                    total: total.count,
                    pages: Math.ceil(total.count / limit)
                }
            }
        });

    } catch (error) {
        console.error('합성 히스토리 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '합성 히스토리 조회 중 오류가 발생했습니다.'
        });
    }
});

// 희귀도별 합성 가능 개수 조회
router.get('/available', AuthMiddleware.authenticateToken, async (req, res) => {
    try {
        const db = getDatabase();

        const availability = {};

        for (const rarity of Object.keys(FUSION_RATES)) {
            const count = await db.get(`
                SELECT COUNT(*) as count
                FROM user_inventory ui
                JOIN color_definitions cd ON ui.color_id = cd.id
                WHERE ui.user_id = ? AND cd.rarity = ?
            `, [req.user.id, rarity]);

            availability[rarity] = {
                count: count.count,
                canFuse: count.count >= 3,
                possibleFusions: Math.floor(count.count / 3),
                successRate: FUSION_RATES[rarity].successRate,
                target: FUSION_RATES[rarity].target
            };
        }

        res.json({
            success: true,
            data: availability
        });

    } catch (error) {
        console.error('합성 가능 개수 조회 오류:', error);
        res.status(500).json({
            success: false,
            message: '합성 가능 개수 조회 중 오류가 발생했습니다.'
        });
    }
});

module.exports = router;