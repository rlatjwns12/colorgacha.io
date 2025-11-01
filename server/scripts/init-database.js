const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

class DatabaseInitializer {
    constructor() {
        this.dbPath = path.join(__dirname, '..', 'database', 'game.db');
        this.schemaPath = path.join(__dirname, '..', 'database', 'schema.sql');
    }

    async initialize() {
        try {
            console.log('🚀 데이터베이스 초기화 시작...');

            // 데이터베이스 디렉토리 생성
            const dbDir = path.dirname(this.dbPath);
            if (!fs.existsSync(dbDir)) {
                fs.mkdirSync(dbDir, { recursive: true });
            }

            // 데이터베이스 연결
            const db = new sqlite3.Database(this.dbPath);

            // 스키마 파일 읽기
            const schema = fs.readFileSync(this.schemaPath, 'utf8');

            // 스키마 실행
            await this.executeSchema(db, schema);

            // 마스터 데이터 삽입
            await this.insertMasterData(db);

            db.close();
            console.log('✅ 데이터베이스 초기화 완료!');

        } catch (error) {
            console.error('❌ 데이터베이스 초기화 실패:', error);
            process.exit(1);
        }
    }

    executeSchema(db, schema) {
        return new Promise((resolve, reject) => {
            db.exec(schema, (err) => {
                if (err) {
                    reject(err);
                } else {
                    console.log('📋 스키마 생성 완료');
                    resolve();
                }
            });
        });
    }

    async insertMasterData(db) {
        console.log('[DATA] 색깔 마스터 데이터 삽입 중...');

        const colorData = [
            // COMMON (75%)
            { name: '빨강', hex: '#e74c3c', rarity: 'common', income: 0.5, sell: 3, prob: 75 },
            { name: '파랑', hex: '#3498db', rarity: 'common', income: 0.5, sell: 3, prob: 75 },
            { name: '노랑', hex: '#f1c40f', rarity: 'common', income: 0.5, sell: 3, prob: 75 },
            { name: '초록', hex: '#27ae60', rarity: 'common', income: 0.5, sell: 3, prob: 75 },
            { name: '보라', hex: '#9b59b6', rarity: 'common', income: 0.5, sell: 3, prob: 75 },
            { name: '주황', hex: '#e67e22', rarity: 'common', income: 0.5, sell: 3, prob: 75 },

            // RARE (18%)
            { name: '분홍', hex: '#ff69b4', rarity: 'rare', income: 2, sell: 8, prob: 18 },
            { name: '청록', hex: '#1abc9c', rarity: 'rare', income: 2, sell: 8, prob: 18 },
            { name: '라임', hex: '#7fb069', rarity: 'rare', income: 2, sell: 8, prob: 18 },
            { name: '마젠타', hex: '#e91e63', rarity: 'rare', income: 2, sell: 8, prob: 18 },
            { name: '갈색', hex: '#8d6e63', rarity: 'rare', income: 2, sell: 8, prob: 18 },
            { name: '회색', hex: '#95a5a6', rarity: 'rare', income: 2, sell: 8, prob: 18 },

            // SUPER RARE (5%)
            { name: '금색', hex: '#ffd700', rarity: 'superRare', income: 5, sell: 25, prob: 5 },
            { name: '은색', hex: '#c0c0c0', rarity: 'superRare', income: 5, sell: 25, prob: 5 },
            { name: '코발트', hex: '#0047ab', rarity: 'superRare', income: 5, sell: 25, prob: 5 },
            { name: '진홍', hex: '#dc143c', rarity: 'superRare', income: 5, sell: 25, prob: 5 },
            { name: '에메랄드', hex: '#50c878', rarity: 'superRare', income: 5, sell: 25, prob: 5 },
            { name: '사파이어', hex: '#0f52ba', rarity: 'superRare', income: 5, sell: 25, prob: 5 },

            // EPIC (1.5%)
            { name: '무지개', hex: 'linear-gradient(45deg, #ff0000, #ff8000, #ffff00, #00ff00, #0000ff, #8000ff)', rarity: 'epic', income: 15, sell: 75, prob: 1.5 },
            { name: '네온그린', hex: '#39ff14', rarity: 'epic', income: 15, sell: 75, prob: 1.5 },
            { name: '로얄블루', hex: '#4169e1', rarity: 'epic', income: 15, sell: 75, prob: 1.5 },
            { name: '크림슨', hex: '#dc143c', rarity: 'epic', income: 15, sell: 75, prob: 1.5 },
            { name: '플래티넘', hex: '#e5e4e2', rarity: 'epic', income: 15, sell: 75, prob: 1.5 },

            // LEGENDARY (0.4%)
            { name: '다이아몬드', hex: 'linear-gradient(45deg, #b9f2ff, #66d9ef)', rarity: 'legendary', income: 100, sell: 500, prob: 0.4 },
            { name: '오팔', hex: 'linear-gradient(45deg, #ff6b9d, #c44569)', rarity: 'legendary', income: 100, sell: 500, prob: 0.4 },
            { name: '홀로그램', hex: 'linear-gradient(45deg, #667eea, #764ba2)', rarity: 'legendary', income: 100, sell: 500, prob: 0.4 },
            { name: '오로라', hex: 'linear-gradient(45deg, #84fab0, #8fd3f4)', rarity: 'legendary', income: 100, sell: 500, prob: 0.4 },

            // MYTHIC (0.1%)
            { name: '프리즘', hex: 'linear-gradient(45deg, #ff9a9e, #fecfef, #fecfef)', rarity: 'mythic', income: 500, sell: 2500, prob: 0.1 },
            { name: '보이드', hex: 'linear-gradient(45deg, #000000, #434343)', rarity: 'mythic', income: 500, sell: 2500, prob: 0.1 },
            { name: '인피니티', hex: 'linear-gradient(45deg, #667eea, #764ba2, #f093fb)', rarity: 'mythic', income: 500, sell: 2500, prob: 0.1 },

        ];

        return new Promise((resolve, reject) => {
            const stmt = db.prepare(`
                INSERT OR REPLACE INTO color_definitions
                (name, hex_color, rarity, income_per_second, sell_price, probability)
                VALUES (?, ?, ?, ?, ?, ?)
            `);

            let completed = 0;
            const total = colorData.length;

            colorData.forEach((color, index) => {
                stmt.run([
                    color.name,
                    color.hex,
                    color.rarity,
                    color.income,
                    color.sell,
                    color.prob
                ], (err) => {
                    if (err) {
                        reject(err);
                        return;
                    }

                    completed++;
                    if (completed === total) {
                        stmt.finalize();
                        console.log(`[DATA] ${total}개 색깔 데이터 삽입 완료`);
                        resolve();
                    }
                });
            });
        });
    }
}

// 스크립트 직접 실행 시
if (require.main === module) {
    const initializer = new DatabaseInitializer();
    initializer.initialize();
}

module.exports = DatabaseInitializer;